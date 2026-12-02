import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LayoutService } from '../../../core/services/layout.service';
import { DataService } from '../../../core/services/data.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ToastService } from '../../../core/services/toast.service';
import { Employee } from '../../../core/models/employee.model';
import { ApiService } from '../../../core/services/api.service';

interface EmployeeFormErrors {
  name?: string;
  username?: string;
  password?: string;
  role?: string;
  status?: string;
}

@Component({
  selector: 'app-employee-add',
  standalone: true,
  imports: [FormsModule],
  template: `
<div class="page-head"><h1>Add Employee</h1></div>
<div class="card">
  <form (ngSubmit)="save()">
    <div class="form-grid">
      <div class="form-group">
        <label>Full Name *</label>
        <input [(ngModel)]="name" name="name" required>
        <div class="field-error">{{ errors.name }}</div>
      </div>
      <div class="form-group">
        <label>Username *</label>
        <input [(ngModel)]="username" name="username" required>
        <div class="field-error">{{ errors.username }}</div>
      </div>
      <div class="form-group">
        <label>Password *</label>
        <input [(ngModel)]="password" name="password" type="password" autocomplete="new-password" required>
        <div class="field-error">{{ errors.password }}</div>
      </div>
      <div class="form-group">
        <label>Mobile</label>
        <input [(ngModel)]="mobile" name="mobile">
      </div>
      <div class="form-group">
        <label>Role *</label>
        <select [(ngModel)]="role" name="role" required>
          <option value="">Select role</option>
          <option value="Employee / Cashier">Employee / Cashier</option>
          <option value="Owner / Admin">Owner / Admin</option>
        </select>
        <div class="field-error">{{ errors.role }}</div>
      </div>
      <div class="form-group">
        <label>Status *</label>
        <select [(ngModel)]="status" name="status" required>
          <option value="">Select status</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
        <div class="field-error">{{ errors.status }}</div>
      </div>
    </div>
    <div class="form-actions">
      <button class="btn btn-primary" type="submit">Save Employee</button>
      <button class="btn btn-outline" type="button" (click)="cancel()">Cancel</button>
    </div>
  </form>
</div>
`,
})
export class EmployeeAddComponent implements OnInit {
  private readonly layout = inject(LayoutService);
  private readonly data = inject(DataService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly toast = inject(ToastService);
  private readonly api = inject(ApiService);

  name = '';
  username = '';
  password = '';
  mobile = '';
  role: '' | 'Owner / Admin' | 'Employee / Cashier' = '';
  status: '' | 'Active' | 'Inactive' = '';
  errors: EmployeeFormErrors = {};

  ngOnInit(): void {
    this.layout.setTitle('Add Employee');
  }

  async save(): Promise<void> {
    this.errors = {};
    if (!this.name.trim()) this.errors.name = 'Full name is required.';
    if (!this.username.trim()) this.errors.username = 'Username is required.';
    else if (this.data.getEmployees().some(
      employee => employee.username.toLowerCase() === this.username.trim().toLowerCase(),
    )) this.errors.username = 'This username is already in use.';
    if (this.password.length < 12) this.errors.password = 'Password must contain at least 12 characters.';
    if (!this.role) this.errors.role = 'Employee role is required.';
    if (!this.status) this.errors.status = 'Employee status is required.';
    if (Object.keys(this.errors).length) return;

    try {
      const saved = await this.api.post<any>('/employees', {
        name: this.name.trim(),
        userName: this.username.trim(),
        mobile: this.mobile.trim() || null,
        role: this.role === 'Owner / Admin' ? 0 : 1,
        status: this.status === 'Active' ? 0 : 1,
        password: this.password,
      });
      const employee: Employee = {
        id: saved.id,
        name: saved.name,
        username: saved.userName,
        mobile: saved.mobile,
        role: saved.role === 0 || saved.role === 'Owner' ? 'Owner / Admin' : 'Employee / Cashier',
        status: saved.status === 1 || saved.status === 'Inactive' ? 'Inactive' : 'Active',
        createdDate: saved.createdAtUtc,
      };
      const list = this.data.getEmployees();
      list.push(employee);
      this.data.saveEmployees(list);
      this.notifications.add('info', 'Employee Added', `${employee.name} was added.`);
      this.toast.show('Employee Saved', 'Employee saved to the database', 'success');
      await this.router.navigate(['/employees']);
    } catch (error) {
      this.toast.show(
        'Save Failed',
        error instanceof Error ? error.message : 'Could not save employee.',
        'error',
      );
    }
  }

  cancel(): void {
    this.router.navigate(['/employees']);
  }
}
