import { ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LayoutService } from '../../../core/services/layout.service';
import { DataService } from '../../../core/services/data.service';
import { ToastService } from '../../../core/services/toast.service';
import { UserProfile } from '../../../core/models/settings.model';
import { initials } from '../../../core/utils/formatters';
import { ApiService } from '../../../core/services/api.service';

interface ProfileUpdateResponse {
  profile: {
    id: string;
    name: string;
    userName: string;
    email: string;
    mobile: string | null;
    role: number | string;
  };
  auth: { accessToken: string };
}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [FormsModule],
  template: `
<div class="page-head"><h1>My Profile &amp; Login</h1></div>
<div class="card profile-layout">
  <div class="profile-avatar">@if(settings.ownerPhotoUrl && !ownerImageFailed){<img [src]="api.assetUrl(settings.ownerPhotoUrl)" [alt]="profile.name || 'Shop owner'" (error)="ownerImageFailed=true">} @else {<span>{{ initials(profile.name) }}</span>}</div>
  <div>
    <form (ngSubmit)="save()">
      <div class="form-grid">
        <div class="form-group">
          <label for="profile-name">Name</label>
          <input id="profile-name" [(ngModel)]="profile.name" name="name" required>
        </div>
        <div class="form-group">
          <label for="profile-username">Username *</label>
          <input id="profile-username" [(ngModel)]="profile.username" name="username"
            autocomplete="username" required>
        </div>
        <div class="form-group">
          <label for="profile-email">Email *</label>
          <input id="profile-email" [(ngModel)]="profile.email" name="email"
            type="email" autocomplete="email" required>
        </div>
        <div class="form-group">
          <label for="profile-role">Role</label>
          <input id="profile-role" [value]="profile.role" readonly>
        </div>
        <div class="form-group">
          <label for="profile-mobile">Mobile</label>
          <input id="profile-mobile" [(ngModel)]="profile.mobile" name="mobile">
        </div>
        <div class="form-group">
          <label for="current-password">Current password *</label>
          <input id="current-password" [(ngModel)]="currentPassword" name="currentPassword"
            type="password" autocomplete="current-password" required>
        </div>
        <div class="form-group">
          <label for="new-password">New password</label>
          <input id="new-password" [(ngModel)]="newPassword" name="newPassword"
            type="password" autocomplete="new-password">
          <small class="text-muted">Leave blank to keep your current password. If changing it, use 12–128 characters.</small>
        </div>
        <div class="form-group">
          <label for="confirm-password">Confirm new password</label>
          <input id="confirm-password" [(ngModel)]="confirmPassword" name="confirmPassword"
            type="password" autocomplete="new-password">
        </div>
      </div>
      @if (error) { <p class="text-red" role="alert">{{ error }}</p> }
      <button class="btn btn-primary" type="submit" [disabled]="saving">
        {{ saving ? 'Saving…' : 'Save Profile &amp; Login' }}
      </button>
    </form>
  </div>
</div>
`,
})
export class ProfileComponent implements OnInit {
  private readonly layout = inject(LayoutService);
  private readonly data = inject(DataService);
  private readonly toast = inject(ToastService);
  private readonly api = inject(ApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  profile: UserProfile = this.data.getProfile();
  settings = this.data.getSettings();
  currentPassword = '';
  newPassword = '';
  confirmPassword = '';
  saving = false;
  error = '';
  ownerImageFailed = false;
  initials = initials;

  ngOnInit(): void {
    this.layout.setTitle('My Profile & Login');
    this.data.settings$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(settings => {
      this.settings = settings;
      this.ownerImageFailed = false;
    });
  }

  async save(): Promise<void> {
    this.error = '';
    if (!this.profile.username.trim()) {
      this.error = 'Username is required.';
      return;
    }
    if (!this.profile.email.trim()) {
      this.error = 'Email is required.';
      return;
    }
    if (!this.currentPassword) {
      this.error = 'Enter your current password to confirm this change.';
      return;
    }
    if (this.newPassword && this.newPassword.length < 12) {
      this.error = 'New passwords must contain at least 12 characters.';
      return;
    }
    if (this.newPassword.length > 128) {
      this.error = 'New passwords cannot exceed 128 characters.';
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.error = 'New password and confirmation do not match.';
      return;
    }

    this.saving = true;
    try {
      const response = await this.api.put<ProfileUpdateResponse>('/profile', {
        name: this.profile.name.trim(),
        userName: this.profile.username.trim(),
        email: this.profile.email.trim(),
        mobile: this.profile.mobile.trim() || null,
        currentPassword: this.currentPassword,
        newPassword: this.newPassword || null,
      });
      this.api.replaceToken(response.auth.accessToken);
      this.profile = {
        name: response.profile.name,
        username: response.profile.userName,
        email: response.profile.email || '',
        mobile: response.profile.mobile || '',
        role: response.profile.role === 0 || response.profile.role === 'Owner'
          ? 'Owner / Admin'
          : 'Employee / Cashier',
      };
      this.data.saveProfile(this.profile);
      const employees = this.data.getEmployees();
      const employeeIndex = employees.findIndex(employee => employee.id === response.profile.id);
      if (employeeIndex >= 0) {
        employees[employeeIndex] = {
          ...employees[employeeIndex],
          name: response.profile.name,
          username: response.profile.userName,
          mobile: response.profile.mobile || '',
        };
        this.data.saveEmployees(employees);
      }
      this.currentPassword = '';
      this.newPassword = '';
      this.confirmPassword = '';
      this.toast.show('Profile Saved', 'Profile and login credentials were updated.', 'success');
    } catch (error) {
      this.error = error instanceof Error ? error.message : 'Could not update profile.';
      this.toast.show('Save Failed', this.error, 'error');
    } finally {
      this.saving = false;
      this.changeDetector.markForCheck();
    }
  }
}
