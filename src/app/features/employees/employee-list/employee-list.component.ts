import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LayoutService } from '../../../core/services/layout.service';
import { DataService } from '../../../core/services/data.service';
import { ModalService } from '../../../core/services/modal.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ToastService } from '../../../core/services/toast.service';
import { Employee } from '../../../core/models/employee.model';
import { esc, fmtDate } from '../../../core/utils/formatters';
import { ExpandableTextComponent } from '../../../shared/components/expandable-text/expandable-text.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';

@Component({
  selector: 'app-employee-list',
  standalone: true,
  imports: [RouterLink, ExpandableTextComponent, PaginationComponent],
  template: `
<div class="page-head">
  <h1>Employees</h1>
  <a class="btn btn-primary" routerLink="/employees/add"><i class="fas fa-user-plus"></i> Add Employee</a>
</div>
<div class="card table-wrap">
  <table class="data-table">
    <thead>
      <tr><th>ID</th><th>Name</th><th>Username</th><th>Mobile</th><th>Role</th><th>Status</th><th>Created</th><th>Actions</th></tr>
    </thead>
    <tbody>
      @for (employee of pagedEmployees; track employee.id) {
        <tr>
          <td>{{ employee.id }}</td>
          <td><app-expandable-text [text]="employee.name" [limit]="32"></app-expandable-text></td>
          <td><app-expandable-text [text]="employee.username" [limit]="24"></app-expandable-text></td>
          <td>{{ employee.mobile || '—' }}</td>
          <td>
            <span class="pill" [class.pill-admin]="employee.role === 'Owner / Admin'" [class.pill-cashier]="employee.role === 'Employee / Cashier'">
              {{ employee.role === 'Owner / Admin' ? 'Admin' : 'Cashier' }}
            </span>
          </td>
          <td>
            <span class="pill" [class.pill-active]="employee.status === 'Active'" [class.pill-inactive]="employee.status === 'Inactive'">
              {{ employee.status }}
            </span>
          </td>
          <td>{{ fmtDate(employee.createdDate) }}</td>
          <td>
            <button class="btn btn-xs btn-outline" (click)="edit(employee)">Edit</button>
            <button class="btn btn-xs btn-outline" (click)="toggle(employee)">
              {{ employee.status === 'Active' ? 'Deactivate' : 'Activate' }}
            </button>
          </td>
        </tr>
      } @empty {
        <tr><td colspan="8" class="text-center">No employees found.</td></tr>
      }
    </tbody>
  </table>
  <app-pagination [totalItems]="employees.length" [page]="page" [pageSize]="pageSize"
    (pageChange)="page=$event" (pageSizeChange)="pageSize=$event"></app-pagination>
</div>
`,
})
export class EmployeeListComponent implements OnInit {
  private readonly layout = inject(LayoutService);
  private readonly data = inject(DataService);
  private readonly modal = inject(ModalService);
  private readonly notifications = inject(NotificationService);
  private readonly toast = inject(ToastService);

  employees = this.data.getEmployees();
  page = 1;
  pageSize = 10;
  fmtDate = fmtDate;

  get pagedEmployees(): Employee[] {
    return this.employees.slice((this.page - 1) * this.pageSize, this.page * this.pageSize);
  }

  ngOnInit(): void {
    this.layout.setTitle('Employees');
  }

  edit(employee: Employee): void {
    this.modal.open({
      title: `Edit ${esc(employee.name)}`,
      body: `<div class="form-grid"><div class="form-group"><label>Name</label><input id="emp-name" value="${esc(employee.name)}"></div><div class="form-group"><label>Username</label><input id="emp-user" value="${esc(employee.username)}"></div><div class="form-group"><label>Mobile</label><input id="emp-mobile" value="${esc(employee.mobile || '')}"></div><div class="form-group"><label>Role</label><select id="emp-role"><option${employee.role === 'Owner / Admin' ? ' selected' : ''}>Owner / Admin</option><option${employee.role === 'Employee / Cashier' ? ' selected' : ''}>Employee / Cashier</option></select></div><div class="form-group"><label>Status</label><select id="emp-status"><option${employee.status === 'Active' ? ' selected' : ''}>Active</option><option${employee.status === 'Inactive' ? ' selected' : ''}>Inactive</option></select></div></div>`,
      buttons: [
        { label: 'Cancel', className: 'btn-outline', close: true },
        { label: 'Save', className: 'btn-primary', close: true, onClick: () => this.saveEdit(employee) },
      ],
    });
  }

  saveEdit(employee: Employee): void {
    const get = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value || '';
    const list = this.data.getEmployees();
    const index = list.findIndex(item => item.id === employee.id);
    if (index >= 0) {
      list[index] = {
        ...list[index],
        name: get('emp-name').trim(),
        username: get('emp-user').trim(),
        mobile: get('emp-mobile').trim(),
        role: get('emp-role') === 'Owner / Admin' ? 'Owner / Admin' : 'Employee / Cashier',
        status: get('emp-status') === 'Active' ? 'Active' : 'Inactive',
      };
      this.data.saveEmployees(list);
      this.employees = list;
      this.notifications.add('info', 'Employee Updated', `${employee.name} was updated.`);
      this.toast.show('Employee Saved', 'Changes saved successfully', 'success');
    }
  }

  toggle(employee: Employee): void {
    const next = employee.status === 'Active' ? 'Inactive' : 'Active';
    this.modal.confirm(
      `Set ${employee.name} to ${next}?`,
      `Change employee status to ${next}?`,
      () => {
        const list = this.data.getEmployees();
        const index = list.findIndex(item => item.id === employee.id);
        if (index >= 0) {
          list[index] = { ...list[index], status: next };
          this.data.saveEmployees(list);
          this.employees = list;
          this.notifications.add('info', 'Employee Status Changed', `${employee.name} is now ${next}.`);
          this.toast.show('Status Updated', `${employee.name} is now ${next}`, 'success');
        }
      },
    );
  }
}
