import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LayoutService } from '../../../core/services/layout.service';
import { DataService } from '../../../core/services/data.service';
import { ModalService } from '../../../core/services/modal.service';
import { PrintService } from '../../../core/services/print.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ToastService } from '../../../core/services/toast.service';
import { Customer } from '../../../core/models/customer.model';
import { Transaction } from '../../../core/models/transaction.model';
import { fmtAmount, fmtDateTime, esc, referenceDisplay } from '../../../core/utils/formatters';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ExpandableTextComponent } from '../../../shared/components/expandable-text/expandable-text.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { CustomerSearchSelectComponent } from '../../../shared/components/customer-search-select/customer-search-select.component';
import { ApiService } from '../../../core/services/api.service';
@Component({selector:'app-transactions',standalone:true,imports:[FormsModule,RouterLink,CurrencyFormatPipe,EmptyStateComponent,ExpandableTextComponent,PaginationComponent,CustomerSearchSelectComponent],template:`
<div class="page-head"><h1>Transactions</h1><a class="btn btn-primary" routerLink="/khata/new"><i class="fas fa-plus"></i> New Entry</a></div><div class="card toolbar"><div class="search-input-wrap"><i class="fas fa-search"></i><input [(ngModel)]="search" (ngModelChange)="scheduleSearch()" placeholder="Reference, customer name or ID"></div><app-customer-search-select [customers]="customers" [selectedCustomerId]="customerId" placeholder="All customers — search name or ID" (selectedCustomerIdChange)="selectCustomer($event)"></app-customer-search-select><input type="date" [(ngModel)]="dateFrom" (change)="apply()"><input type="date" [(ngModel)]="dateTo" (change)="apply()"><select [(ngModel)]="status" (change)="apply()"><option value="all">All status</option><option>Completed</option><option>Cancelled</option></select><button class="btn btn-outline" (click)="reset()">Reset</button></div>
@if(filtered.length){<div class="card table-wrap transactions-table-wrap"><table class="data-table transactions-table"><thead><tr><th>Reference</th><th class="sortable" (click)="sort('dateTime')">Date & Time</th><th>Customer</th><th>Items</th><th class="sortable" (click)="sort('amount')">Amount</th><th>By</th><th>Status</th><th>Actions</th></tr></thead><tbody>@for(t of paged;track t.id){<tr><td>{{referenceLabel(t.reference)}}</td><td>{{fmtDate(t.dateTime)}}</td><td><app-expandable-text [text]="customerName(t.customerId)" [limit]="28"></app-expandable-text></td><td><app-expandable-text [text]="summary(t)"></app-expandable-text></td><td class="amount">{{t.total|currencyFormat}}</td><td><app-expandable-text [text]="createdByLabel(t)" [limit]="24"></app-expandable-text></td><td><span class="pill" [class.pill-cancelled]="t.status==='Cancelled'">{{t.status}}</span></td><td class="transaction-actions"><button class="btn btn-xs btn-outline" (click)="view(t)">View</button><button class="btn btn-xs btn-outline" (click)="print.printKhataReceipt(t.id)">Print</button>@if(!t.reversed){<button class="btn btn-xs btn-danger" (click)="reverse(t)" [disabled]="operationInFlight.has(t.id)">{{operationInFlight.has(t.id)?'Cancelling…':'Reverse'}}</button>}@else{<button class="btn btn-xs btn-green" (click)="uncancel(t)" [disabled]="operationInFlight.has(t.id)">{{operationInFlight.has(t.id)?'Restoring…':'Un-cancel'}}</button>}</td></tr>}</tbody></table><app-pagination [totalItems]="filtered.length" [page]="page" [pageSize]="pageSize" (pageChange)="page=$event" (pageSizeChange)="pageSize=$event"></app-pagination></div>}@else{<app-empty-state icon="fa-exchange-alt" title="No transactions" message="No transactions match the selected filters."></app-empty-state>}`})
export class TransactionsComponent implements OnInit, OnDestroy {
  private layout=inject(LayoutService);private data=inject(DataService);private modal=inject(ModalService);print=inject(PrintService);private notifications=inject(NotificationService);private toast=inject(ToastService);private api=inject(ApiService);
  customers:Customer[]=this.data.getCustomers();transactions:Transaction[]=[];filtered:Transaction[]=[];search='';customerId='';dateFrom='';dateTo='';status='all';page=1;pageSize=10;desc=true;fmtDate=fmtDateTime;
  private customersById=new Map(this.customers.map(customer=>[customer.id,customer]));private searchTimer:ReturnType<typeof setTimeout>|undefined;
  ngOnInit(){this.layout.setTitle('Transactions');this.load();}
  operationInFlight=new Set<string>();
  ngOnDestroy():void{if(this.searchTimer)clearTimeout(this.searchTimer);}
  load(){this.transactions=this.data.getTransactions();this.apply();}
  scheduleSearch(){if(this.searchTimer)clearTimeout(this.searchTimer);this.searchTimer=setTimeout(()=>this.apply(),160);}
  apply(){if(this.searchTimer)clearTimeout(this.searchTimer);this.searchTimer=undefined;const q=this.search.toLowerCase();this.filtered=this.transactions.filter(t=>(!q||t.reference.toLowerCase().includes(q)||this.referenceLabel(t.reference).toLowerCase().includes(q)||this.customerName(t.customerId).toLowerCase().includes(q)||t.customerId.toLowerCase().includes(q))&&(!this.customerId||t.customerId===this.customerId)&&(!this.dateFrom||t.dateTime.slice(0,10)>=this.dateFrom)&&(!this.dateTo||t.dateTime.slice(0,10)<=this.dateTo)&&(this.status==='all'||t.status===this.status));this.filtered.sort((a,b)=>b.dateTime.localeCompare(a.dateTime));this.page=1;}
  reset(){this.search='';this.customerId='';this.dateFrom='';this.dateTo='';this.status='all';this.apply();}
  selectCustomer(customerId:string){this.customerId=customerId;this.apply();}
  sort(key:string,initial=false){if(!initial&&key==='amount'){this.filtered.sort((a,b)=>(a.total-b.total)*(this.desc?1:-1));this.desc=!this.desc;}else if(!initial){this.desc=!this.desc;this.filtered.sort((a,b)=>b.dateTime.localeCompare(a.dateTime)*(this.desc?-1:1));}}
  get paged(){return this.filtered.slice((this.page-1)*this.pageSize,this.page*this.pageSize);}
  referenceLabel(reference:string){const suffix=referenceDisplay(reference).replace(/^KH-?/i,'').toUpperCase();return `KH-${suffix}`;}
  createdByLabel(transaction:Transaction){return transaction.createdByName||`Unknown user (${transaction.createdBy.slice(0,8).toUpperCase()})`;}
  customerName(id:string){return this.customersById.get(id)?.name||'Unknown';}summary(t:Transaction){return t.items.map(i=>i.desc).join(', ');}
  view(t:Transaction){const rows=t.items.map(i=>`<tr><td>${esc(i.desc)}</td><td>${i.qty}</td><td>${fmtAmount(i.price)}</td><td>${fmtAmount(i.total)}</td></tr>`).join('');this.modal.open({title:`Transaction ${esc(this.referenceLabel(t.reference))}`,body:`<p><b>Customer:</b> ${esc(this.customerName(t.customerId))}<br><b>Date:</b> ${esc(fmtDateTime(t.dateTime))}</p><table class="data-table"><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table><p class="text-right"><b>Total: ${fmtAmount(t.total)}</b></p>`,buttons:[{label:'Close',className:'btn-outline',close:true}]});}
  reverse(t:Transaction){this.modal.confirm(`Reverse ${referenceDisplay(t.reference)}?`,`This will cancel and reverse the khata entry.`,()=>{void this.cancel(t);});}
  private async cancel(t:Transaction):Promise<void>{
    if(this.operationInFlight.has(t.id))return;
    this.operationInFlight.add(t.id);
    try{
      await this.api.post<void>(`/transactions/${encodeURIComponent(t.id)}/cancel`,{});
      await this.refreshTransactions();
      this.notifications.add('warning','Transaction Reversed',`${t.reference} was reversed.`);
      this.toast.show('Transaction Reversed','The khata entry was cancelled','warning');
    }catch(error:unknown){this.toast.show('Cancel Failed',error instanceof Error?error.message:'Could not cancel transaction','error');}
    finally{this.operationInFlight.delete(t.id);}
  }
  uncancel(t:Transaction){this.modal.confirm(`Un-cancel ${referenceDisplay(t.reference)}?`,'This will restore the transaction and include it in the customer balance again.',()=>{void this.restore(t);});}
  private async restore(t:Transaction):Promise<void>{
    if(this.operationInFlight.has(t.id))return;
    this.operationInFlight.add(t.id);
    try{
      await this.api.post<void>(`/transactions/${encodeURIComponent(t.id)}/uncancel`,{});
      await this.refreshTransactions();
      this.notifications.add('credit','Transaction Restored',`${t.reference} was restored.`);
      this.toast.show('Transaction Restored','The khata entry was restored','success');
    }catch(error:unknown){this.toast.show('Restore Failed',error instanceof Error?error.message:'Could not restore transaction','error');}
    finally{this.operationInFlight.delete(t.id);}
  }
  private async refreshTransactions():Promise<void>{
    const transactions=await this.api.get<any[]>('/transactions');
    const mapped=transactions.map(x=>({
      id:x.id,reference:x.reference,customerId:x.customerId,ledgerCycleId:x.ledgerCycleId,
      dateTime:x.dateTimeUtc,
      items:x.items.map((item:any)=>({desc:item.description,qty:item.quantity,price:item.unitPrice,total:item.total})),
      total:x.total,notes:x.notes,createdBy:x.createdBy,createdByName:x.createdByName,
      status:x.status===1||x.status==='Cancelled'?'Cancelled':'Completed',reversed:x.reversed,
    })) as Transaction[];
    this.data.saveTransactions(mapped);
    this.transactions=mapped;
    this.apply();
  }
}
