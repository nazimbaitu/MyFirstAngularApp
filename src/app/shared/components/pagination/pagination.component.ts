import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-pagination',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (totalItems > 0) {
      <nav class="pagination compact-pagination" aria-label="Table pagination">
        <span>Showing {{startItem}}–{{endItem}} of {{totalItems}}</span>
        @if (pageCount > 1 || totalItems > pageSize) {
          <div class="pagination-controls">
            <label class="pagination-size">Rows
              <select [ngModel]="pageSize" (ngModelChange)="changePageSize($event)" aria-label="Rows per page">
                @for (size of pageSizes; track size) { <option [ngValue]="size">{{size}}</option> }
              </select>
            </label>
            <button type="button" class="page-btn" (click)="goTo(currentPage - 1)"
              [disabled]="currentPage <= 1" aria-label="Previous page">Previous</button>
            @for (pageNumber of pages; track pageNumber) {
              <button type="button" class="page-btn" [class.active]="currentPage === pageNumber"
                [attr.aria-current]="currentPage === pageNumber ? 'page' : null"
                [attr.aria-label]="'Page ' + pageNumber" (click)="goTo(pageNumber)">{{pageNumber}}</button>
            }
            <button type="button" class="page-btn" (click)="goTo(currentPage + 1)"
              [disabled]="currentPage >= pageCount" aria-label="Next page">Next</button>
          </div>
        }
      </nav>
    }
  `,
})
export class PaginationComponent implements OnChanges {
  @Input() totalItems = 0;
  @Input() page = 1;
  @Input() pageSize = 10;
  @Output() pageChange = new EventEmitter<number>();
  @Output() pageSizeChange = new EventEmitter<number>();

  readonly pageSizes = [10, 20, 50, 100];

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.totalItems / this.pageSize));
  }

  get currentPage(): number {
    return Math.min(Math.max(1, this.page), this.pageCount);
  }

  get startItem(): number {
    return this.totalItems ? (this.currentPage - 1) * this.pageSize + 1 : 0;
  }

  get endItem(): number {
    return Math.min(this.currentPage * this.pageSize, this.totalItems);
  }

  get pages(): number[] {
    const count = this.pageCount;
    const firstPage = Math.max(1, Math.min(this.currentPage - 1, count - 2));
    return Array.from({ length: Math.min(count, 3) }, (_, index) => firstPage + index);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['totalItems'] || changes['pageSize']) && this.page > this.pageCount) {
      this.pageChange.emit(this.pageCount);
    }
  }

  goTo(page: number): void {
    const nextPage = Math.min(Math.max(1, page), this.pageCount);
    if (nextPage !== this.page) this.pageChange.emit(nextPage);
  }

  changePageSize(value: number): void {
    if (!this.pageSizes.includes(Number(value))) return;
    const size = Number(value);
    if (size === this.pageSize) return;
    this.pageSizeChange.emit(size);
    this.pageChange.emit(1);
  }
}
