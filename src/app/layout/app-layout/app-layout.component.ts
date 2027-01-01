import { isPlatformBrowser } from '@angular/common';
import { AfterViewInit, Component, ElementRef, OnDestroy, PLATFORM_ID, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { HeaderComponent } from '../header/header.component';
import { ToastContainerComponent } from '../../shared/components/toast-container/toast-container.component';
import { ModalComponent } from '../../shared/components/modal/modal.component';
@Component({ selector:'app-layout', standalone:true, imports:[RouterOutlet,SidebarComponent,HeaderComponent,ToastContainerComponent,ModalComponent], template:`
<div class="app-wrapper"><app-sidebar></app-sidebar><div class="main-area"><app-header></app-header><main class="view-container"><router-outlet></router-outlet></main></div></div>
<app-toast-container></app-toast-container><app-modal></app-modal><div id="printArea" class="print-area"></div>` })
export class AppLayoutComponent implements AfterViewInit, OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly host = inject(ElementRef<HTMLElement>);
  private mutationObserver?: MutationObserver;
  private resizeObserver?: ResizeObserver;
  private readonly wrappers = new Set<HTMLElement>();
  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.mutationObserver = new MutationObserver(() => this.scanTables());
    this.mutationObserver.observe(this.host.nativeElement, { childList: true, subtree: true });
    if (typeof ResizeObserver !== 'undefined') this.resizeObserver = new ResizeObserver(() => this.updateTableControls());
    window.addEventListener('resize', this.updateTableControls);
    this.scanTables();
  }

  private readonly updateTableControls = (): void => {
    for (const wrapper of this.wrappers) this.updateControls(wrapper);
  };

  private scanTables(): void {
    const tables = Array.from(this.host.nativeElement.querySelectorAll('table') as NodeListOf<HTMLTableElement>)
      .filter(table => !table.closest('#printArea'));
    const active = new Set(tables.map(table =>
      (table.closest('.table-wrap') as HTMLElement | null) || table.parentElement,
    ).filter((wrapper): wrapper is HTMLElement => !!wrapper));
    for (const wrapper of this.wrappers) {
      if (!active.has(wrapper)) {
        this.resizeObserver?.unobserve(wrapper);
        wrapper.removeEventListener('scroll', this.updateTableControls);
        this.wrappers.delete(wrapper);
      }
    }
    for (const wrapper of active) {
      const table = wrapper.querySelector('table');
      if (!table) continue;
      if (!wrapper.classList.contains('table-wrap')) wrapper.classList.add('sk-table-scroll-surface');
      if (!wrapper.querySelector('.sk-table-scroll-controls')) {
        const controls = document.createElement('div');
        controls.className = 'sk-table-scroll-controls';
        controls.innerHTML = '<button type="button" class="btn btn-xs btn-outline sk-table-scroll-left" aria-label="Scroll table left"><i class="fas fa-chevron-left" aria-hidden="true"></i></button><button type="button" class="btn btn-xs btn-outline sk-table-scroll-right" aria-label="Scroll table right"><i class="fas fa-chevron-right" aria-hidden="true"></i></button>';
        controls.addEventListener('click', event => {
          const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
          if (!button || button.disabled) return;
          const direction = button.classList.contains('sk-table-scroll-left') ? -1 : 1;
          wrapper.scrollBy({ left: direction * Math.max(160, wrapper.clientWidth * 0.75), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        });
        wrapper.insertBefore(controls, table);
        wrapper.addEventListener('scroll', this.updateTableControls, { passive: true });
      }
      if (!this.wrappers.has(wrapper)) {
        this.wrappers.add(wrapper);
        this.resizeObserver?.observe(wrapper);
        this.resizeObserver?.observe(table);
      }
      this.updateControls(wrapper);
    }
  }

  private updateControls(wrapper: HTMLElement): void {
    const controls = wrapper.querySelector<HTMLElement>('.sk-table-scroll-controls');
    const left = controls?.querySelector<HTMLButtonElement>('.sk-table-scroll-left');
    const right = controls?.querySelector<HTMLButtonElement>('.sk-table-scroll-right');
    if (!controls || !left || !right) return;
    const maxScroll = wrapper.scrollWidth - wrapper.clientWidth;
    controls.hidden = maxScroll <= 1;
    left.disabled = wrapper.scrollLeft <= 1;
    right.disabled = wrapper.scrollLeft >= maxScroll - 1;
  }

  ngOnDestroy(): void {
    this.mutationObserver?.disconnect();
    this.resizeObserver?.disconnect();
    if (isPlatformBrowser(this.platformId)) window.removeEventListener('resize', this.updateTableControls);
    for (const wrapper of this.wrappers) wrapper.removeEventListener('scroll', this.updateTableControls);
  }
}
