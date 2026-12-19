import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { DataService } from '../../core/services/data.service';
import { DataSyncService } from '../../core/services/data-sync.service';

@Component({
  selector: 'app-welcome',
  standalone: true,
  template: `
    <main class="welcome-page">
      <section class="welcome-card">
        <div class="owner-frame">
          @if (settings.ownerPhotoUrl && !imageFailed) {
            <img class="owner-photo" [src]="api.assetUrl(settings.ownerPhotoUrl)" alt="Shop owner" (error)="imageFailed = true">
          } @else {
            <svg class="owner-photo fallback-photo" role="img" aria-label="Default profile image" viewBox="0 0 128 128">
              <circle cx="64" cy="64" r="62" fill="#dcfce7"></circle>
              <circle cx="64" cy="46" r="23" fill="#15803d"></circle>
              <path d="M22 112c4-25 20-39 42-39s38 14 42 39" fill="#15803d"></path>
            </svg>
          }
        </div>
        <div class="welcome-copy" aria-live="polite">
          <p class="eyebrow">WELCOME</p>
          <h1>{{ settings.ownerName || 'Shop Owner' }}</h1>
          <p class="shop-name">{{ settings.shopName || 'Your Shop' }}</p>
          <p class="welcome-message">Welcome to <strong>{{ settings.shopName || 'Your Shop' }}</strong></p>
          @if (loading) { <p class="load-state">Loading your shop profile…</p> }
          @if (error) {
            <p class="load-error" role="alert">{{ error }}</p>
            <button type="button" class="retry-button" (click)="load()">Try again</button>
          }
          <button type="button" class="continue-button" [disabled]="loading || !!error" (click)="continue()">
            Continue to Dashboard
          </button>
        </div>
      </section>
    </main>
  `,
  styles: [`
    :host{display:block;min-height:100vh}
    .welcome-page{min-height:100vh;display:grid;place-items:center;padding:24px;background:radial-gradient(circle at 50% 20%,#dcfce7 0,#f0fdf4 35%,#f8fafc 100%);color:#163b2a}
    .welcome-card{width:min(860px,100%);display:flex;align-items:center;gap:48px;padding:52px;background:rgba(255,255,255,.94);border:1px solid #d1fae5;border-radius:26px;box-shadow:0 24px 70px rgba(22,101,52,.12);animation:appear .6s ease-out both}
    .owner-frame{flex:0 0 210px;width:210px;height:210px;padding:8px;border:2px solid #86efac;border-radius:50%;background:#f0fdf4;box-shadow:0 12px 32px rgba(22,101,52,.15)}
    .owner-photo{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover}
    .fallback-photo{background:#f0fdf4}
    .welcome-copy{flex:1;min-width:0}
    .eyebrow{margin:0;color:#15803d;font-size:12px;font-weight:800;letter-spacing:.2em}
    h1{margin:8px 0;font-size:clamp(30px,5vw,44px);line-height:1.15;color:#14532d;overflow-wrap:anywhere}
    .shop-name{margin:8px 0 0;color:#475569;font-size:20px;font-weight:600}
    .welcome-message{margin:22px 0;color:#334155;font-size:18px}
    .load-state{color:#64748b;font-size:13px}
    .load-error{color:#b91c1c}
    .retry-button{border:0;background:transparent;color:#166534;text-decoration:underline;cursor:pointer}
    .continue-button{display:block;margin-top:24px;padding:12px 22px;border:0;border-radius:9px;background:#15803d;color:white;font:inherit;font-weight:700;cursor:pointer;transition:background .2s,transform .2s}
    .continue-button:hover{background:#166534}
    .continue-button:focus-visible,.retry-button:focus-visible{outline:3px solid #86efac;outline-offset:3px}
    .continue-button:disabled{opacity:.55;cursor:wait}
    @keyframes appear{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
    @media(max-width:620px){.welcome-card{flex-direction:column;gap:26px;padding:36px 24px;text-align:center}.owner-frame{flex-basis:170px;width:170px;height:170px}.continue-button{margin-left:auto;margin-right:auto}}
    @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
  `],
})
export class WelcomeComponent implements OnInit {
  readonly api = inject(ApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly data = inject(DataService);
  private readonly sync = inject(DataSyncService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  settings = this.data.getSettings();
  loading = true;
  error = '';
  imageFailed = false;
  private destination = '/dashboard';

  ngOnInit(): void {
    const next = this.route.snapshot.queryParamMap.get('next');
    if (next?.startsWith('/') && !next.startsWith('//') &&
        !next.startsWith('/auth') && !next.startsWith('/welcome')) {
      this.destination = next;
    }
    void this.load();
  }

  async load(): Promise<void> {
    this.loading = true;
    this.error = '';
    this.changeDetector.markForCheck();
    try {
      await this.sync.ensureLoaded();
      this.settings = this.data.getSettings();
      this.imageFailed = false;
      this.loading = false;
      this.changeDetector.markForCheck();
    } catch (error: unknown) {
      this.loading = false;
      if (!this.api.isAuthenticated()) {
        await this.router.navigate(['/auth'], { queryParams: { returnUrl: this.destination } });
        return;
      }
      this.error = error instanceof Error ? error.message : 'Could not load your shop information.';
      this.changeDetector.markForCheck();
    }
  }

  continue(): void {
    if (this.loading || this.error) return;
    void this.router.navigateByUrl(this.destination);
  }

}
