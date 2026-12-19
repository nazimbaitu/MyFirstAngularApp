import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-expandable-text',
  standalone: true,
  template: `
    @if (isExpandable) {
      <span class="preview" [title]="fullText">{{ fullText.slice(0, limit) }}…</span>
      <details>
        <summary>See More</summary>
        <span class="full-text">{{ fullText }}</span>
      </details>
    } @else {
      <span>{{ fullText || '—' }}</span>
    }
  `,
  styles: [`
    :host { display: block; min-width: 0; max-width: 100%; }
    .preview { display: block; max-width: 20ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    details { position: relative; }
    details summary { color: var(--blue); cursor: pointer; font-size: 0.8rem; }
    .full-text {
      position: absolute;
      z-index: 80;
      left: 0;
      top: 100%;
      width: min(320px, 40vw);
      max-height: 72px;
      overflow-y: auto;
      margin-top: 4px;
      padding: 8px;
      border: 1px solid var(--gray-200);
      border-radius: 6px;
      background: #fff;
      box-shadow: 0 6px 16px #0f172a22;
      white-space: normal;
      overflow-wrap: anywhere;
    }
  `],
})
export class ExpandableTextComponent {
  @Input() text: string | null | undefined = '';
  @Input() limit = 60;

  get fullText(): string {
    return this.text?.trim() || '';
  }

  get isExpandable(): boolean {
    return this.fullText.length > this.limit;
  }
}
