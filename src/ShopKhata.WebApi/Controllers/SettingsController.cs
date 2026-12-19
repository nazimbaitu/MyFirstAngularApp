using Microsoft.AspNetCore.Hosting;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ShopKhata.Application.Abstractions;
using ShopKhata.Application.Contracts;
using ShopKhata.Application.Features;

namespace ShopKhata.WebApi.Controllers;

[ApiController]
[Authorize]
[Route("api/settings")]
public sealed class SettingsController(IMediator mediator, ICurrentUser current,
    IWebHostEnvironment environment, ILogger<SettingsController> logger) : ControllerBase
{
    [HttpGet]
    public Task<ShopSettingsDto> Get(CancellationToken ct) => mediator.Send(new GetShopSettingsQuery(), ct);

    [HttpPut]
    public Task<ShopSettingsDto> Update(UpdateShopSettingsCommand command, CancellationToken ct) =>
        mediator.Send(command, ct);

    [HttpPost("images/{imageType}")]
    [RequestSizeLimit(3 * 1024 * 1024)]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ShopImageUploadResult>> UploadImage(string imageType,
        IFormFile? file, CancellationToken ct)
    {
        imageType = imageType.ToLowerInvariant();
        if (imageType is not ("logo" or "owner-photo"))
            return BadRequest(new ProblemDetails { Title = "Unsupported shop image type." });
        if (file is null || file.Length == 0)
            return BadRequest(new ProblemDetails { Title = "Choose an image to upload." });
        if (file.Length > 2 * 1024 * 1024)
            return BadRequest(new ProblemDetails { Title = "Image must be 2 MB or smaller." });

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (extension is not (".jpg" or ".jpeg" or ".png" or ".webp"))
            return BadRequest(new ProblemDetails { Title = "Image must be a JPG, JPEG, PNG, or WEBP file." });
        await using var imageStream = new MemoryStream((int)file.Length);
        await file.CopyToAsync(imageStream, ct);
        var imageBytes = imageStream.ToArray();
        if (!HasMatchingImageSignature(extension, imageBytes))
            return BadRequest(new ProblemDetails { Title = "The uploaded file is not a valid image of the selected type." });

        var shopId = current.ShopId ?? throw new UnauthorizedAccessException("An authenticated shop is required.");
        var currentSettings = await mediator.Send(new GetShopSettingsQuery(), ct);
        var previousUrl = imageType == "logo" ? currentSettings.LogoUrl : currentSettings.OwnerPhotoUrl;
        var webRoot = environment.WebRootPath ?? Path.Combine(environment.ContentRootPath, "wwwroot");
        var uploadDirectory = Path.Combine(webRoot, "uploads", "shops", shopId.ToString("D"));
        Directory.CreateDirectory(uploadDirectory);
        var fileName = $"{imageType}-{Guid.NewGuid():N}{extension}";
        var destination = Path.Combine(uploadDirectory, fileName);
        var temporary = Path.Combine(uploadDirectory, $".{Guid.NewGuid():N}.tmp");

        try
        {
            await using (var stream = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                await stream.WriteAsync(imageBytes, ct);
            System.IO.File.Move(temporary, destination);
            var imageUrl = $"/uploads/shops/{shopId:D}/{fileName}";
            await mediator.Send(new UpdateShopImageCommand(imageType, imageUrl), ct);
        }
        catch
        {
            if (System.IO.File.Exists(destination)) System.IO.File.Delete(destination);
            if (System.IO.File.Exists(temporary)) System.IO.File.Delete(temporary);
            throw;
        }

        var previousPath = ResolvePreviousImagePath(previousUrl, shopId, webRoot);
        if (previousPath is not null && !string.Equals(previousPath, destination, StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                if (System.IO.File.Exists(previousPath)) System.IO.File.Delete(previousPath);
            }
            catch (IOException exception)
            {
                logger.LogWarning(exception, "Could not remove the previous shop image.");
            }
            catch (UnauthorizedAccessException exception)
            {
                logger.LogWarning(exception, "Could not remove the previous shop image.");
            }
        }

        return Ok(new ShopImageUploadResult($"/uploads/shops/{shopId:D}/{fileName}"));
    }

    private static bool HasMatchingImageSignature(string extension, byte[] bytes) => extension switch
    {
        ".jpg" or ".jpeg" => bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF,
        ".png" => bytes.Length >= 8 && bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E &&
                  bytes[3] == 0x47 && bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A,
        ".webp" => bytes.Length >= 12 && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' &&
                   bytes[3] == 'F' && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P',
        _ => false,
    };

    private static string? ResolvePreviousImagePath(string? imageUrl, Guid shopId, string webRoot)
    {
        var prefix = $"/uploads/shops/{shopId:D}/";
        if (string.IsNullOrWhiteSpace(imageUrl) ||
            !imageUrl.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
            return null;

        var root = Path.GetFullPath(Path.Combine(webRoot, "uploads", "shops", shopId.ToString("D")))
            + Path.DirectorySeparatorChar;
        var relative = imageUrl.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
        var path = Path.GetFullPath(Path.Combine(webRoot, relative));
        return path.StartsWith(root, StringComparison.OrdinalIgnoreCase) ? path : null;
    }
}

public sealed record ShopImageUploadResult(string ImageUrl);
