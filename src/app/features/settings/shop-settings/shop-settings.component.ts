import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LayoutService } from '../../../core/services/layout.service';
import { DataService } from '../../../core/services/data.service';
import { ToastService } from '../../../core/services/toast.service';
import { ShopSettings } from '../../../core/models/settings.model';
import { ApiService } from '../../../core/services/api.service';

@Component({
  selector: 'app-shop-settings',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-head"><h1>Shop Settings</h1></div>
    <div class="card">
      <form (ngSubmit)="save()">
        <div class="form-grid">
          <div class="form-group"><label>Shop Name</label><input [(ngModel)]="settings.shopName" name="shopName"></div>
          <div class="form-group"><label>Owner Name</label><input [value]="settings.ownerName" readonly><small class="field-hint">Managed by the owner profile.</small></div>
          <div class="form-group"><label>Mobile</label><input [(ngModel)]="settings.mobile" name="mobile"></div>
          <div class="form-group"><label>Currency</label><input [(ngModel)]="settings.currency" name="currency" maxlength="3" required></div>
          <div class="form-group full"><label>Address</label><input [(ngModel)]="settings.address" name="address"></div>
          <div class="form-group full image-setting">
            <label>Shop Logo</label>
            @if (settings.logo || logoPreview) {
              @if (!logoPreviewFailed) { <img class="image-preview logo-preview" [src]="imageSource('logo')" alt="Shop logo preview" (error)="logoPreviewFailed = true"> }
              @else { <small class="image-error" role="status">Logo preview could not be loaded.</small> }
              <small class="field-hint">{{ logoFile ? 'Selected file: ' : 'Saved file: ' }}{{ imageFileName('logo') }}</small>
            }
            <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              (change)="selectImage($event, 'logo')" aria-label="Choose shop logo">
            <small class="field-hint">JPG, PNG, or WEBP; maximum 2 MB.</small>
            <button class="btn btn-outline" type="button" (click)="uploadImage('logo')"
              [disabled]="!logoFile || uploadingImage !== null">
              {{ uploadingImage === 'logo' ? 'Uploading…' : settings.logo ? 'Replace Logo' : 'Upload Logo' }}
            </button>
          </div>
          <div class="form-group full image-setting">
            <label>Owner Profile Image</label>
            @if (settings.ownerPhotoUrl || ownerPhotoPreview) {
              @if (!ownerPhotoPreviewFailed) { <img class="image-preview owner-preview" [src]="imageSource('owner-photo')" alt="Owner profile preview" (error)="ownerPhotoPreviewFailed = true"> }
              @else { <small class="image-error" role="status">Owner image preview could not be loaded.</small> }
              <small class="field-hint">{{ ownerPhotoFile ? 'Selected file: ' : 'Saved file: ' }}{{ imageFileName('owner-photo') }}</small>
            }
            <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              (change)="selectImage($event, 'owner-photo')" aria-label="Choose owner profile image">
            <small class="field-hint">JPG, PNG, or WEBP; maximum 2 MB.</small>
            <button class="btn btn-outline" type="button" (click)="uploadImage('owner-photo')"
              [disabled]="!ownerPhotoFile || uploadingImage !== null">
              {{ uploadingImage === 'owner-photo' ? 'Uploading…' : settings.ownerPhotoUrl ? 'Replace Image' : 'Upload Image' }}
            </button>
          </div>
          <div class="form-group full"><label>Receipt Footer</label><textarea [(ngModel)]="settings.receiptFooter" name="receiptFooter"></textarea></div>
          <div class="form-group full">
            <label>WhatsApp Payment Message</label>
            <textarea maxlength="1000" [(ngModel)]="settings.whatsAppPaymentTemplate" name="whatsAppPaymentTemplate"
              placeholder=""></textarea>
            <small class="field-hint">Placeholders: customerName, customerId, mobile, totalBill, previouslyReceived, currentPayment, totalReceived, remainingBalance, totalBalance, amount, date, balance, paymentMethod, shopName, and note.</small>
          </div>
        </div>
        <button class="btn btn-primary" type="submit">Save Settings</button>
      </form>
    </div>
  `,
  styles: [`
    .image-setting{display:flex;flex-direction:column;align-items:flex-start;gap:8px}
    .image-preview{object-fit:contain;border:1px solid #e2e8f0;border-radius:8px;background:#fff;padding:6px}
    .logo-preview{width:160px;height:90px}
    .owner-preview{width:104px;height:104px;border-radius:50%}
    .image-error{color:#b91c1c}
  `],
})
export class ShopSettingsComponent implements OnInit {
  private readonly layout = inject(LayoutService);
  private readonly data = inject(DataService);
  private readonly toast = inject(ToastService);
  private readonly api = inject(ApiService);
  settings: ShopSettings = this.data.getSettings();
  logoFile: File | null = null;
  ownerPhotoFile: File | null = null;
  logoPreview = '';
  ownerPhotoPreview = '';
  logoPreviewFailed = false;
  ownerPhotoPreviewFailed = false;
  uploadingImage: 'logo' | 'owner-photo' | null = null;

  ngOnInit(): void {
    this.layout.setTitle('Shop Settings');
  }

  async save(): Promise<void> {
    try {
      await this.api.put('/settings', {
        shopName: this.settings.shopName,
        phone: this.settings.mobile,
        currency: this.settings.currency.trim().toUpperCase(),
        address: this.settings.address,
        receiptFooter: this.settings.receiptFooter,
        whatsAppPaymentTemplate: this.settings.whatsAppPaymentTemplate || '',
      });
      this.data.saveSettings({ ...this.settings, currency: this.settings.currency.trim().toUpperCase() });
      this.toast.show('Settings Saved', 'Shop settings saved to the database', 'success');
    } catch (error: unknown) {
      this.toast.show('Save Failed', error instanceof Error ? error.message : 'Could not save settings', 'error');
    }
  }

  imageSource(imageType: 'logo' | 'owner-photo'): string | null {
    const preview = imageType === 'logo' ? this.logoPreview : this.ownerPhotoPreview;
    if (preview) return preview;
    const path = imageType === 'logo' ? this.settings.logo : this.settings.ownerPhotoUrl;
    return path ? this.api.assetUrl(path) : null;
  }

  imageFileName(imageType: 'logo' | 'owner-photo'): string {
    const file = imageType === 'logo' ? this.logoFile : this.ownerPhotoFile;
    if (file) return file.name;
    const path = imageType === 'logo' ? this.settings.logo : this.settings.ownerPhotoUrl;
    return path ? path.split(/[?#]/)[0].split('/').pop() || '' : '';
  }

  selectImage(event: Event, imageType: 'logo' | 'owner-photo'): void {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!extension || !['jpg', 'jpeg', 'png', 'webp'].includes(extension)) {
      this.toast.show('Invalid Image', 'Choose a JPG, PNG, or WEBP image.', 'error');
      input.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.toast.show('Image Too Large', 'Choose an image that is 2 MB or smaller.', 'error');
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      if (imageType === 'logo') {
        this.logoFile = file;
        this.logoPreview = reader.result;
        this.logoPreviewFailed = false;
      } else {
        this.ownerPhotoFile = file;
        this.ownerPhotoPreview = reader.result;
        this.ownerPhotoPreviewFailed = false;
      }
    };
    reader.onerror = () => this.toast.show('Preview Failed', 'Could not read the selected image.', 'error');
    reader.readAsDataURL(file);
  }

  async uploadImage(imageType: 'logo' | 'owner-photo'): Promise<void> {
    const file = imageType === 'logo' ? this.logoFile : this.ownerPhotoFile;
    if (!file || this.uploadingImage) return;
    const formData = new FormData();
    formData.append('file', file);
    this.uploadingImage = imageType;
    try {
      const result = await this.api.post<{ imageUrl: string }>(`/settings/images/${imageType}`, formData);
      this.settings = imageType === 'logo'
        ? { ...this.settings, logo: result.imageUrl }
        : { ...this.settings, ownerPhotoUrl: result.imageUrl };
      this.data.saveSettings(this.settings);
      if (imageType === 'logo') {
        this.logoFile = null;
        this.logoPreview = '';
        this.logoPreviewFailed = false;
      } else {
        this.ownerPhotoFile = null;
        this.ownerPhotoPreview = '';
        this.ownerPhotoPreviewFailed = false;
      }
      this.toast.show('Image Uploaded', imageType === 'logo' ? 'Shop logo saved.' : 'Owner image saved.', 'success');
    } catch (error: unknown) {
      this.toast.show('Upload Failed', error instanceof Error ? error.message : 'Could not upload image', 'error');
    } finally {
      this.uploadingImage = null;
    }
  }
}
