import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { WelcomeComponent } from './welcome.component';
import { ApiService } from '../../core/services/api.service';
import { DataService } from '../../core/services/data.service';
import { DataSyncService } from '../../core/services/data-sync.service';

describe('WelcomeComponent', () => {
  it('shows the signed-in shop and waits for an explicit dashboard click', async () => {
    const settings = {
      shopName: 'Green Grocer',
      ownerName: 'Amina Khan',
      logo: '',
      ownerPhotoUrl: '/uploads/shops/owner.png',
      mobile: '',
      address: '',
      currency: 'PKR',
      receiptFooter: '',
    };
    const navigateByUrl = vi.fn().mockResolvedValue(true);
    const data = { getSettings: () => settings };
    const sync = { ensureLoaded: () => Promise.resolve() };
    const api = { assetUrl: (path: string) => `https://api.example${path}` };
    await TestBed.configureTestingModule({
      imports: [WelcomeComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => null } } } },
        { provide: Router, useValue: { navigateByUrl, navigate: vi.fn() } },
        { provide: DataService, useValue: data },
        { provide: DataSyncService, useValue: sync },
        { provide: ApiService, useValue: api },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WelcomeComponent);
    fixture.detectChanges();
    await fixture.componentInstance.load();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Amina Khan');
    expect(fixture.nativeElement.textContent).toContain('Green Grocer');
    expect(fixture.nativeElement.textContent).toContain('Welcome to');
    expect(fixture.nativeElement.querySelector('.owner-photo').src).toBe('https://api.example/uploads/shops/owner.png');
    expect(fixture.nativeElement.textContent).toContain('Continue to Dashboard');
    const continueButton = fixture.nativeElement.querySelector('.continue-button') as HTMLButtonElement;
    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.componentInstance.error).toBe('');
    expect(continueButton.disabled).toBe(false);
    expect(navigateByUrl).not.toHaveBeenCalled();

    const continueAction = vi.spyOn(fixture.componentInstance, 'continue');
    continueButton.click();
    expect(continueAction).toHaveBeenCalledOnce();
    expect(navigateByUrl).toHaveBeenCalledWith('/dashboard');
  });
});
