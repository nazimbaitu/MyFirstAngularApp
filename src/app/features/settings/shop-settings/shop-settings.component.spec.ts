import { BehaviorSubject } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { ApiService } from '../../../core/services/api.service';
import { DataService } from '../../../core/services/data.service';
import { LayoutService } from '../../../core/services/layout.service';
import { ToastService } from '../../../core/services/toast.service';
import { ShopSettingsComponent } from './shop-settings.component';

describe('ShopSettingsComponent', () => {
  it('shows persisted image previews and filenames after settings load', async () => {
    const settings = {
      shopName: 'Shop',
      ownerName: 'Owner',
      logo: '/uploads/shops/shop/logo-123.png',
      ownerPhotoUrl: '/uploads/shops/shop/owner-photo-456.jpg',
      mobile: '',
      address: '',
      currency: 'PKR',
      receiptFooter: '',
      whatsAppPaymentTemplate: '',
    };
    await TestBed.configureTestingModule({
      imports: [ShopSettingsComponent],
      providers: [
        { provide: ApiService, useValue: { assetUrl: (path: string) => `https://api.example${path}` } },
        { provide: DataService, useValue: { getSettings: () => settings, settings$: new BehaviorSubject(settings) } },
        { provide: LayoutService, useValue: { setTitle: vi.fn() } },
        { provide: ToastService, useValue: { show: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ShopSettingsComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.logo-preview').src)
      .toBe('https://api.example/uploads/shops/shop/logo-123.png');
    expect(fixture.nativeElement.querySelector('.owner-preview').src)
      .toBe('https://api.example/uploads/shops/shop/owner-photo-456.jpg');
    expect(fixture.nativeElement.textContent).toContain('Saved file: logo-123.png');
    expect(fixture.nativeElement.textContent).toContain('Saved file: owner-photo-456.jpg');
  });
});
