import { Component, DestroyRef, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DataService } from '../../core/services/data.service';
import { LayoutService } from '../../core/services/layout.service';
import { NotificationService } from '../../core/services/notification.service';
import { ApiService } from '../../core/services/api.service';
@Component({ selector:'app-sidebar', standalone:true, imports:[AsyncPipe,RouterLink,RouterLinkActive], template:`
@if (layout.sidebarOpen$ | async) { <div class="sidebar-overlay" (click)="layout.closeSidebar()"></div> }
<aside class="sidebar" [class.open]="(layout.sidebarOpen$ | async)">
<div class="brand"><a routerLink="/dashboard" aria-label="Go to Dashboard" (click)="layout.closeSidebar()">@if (settings.logo && !logoImageFailed) { <img [src]="api.assetUrl(settings.logo)" alt="Shop logo" (error)="logoImageFailed=true"> } @else { <i class="fas fa-store brand-icon"></i> }<div><strong>{{settings.shopName}}</strong><small>Management</small></div></a></div>
<nav>
<a routerLink="/dashboard" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-chart-pie"></i><span>Dashboard</span></a>
<div class="nav-dropdown" [class.open]="openMenu === 'customers'" (mouseenter)="openMenuOnHover('customers')" (mouseleave)="closeMenuOnLeave()">
  <button type="button" class="nav-dropdown-trigger" [attr.aria-expanded]="openMenu === 'customers'" (click)="toggleMenu('customers')"><i class="fas fa-users"></i><span>Customers</span><i class="fas fa-chevron-down nav-chevron"></i></button>
  <div class="nav-dropdown-menu"><a routerLink="/customers" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-list"></i> All Customers</a><a routerLink="/customers/add" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-user-plus"></i> Add Customer</a></div>
</div>
<div class="nav-dropdown" [class.open]="openMenu === 'khata'" (mouseenter)="openMenuOnHover('khata')" (mouseleave)="closeMenuOnLeave()">
  <button type="button" class="nav-dropdown-trigger" [attr.aria-expanded]="openMenu === 'khata'" (click)="toggleMenu('khata')"><i class="fas fa-book"></i><span>Khata Management</span><i class="fas fa-chevron-down nav-chevron"></i></button>
  <div class="nav-dropdown-menu"><a routerLink="/khata/new" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-plus-circle"></i> New Khata Entry</a><a routerLink="/transactions" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-exchange-alt"></i> All Transactions</a><a routerLink="/ledger" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-scroll"></i> Customer Ledger</a></div>
</div>
<div class="nav-dropdown" [class.open]="openMenu === 'payments'" (mouseenter)="openMenuOnHover('payments')" (mouseleave)="closeMenuOnLeave()">
  <button type="button" class="nav-dropdown-trigger" [attr.aria-expanded]="openMenu === 'payments'" (click)="toggleMenu('payments')"><i class="fas fa-hand-holding-usd"></i><span>Payments</span><i class="fas fa-chevron-down nav-chevron"></i></button>
  <div class="nav-dropdown-menu"><a routerLink="/payments/receive" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-money-bill-wave"></i> Receive Payment</a><a routerLink="/payments/history" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-history"></i> Payment History</a><a routerLink="/payments/ledger" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-book-open"></i> Payment Ledger</a></div>
</div>
<div class="nav-dropdown" [class.open]="openMenu === 'employees'" (mouseenter)="openMenuOnHover('employees')" (mouseleave)="closeMenuOnLeave()">
  <button type="button" class="nav-dropdown-trigger" [attr.aria-expanded]="openMenu === 'employees'" (click)="toggleMenu('employees')"><i class="fas fa-user-tie"></i><span>Employees</span><i class="fas fa-chevron-down nav-chevron"></i></button>
  <div class="nav-dropdown-menu"><a routerLink="/employees" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-users"></i> All Employees</a><a routerLink="/employees/add" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-user-plus"></i> Add Employee</a></div>
</div>
<div class="nav-dropdown" [class.open]="openMenu === 'reports'" (mouseenter)="openMenuOnHover('reports')" (mouseleave)="closeMenuOnLeave()">
  <button type="button" class="nav-dropdown-trigger" [attr.aria-expanded]="openMenu === 'reports'" (click)="toggleMenu('reports')"><i class="fas fa-chart-bar"></i><span>Reports</span><i class="fas fa-chevron-down nav-chevron"></i></button>
  <div class="nav-dropdown-menu"><a routerLink="/reports/daily" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-calendar-day"></i> Daily Summary</a><a routerLink="/reports/monthly" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-calendar-alt"></i> Monthly Summary</a><a routerLink="/reports/outstanding" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-exclamation-triangle"></i> Outstanding Balances</a></div>
</div>
<a routerLink="/notifications" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-bell"></i><span>Notifications</span>@if ((notificationService.unreadCount$|async)||0; as count) { <b class="nav-badge">{{count>99?'99+':count}}</b> }</a>
<div class="nav-dropdown" [class.open]="openMenu === 'settings'" (mouseenter)="openMenuOnHover('settings')" (mouseleave)="closeMenuOnLeave()">
  <button type="button" class="nav-dropdown-trigger" [attr.aria-expanded]="openMenu === 'settings'" (click)="toggleMenu('settings')"><i class="fas fa-cog"></i><span>Settings</span><i class="fas fa-chevron-down nav-chevron"></i></button>
  <div class="nav-dropdown-menu"><a routerLink="/settings/shop" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-store-alt"></i> Shop Settings</a><a routerLink="/settings/receipt" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-receipt"></i> Receipt Settings</a><a routerLink="/profile" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-user-shield"></i> Account &amp; Login</a></div>
</div>
<a routerLink="/profile" routerLinkActive="active" (click)="layout.closeSidebar()"><i class="fas fa-user-circle"></i> My Profile</a>
</nav><div class="sidebar-footer">| Nazim developer Shop management |</div></aside>` })
export class SidebarComponent {
  layout=inject(LayoutService); notificationService=inject(NotificationService);
  api=inject(ApiService);
  private data=inject(DataService); private readonly destroyRef = inject(DestroyRef); settings=this.data.getSettings();
  logoImageFailed = false;
  openMenu = '';
  constructor() {
    this.data.settings$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(settings => {
      this.settings = settings;
      this.logoImageFailed = false;
    });
  }
  toggleMenu(menu: string): void {
    this.openMenu = this.openMenu === menu ? '' : menu;
  }
  openMenuOnHover(menu: string): void {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      this.openMenu = menu;
    }
  }
  closeMenuOnLeave(): void {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      this.openMenu = '';
    }
  }
}
