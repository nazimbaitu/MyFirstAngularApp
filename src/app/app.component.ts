import { Component, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { LayoutService } from './core/services/layout.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [AsyncPipe, RouterOutlet],
  template: '<div class="app-root" [class.theme-dark]="layout.darkMode$ | async"><router-outlet></router-outlet></div>',
})
export class AppComponent {
  readonly layout = inject(LayoutService);
}
