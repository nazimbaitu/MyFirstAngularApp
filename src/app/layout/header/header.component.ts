import { Component, DestroyRef, inject, HostListener } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LayoutService } from '../../core/services/layout.service';
import { NotificationService } from '../../core/services/notification.service';
import { DataService } from '../../core/services/data.service';
import { ApiService } from '../../core/services/api.service';
import { DataSyncService } from '../../core/services/data-sync.service';
import { initials } from '../../core/utils/formatters';
@Component({ selector:'app-header', standalone:true, imports:[AsyncPipe,RouterLink], template:`
<header class="top-header"><button class="menu-toggle" type="button" (click)="layout.toggleSidebar()"><i class="fas fa-bars"></i></button><h2>{{layout.pageTitle$|async}}</h2><div class="header-right"><span>{{settings.shopName}}</span><button class="header-icon" type="button" routerLink="/notifications"><i class="fas fa-bell"></i>@if ((notifications.unreadCount$|async)||0; as count) { <b class="header-badge">{{count>99?'99+':count}}</b> }</button><div class="profile-menu"><button type="button" class="avatar" (click)="dropdown=!dropdown" [attr.aria-expanded]="dropdown" aria-label="Open profile menu">@if(settings.ownerPhotoUrl && !avatarImageFailed){<img [src]="api.assetUrl(settings.ownerPhotoUrl)" [alt]="profile.name || 'Shop owner'" (error)="avatarImageFailed=true">} @else {<span>{{initials(profile.name)}}</span>}</button>@if(dropdown){<div class="dropdown"><a routerLink="/profile" (click)="dropdown=false">My Profile</a><a routerLink="/settings/shop" (click)="dropdown=false">Settings</a><button type="button" (click)="logout()">Logout</button></div>}</div></div></header>` })
export class HeaderComponent {
  layout=inject(LayoutService); notifications=inject(NotificationService); private data=inject(DataService);
  readonly api=inject(ApiService); private dataSync=inject(DataSyncService); private router=inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  settings=this.data.getSettings(); profile=this.data.getProfile(); dropdown=false; initials=initials; avatarImageFailed=false;
  constructor() {
    this.data.settings$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(settings => {
      this.settings = settings;
      this.avatarImageFailed = false;
    });
  }
  logout():void {
    this.api.logout();
    this.dataSync.clearSession();
    this.dropdown=false;
    void this.router.navigateByUrl('/auth');
  }
  @HostListener('document:click',['$event'])
  outside(event:MouseEvent):void { if(!(event.target as HTMLElement).closest('.profile-menu')) this.dropdown=false; }
}
