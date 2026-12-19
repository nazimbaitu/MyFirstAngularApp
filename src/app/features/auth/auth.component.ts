import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { DataSyncService } from '../../core/services/data-sync.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [FormsModule],
  template: `
<main class="auth-page">
  <section class="card auth-card">
    <h1>{{ setupRequired ? 'Set up your shop' : 'Sign in' }}</h1>
    @if (checking) {
      <p aria-live="polite">Checking account setup… You can sign in now.</p>
    }
    @if (error) { <p class="text-red" role="alert">{{ error }}</p> }
    @if (setupCheckFailed) {
      <button class="btn btn-outline" type="button" (click)="showSetupForm()">
        Set up a new shop instead
      </button>
    }
    <form (ngSubmit)="submit()">
      @if (setupRequired) {
        <label>Shop name</label>
        <input [(ngModel)]="shopName" name="shopName" required>
        <label>Owner name</label>
        <input [(ngModel)]="ownerName" name="ownerName" required>
        <label>Email (optional)</label>
        <input [(ngModel)]="email" name="email" type="email" autocomplete="email">
        <label>Currency code</label>
        <input [(ngModel)]="currency" name="currency" maxlength="3" required>
        <label>Phone</label>
        <input [(ngModel)]="phone" name="phone">
        <label>Address</label>
        <input [(ngModel)]="address" name="address">
      }
      <label>{{ setupRequired ? 'Username' : 'Username or email' }}</label>
      <input [(ngModel)]="userName" name="userName" autocomplete="username" required>
      <label>Password</label>
      <input
        [(ngModel)]="password"
        name="password"
        type="password"
        [attr.autocomplete]="setupRequired ? 'new-password' : 'current-password'"
        required>
      @if (setupRequired && password.length < 12) {
        <small class="text-muted">Use at least 12 characters for the owner password.</small>
      }
      <button class="btn btn-primary" type="submit" [disabled]="loading || (setupRequired && password.length < 12)">
        {{ loading ? 'Please wait…' : setupRequired ? 'Create shop and owner' : 'Sign in' }}
      </button>
    </form>
  </section>
</main>
`,
  styles: [`
.auth-page{min-height:100vh;display:grid;place-items:center;padding:24px;background:#f1f5f9}
.auth-card{width:min(440px,100%);display:flex;flex-direction:column;gap:12px}
.auth-card form{display:grid;gap:10px}
.auth-card input{padding:10px;border:1px solid #cbd5e1;border-radius:6px}
`],
})
export class AuthComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly dataSync = inject(DataSyncService);

  checking = true;
  loading = false;
  setupRequired = false;
  setupCheckFailed = false;
  error = '';
  shopName = '';
  ownerName = '';
  currency = '';
  phone = '';
  address = '';
  email = '';
  userName = '';
  password = '';

  ngOnInit(): void {
    void this.checkSetup();
  }

  showSetupForm(): void {
    this.setupRequired = true;
    this.setupCheckFailed = false;
    this.error = '';
  }

  private async checkSetup(): Promise<void> {
    if (this.route.snapshot.queryParamMap.has('sessionError')) {
      this.error = 'Your session expired or the API could not be reached. Please sign in again.';
    }
    try {
      this.setupRequired = await this.api.getPublic<boolean>('/auth/setup-required');
      this.setupCheckFailed = false;
    } catch (error) {
      this.setupRequired = false;
      this.setupCheckFailed = true;
      this.error = error instanceof Error
        ? `Could not check account setup. You can still sign in. ${error.message}`
        : 'Could not check account setup. You can still sign in.';
    } finally {
      this.checking = false;
      this.changeDetector.markForCheck();
    }
  }

  async submit(): Promise<void> {
    this.loading = true;
    this.error = '';
    try {
      if (this.setupRequired) {
        await this.api.setup({
          shopName: this.shopName.trim(),
          ownerName: this.ownerName.trim(),
          userName: this.userName.trim(),
          password: this.password,
          currency: this.currency.trim().toUpperCase(),
          email: this.email.trim() || null,
          phone: this.phone.trim() || null,
          address: this.address.trim() || null,
        });
      } else {
        await this.api.login(this.userName.trim(), this.password);
      }

      this.dataSync.clearSession();
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      const next = returnUrl?.startsWith('/') && !returnUrl.startsWith('//') &&
        !returnUrl.startsWith('/auth') && !returnUrl.startsWith('/welcome')
        ? returnUrl
        : '/dashboard';
      await this.router.navigate(['/welcome'], { queryParams: { next } });
    } catch (error) {
      this.error = error instanceof Error ? error.message : 'Authentication failed.';
    } finally {
      this.loading = false;
      this.changeDetector.markForCheck();
    }
  }
}
