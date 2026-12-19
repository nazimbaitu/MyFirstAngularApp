using ShopKhata.Domain.Common;

namespace ShopKhata.Domain.Entities;

public sealed class ShopSettings : Entity
{
    private ShopSettings() { }
    public ShopSettings(Guid shopId) => ShopId = shopId;
    public Guid ShopId { get; private set; }
    public string Currency { get; private set; } = string.Empty;
    public string? Address { get; private set; }
    public string? ReceiptFooter { get; private set; }
    public string? WhatsAppPaymentTemplate { get; private set; }
    public string? LogoUrl { get; private set; }
    public string? OwnerPhotoUrl { get; private set; }

    public void Update(string currency, string? address, string? receiptFooter, string? whatsAppPaymentTemplate = null)
    {
        if (string.IsNullOrWhiteSpace(currency) || currency.Length != 3)
            throw new DomainException("Currency must be a three-letter ISO code.");
        if (whatsAppPaymentTemplate?.Length > 1000)
            throw new DomainException("WhatsApp payment template cannot exceed 1000 characters.");
        Currency = currency.ToUpperInvariant();
        Address = address?.Trim();
        ReceiptFooter = receiptFooter?.Trim();
        WhatsAppPaymentTemplate = whatsAppPaymentTemplate?.Trim();
        Touch();
    }

    public void UpdateImage(string imageType, string imageUrl)
    {
        if (string.IsNullOrWhiteSpace(imageUrl) || imageUrl.Length > 500)
            throw new DomainException("A valid image URL is required.");
        if (imageType == "logo")
            LogoUrl = imageUrl;
        else if (imageType == "owner-photo")
            OwnerPhotoUrl = imageUrl;
        else
            throw new DomainException("Unsupported shop image type.");
        Touch();
    }
}
