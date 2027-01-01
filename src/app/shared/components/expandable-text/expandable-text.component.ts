import { Component, ElementRef, HostListener, Input, OnDestroy, inject } from '@angular/core';

let expandableTextUid = 0;

@Component({
  selector: 'app-expandable-text',
  standalone: true,
  template: `
    @if (isExpandable) {
      <span class="preview" [title]="fullText">{{ fullText.slice(0, limit) }}…</span>
      <button
        #trigger
        type="button"
        class="sk-see-more-trigger"
        [attr.aria-haspopup]="'true'"
        [attr.aria-expanded]="open"
        [attr.aria-controls]="open ? popoverId : null"
        (mouseenter)="handleMouseEnter()"
        (mouseleave)="scheduleClose()"
        (focus)="handleFocus()"
        (blur)="handleBlur()"
        (keydown.escape)="closeAndRestore()"
        (click)="togglePopover($event)">
        See More
      </button>
    } @else {
      <span>{{ fullText || '—' }}</span>
    }
  `,
  styles: [`
    :host { display: inline-block; min-width: 0; max-width: 100%; vertical-align: middle; }
    .preview { display: block; max-width: 20ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .sk-see-more-trigger { display: inline-flex; align-items: center; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border: 0; padding: 0; background: transparent; color: var(--blue); cursor: pointer; font-size: 0.8rem; }
    .sk-see-more-trigger:focus-visible { outline: 2px solid #93c5fd; outline-offset: 2px; border-radius: 4px; }
  `],
})
export class ExpandableTextComponent implements OnDestroy {
  @Input() text: string | null | undefined = '';
  @Input() limit = 60;

  private readonly host = inject(ElementRef<HTMLElement>);
  readonly popoverId = `sk-see-more-${++expandableTextUid}`;
  open = false;
  private popover: HTMLDivElement | null = null;
  private closeTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly scrollHandler = () => {
    if (this.open) this.positionPopover();
  };

  get fullText(): string {
    return this.text?.trim() || '';
  }

  get isExpandable(): boolean {
    return this.fullText.length > this.limit;
  }

  handleMouseEnter(): void {
    if (!this.isCoarsePointer()) this.showPopover();
  }

  scheduleClose(): void {
    this.clearCloseTimer();
    this.closeTimer = setTimeout(() => this.closePopover(), 120);
  }

  handleFocus(): void {
    if (!this.isCoarsePointer()) this.showPopover();
  }

  handleBlur(): void {
    setTimeout(() => {
      if (!this.popover?.contains(document.activeElement)) this.closePopover();
    });
  }

  closeAndRestore(): void {
    this.closePopover();
    const trigger = this.host.nativeElement.querySelector('.sk-see-more-trigger') as HTMLButtonElement | null;
    trigger?.focus();
  }

  togglePopover(event: MouseEvent): void {
    event.stopPropagation();
    if (this.open) this.closePopover();
    else this.showPopover();
  }

  private showPopover(): void {
    if (!this.isExpandable || typeof document === 'undefined') return;
    this.clearCloseTimer();
    if (!this.popover) {
      const popover = document.createElement('div');
      popover.id = this.popoverId;
      popover.className = 'sk-see-more-popover';
      popover.setAttribute('role', 'tooltip');
      popover.setAttribute('tabindex', '-1');
      popover.textContent = this.fullText;
      popover.addEventListener('mouseenter', () => this.clearCloseTimer());
      popover.addEventListener('mouseleave', () => this.scheduleClose());
      (document.querySelector('.app-root') || document.body).appendChild(popover);
      this.popover = popover;
      window.addEventListener('scroll', this.scrollHandler, true);
      window.addEventListener('resize', this.scrollHandler);
    }
    this.open = true;
    this.applyPopoverStyles();
    this.positionPopover();
  }

  private applyPopoverStyles(): void {
    if (!this.popover) return;
    Object.assign(this.popover.style, {
      position: 'fixed',
      zIndex: '1200',
      width: 'auto',
      maxWidth: 'min(360px, calc(100vw - 24px))',
      maxHeight: '260px',
      overflowY: 'auto',
      padding: '10px 12px',
      border: '1px solid #e2e8f0',
      borderRadius: '8px',
      background: '#fff',
      boxShadow: '0 8px 24px #0f172a26',
      fontSize: '13px',
      lineHeight: '1.45',
      color: '#334155',
      whiteSpace: 'normal',
      overflowWrap: 'anywhere',
      opacity: '1',
      transform: 'scale(1)',
    });
  }

  private positionPopover(): void {
    if (!this.popover) return;
    if (typeof window === 'undefined') return;
    const trigger = this.host.nativeElement.querySelector('.sk-see-more-trigger') as HTMLButtonElement | null;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const popoverRect = this.popover.getBoundingClientRect();
    const padding = 8;
    const left = Math.max(padding, Math.min(rect.right - popoverRect.width, window.innerWidth - popoverRect.width - padding));
    let top = rect.bottom + 8;
    if (top + popoverRect.height > window.innerHeight - padding) {
      top = rect.top - popoverRect.height - 8;
    }
    top = Math.max(padding, Math.min(top, window.innerHeight - popoverRect.height - padding));
    this.popover.style.left = `${left}px`;
    this.popover.style.top = `${top}px`;
  }

  private closePopover(): void {
    this.clearCloseTimer();
    this.open = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('scroll', this.scrollHandler, true);
      window.removeEventListener('resize', this.scrollHandler);
    }
    this.popover?.remove();
    this.popover = null;
  }

  private clearCloseTimer(): void {
    if (this.closeTimer !== null) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }

  private isCoarsePointer(): boolean {
    return typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && (window.matchMedia('(hover: none)').matches || window.matchMedia('(pointer: coarse)').matches);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    if (!target) return;
    if (!this.host.nativeElement.contains(target) && !this.popover?.contains(target)) this.closePopover();
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    if (this.open) this.positionPopover();
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (this.open) this.positionPopover();
  }

  ngOnDestroy(): void {
    this.clearCloseTimer();
    this.closePopover();
  }
}
