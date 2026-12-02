using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ShopKhata.Application.Contracts;
using ShopKhata.Application.Features;

namespace ShopKhata.WebApi.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(IMediator mediator) : ControllerBase
{
    [AllowAnonymous]
    [HttpGet("setup-required")]
    public Task<bool> SetupRequired(CancellationToken ct) =>
        mediator.Send(new GetSetupRequiredQuery(), ct);

    [AllowAnonymous]
    [HttpPost("setup")]
    [ProducesResponseType<AuthDto>(StatusCodes.Status200OK)]
    public Task<AuthDto> Setup(CreateInitialOwnerInput input, CancellationToken ct) =>
        mediator.Send(new CreateInitialOwnerCommand(input.ShopName, input.OwnerName, input.UserName,
            input.Password, input.Currency, input.Email, input.Phone, input.Address), ct);

    [AllowAnonymous]
    [HttpPost("login")]
    [ProducesResponseType<AuthDto>(StatusCodes.Status200OK)]
    public Task<AuthDto> Login(LoginCommand command, CancellationToken ct) => mediator.Send(command, ct);
}

public sealed record CreateInitialOwnerInput(
    string ShopName,
    string OwnerName,
    string UserName,
    string Password,
    string Currency,
    string? Email,
    string? Phone,
    string? Address);
