import { BehaviorSubject, of } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HeaderComponent } from './header.component';
import { ApiService } from '../../core/services/api.service';
import { DataService } from '../../core/services/data.service';
import { DataSyncService } from '../../core/services/data-sync.service';
import { LayoutService } from '../../core/services/layout.service';
import { NotificationService } from '../../core/services/notification.service';

describe('HeaderComponent', () => {
  it('clears the authenticated session and navigates to login on logout', async () => {
    const api = { logout: vi.fn(), assetUrl: (path: string) => `https://api.example${path}` };
    const dataSync = { clearSession: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: DataSyncService, useValue: dataSync },
        { provide: DataService, useValue: {
          getSettings: () => ({ shopName: 'Shop', logo: '', ownerPhotoUrl: '/uploads/owner.png' }),
          settings$: new BehaviorSubject({ shopName: 'Shop', logo: '', ownerPhotoUrl: '/uploads/owner.png' }),
          getProfile: () => ({ name: 'Owner' }),
        } },
        { provide: LayoutService, useValue: { pageTitle$: of('Dashboard'), toggleSidebar: vi.fn() } },
        { provide: NotificationService, useValue: { unreadCount$: of(0) } },
      ],
    }).compileComponents();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.avatar img').src)
      .toBe('https://api.example/uploads/owner.png');

    fixture.nativeElement.querySelector('.avatar').click();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.dropdown button').click();

    expect(api.logout).toHaveBeenCalledOnce();
    expect(dataSync.clearSession).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('/auth');
  });
});
