import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthComponent } from './auth.component';
import { ApiService } from '../../core/services/api.service';
import { DataSyncService } from '../../core/services/data-sync.service';

const dataSync = { clearSession: () => undefined };

describe('AuthComponent', () => {
  it('keeps the login form visible while the setup check is pending', async () => {
    const api = {
      getPublic: () => new Promise<boolean>(() => {}),
    };
    await TestBed.configureTestingModule({
      imports: [AuthComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: DataSyncService, useValue: dataSync },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AuthComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('You can sign in now.');
    fixture.destroy();
  });

  it('offers setup and keeps sign-in available if setup check fails', async () => {
    const api = {
      getPublic: () => Promise.reject(new Error('API unavailable')),
    };
    await TestBed.configureTestingModule({
      imports: [AuthComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: DataSyncService, useValue: dataSync },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AuthComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Set up a new shop instead');
    expect(fixture.nativeElement.textContent).toContain('API unavailable');
  });
});
