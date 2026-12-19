using ShopKhata.Domain.Common;
using ShopKhata.Domain.Entities;

namespace ShopKhata.Tests;

public sealed class ShopSettingsTests
{
    [Fact]
    public void WhatsApp_payment_template_is_stored_and_limited()
    {
        var settings = new ShopSettings(Guid.NewGuid());

        settings.Update("PKR", null, null, "Payment for {customerName}");

        Assert.Equal("Payment for {customerName}", settings.WhatsAppPaymentTemplate);
        Assert.Throws<DomainException>(() => settings.Update("PKR", null, null, new string('x', 1001)));
    }

    [Fact]
    public void Shop_image_urls_are_stored_by_type_and_validated()
    {
        var settings = new ShopSettings(Guid.NewGuid());

        settings.UpdateImage("logo", "/uploads/shops/shop/logo.png");
        settings.UpdateImage("owner-photo", "/uploads/shops/shop/owner.png");

        Assert.Equal("/uploads/shops/shop/logo.png", settings.LogoUrl);
        Assert.Equal("/uploads/shops/shop/owner.png", settings.OwnerPhotoUrl);
        Assert.Throws<DomainException>(() => settings.UpdateImage("unknown", "/image.png"));
        Assert.Throws<DomainException>(() => settings.UpdateImage("logo", new string('x', 501)));
    }
}
