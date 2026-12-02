import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LayoutService } from '../../../core/services/layout.service';
import { DataService } from '../../../core/services/data.service';
import { CalcService, LedgerEntry } from '../../../core/services/calc.service';
import { PrintService } from '../../../core/services/print.service';
import { fmtAmount, fmtDateTime } from '../../../core/utils/formatters';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { CustomerSearchSelectComponent } from '../../../shared/components/customer-search-select/customer-search-select.component';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
@Component({selector:'app-ledger',standalone:true,imports:[FormsModule,CurrencyFormatPipe,EmptyStateComponent,CustomerSearchSelectComponent],template:`
<div class="page-head"><h1>Customer Ledger</h1><div class="ledger-export-actions"><button class="btn btn-outline" (click)="exportExcel()" [disabled]="!customerId||!filtered.length"><i class="fas fa-file-excel"></i> Excel</button><button class="btn btn-navy" (click)="exportPdf()" [disabled]="!customerId||!filtered.length"><i class="fas fa-file-pdf"></i> PDF</button><button class="btn btn-outline" (click)="printLedger()" [disabled]="!customerId"><i class="fas fa-print"></i> Print Ledger</button></div></div><div class="card toolbar"><div class="form-group"><label>Customer</label><app-customer-search-select [customers]="customers" [selectedCustomerId]="customerId" (selectedCustomerIdChange)="selectCustomer($event)"></app-customer-search-select></div><div class="form-group"><label>From</label><input type="date" [(ngModel)]="dateFrom" (change)="load()"></div><div class="form-group"><label>To</label><input type="date" [(ngModel)]="dateTo" (change)="load()"></div><button class="btn btn-outline" (click)="reset()">Reset</button></div>
@if(customerId&&filtered.length){<div class="ledger-summary-grid"><div class="ledger-summary-item"><small>Opening Balance</small><b>{{summary.opening|currencyFormat}}</b></div><div class="ledger-summary-item"><small>Total Khata</small><b class="text-orange">{{summary.totalDebit|currencyFormat}}</b></div><div class="ledger-summary-item"><small>Total Payments</small><b class="text-green">{{summary.totalCredit|currencyFormat}}</b></div><div class="ledger-summary-item"><small>Current Outstanding</small><b [class.text-red]="summary.current>0">{{summary.current|currencyFormat}}</b></div></div><div class="card table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Reference</th><th>Description</th><th>Debit (Khata)</th><th>Credit (Payment)</th><th>Running Balance</th></tr></thead><tbody>@for(e of filtered;track e.reference){<tr><td>{{fmtDate(e.date)}}</td><td>{{e.reference}}</td><td>{{e.description}}</td><td class="amount text-orange">{{e.debit?fmtAmount(e.debit):'—'}}</td><td class="amount text-green">{{e.credit?fmtAmount(e.credit):'—'}}</td><td class="amount">{{e.runningBalance|currencyFormat}}</td></tr>}</tbody></table></div>}@else{<app-empty-state icon="fa-scroll" [title]="customerId?'No ledger entries':'Select a customer'" [message]="customerId?'No ledger entries match the selected date range.':'Search for a customer to view ledger entries.'"></app-empty-state>}`})
export class LedgerComponent implements OnInit {
  private layout=inject(LayoutService);private data=inject(DataService);private calc=inject(CalcService);private route=inject(ActivatedRoute);private print=inject(PrintService);
  customers=this.data.getCustomers();customerId='';dateFrom='';dateTo='';entries:LedgerEntry[]=[];filtered:LedgerEntry[]=[];summary={opening:0,totalDebit:0,totalCredit:0,current:0};fmtDate=fmtDateTime;fmtAmount=fmtAmount;
  ngOnInit(){this.layout.setTitle('Customer Ledger');this.customerId=this.route.snapshot.queryParamMap.get('customer')||'';this.load();}
  load(){
    if(!this.customerId){this.entries=[];this.filtered=[];this.summary={opening:0,totalDebit:0,totalCredit:0,current:0};return;}
    const ledger=this.calc.customerLedger(this.customerId);
    this.entries=ledger.entries;
    this.filtered=this.entries.filter(e=>(!this.dateFrom||e.date.slice(0,10)>=this.dateFrom)&&(!this.dateTo||e.date.slice(0,10)<=this.dateTo));
    const activity=this.filtered.filter(entry=>entry.type!=='opening');
    this.summary={
      opening:ledger.summary.opening,
      totalDebit:activity.reduce((sum,entry)=>sum+Math.round(entry.debit*100),0)/100,
      totalCredit:activity.reduce((sum,entry)=>sum+Math.round(entry.credit*100),0)/100,
      current:this.filtered[this.filtered.length-1]?.runningBalance??ledger.summary.opening,
    };
  }
  selectCustomer(customerId:string):void{this.customerId=customerId;this.load();}
  reset(){this.dateFrom='';this.dateTo='';this.load();}
  printLedger(){if(this.customerId)this.print.printLedger(this.customerId);}
  exportExcel():void{if(!this.customerId||!this.filtered.length)return;const rows=this.filtered.map(entry=>[fmtDateTime(entry.date),entry.reference,entry.description,entry.debit||0,entry.credit||0,entry.runningBalance||0]);const sheet=XLSX.utils.aoa_to_sheet([['Customer Ledger'],['Customer',this.customerName()],['Opening Balance',this.summary.opening],['Total Khata',this.summary.totalDebit],['Total Payments',this.summary.totalCredit],['Current Outstanding',this.summary.current],[],['Date','Reference','Description','Debit (Khata)','Credit (Payment)','Running Balance'],...rows]);sheet['!cols']=[{wch:22},{wch:18},{wch:40},{wch:18},{wch:18},{wch:18}];const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Ledger');XLSX.writeFile(book,`ledger-${this.fileName()}.xlsx`);}
  exportPdf():void{if(!this.customerId||!this.filtered.length)return;const doc=new jsPDF();doc.text(`${this.customerName()} - Customer Ledger`,14,15);doc.text(`Opening: ${fmtAmount(this.summary.opening)} | Khata: ${fmtAmount(this.summary.totalDebit)} | Payments: ${fmtAmount(this.summary.totalCredit)} | Balance: ${fmtAmount(this.summary.current)}`,14,23);autoTable(doc,{startY:30,head:[['Date','Reference','Description','Debit','Credit','Balance']],body:this.filtered.map(entry=>[fmtDateTime(entry.date),entry.reference,entry.description,fmtAmount(entry.debit),fmtAmount(entry.credit),fmtAmount(entry.runningBalance||0)])});doc.save(`ledger-${this.fileName()}.pdf`);}
  private customerName():string{return this.customers.find(customer=>customer.id===this.customerId)?.name||'customer';}
  private fileName():string{return this.customerName().toLocaleLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'customer';}
}
