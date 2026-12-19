import { Injectable, inject } from '@angular/core';
import { DataService } from './data.service';
import { CalcService } from './calc.service';
import { fmtAmount, fmtDateTime, esc } from '../utils/formatters';
import { PaymentLedger } from '../models/payment.model';
import { CustomerLedgerCycle, CustomerLedgerReport } from '../models/customer-ledger.model';
@Injectable({ providedIn: 'root' })
export class PrintService {
  private data=inject(DataService);
  private calc=inject(CalcService);
  private printShopName(settingsName:string):string {
    const name=(settingsName||'').trim();
    return /^angular\s+first\s+app$/i.test(name)||/^myfirstangularapp$/i.test(name) ? '' : name;
  }
  private write(html:string):void {
    const area=document.getElementById('printArea');
    if (area) { area.innerHTML=html; window.print(); setTimeout(()=>area.innerHTML='',500); }
  }
  printKhataReceipt(txnId:string):void {
    const tx=this.data.getTransactions().find(t=>t.id===txnId); if(!tx)return;
    const customer=this.data.getCustomers().find(c=>c.id===tx.customerId);
    const s=this.data.getSettings(), r=this.data.getReceiptSettings();
    const rows=tx.items.map(i=>`<tr><td>${esc(i.desc)}</td><td>${i.qty}</td><td>${fmtAmount(i.price)}</td><td>${fmtAmount(i.total)}</td></tr>`).join('');
    const shopName=this.printShopName(s.shopName);
    this.write(`<div class="receipt">${shopName?`<h2>${esc(shopName)}</h2>`:''}${r.showAddress?`<p>${esc(s.address)}</p>`:''}${r.showMobile?`<p>${esc(s.mobile)}</p>`:''}<hr><p><b>Khata Receipt</b></p><p>Ref: ${esc(tx.reference)}<br>Date &amp; Time: ${esc(fmtDateTime(tx.dateTime))}<br>Customer: ${esc(customer?.name||'')}</p><table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table><h3>Grand Total: ${fmtAmount(tx.total)}</h3>${r.showFooter?`<p>${esc(s.receiptFooter)}</p>`:''}</div>`);
  }
  printPaymentReceipt(payId:string):void {
    const pay=this.data.getPayments().find(p=>p.id===payId); if(!pay)return;
    const customer=this.data.getCustomers().find(c=>c.id===pay.customerId);
    const s=this.data.getSettings(), r=this.data.getReceiptSettings();
    this.write(`<div class="receipt"><h2>${esc(s.shopName)}</h2>${r.showAddress?`<p>${esc(s.address)}</p>`:''}${r.showMobile?`<p>${esc(s.mobile)}</p>`:''}<hr><p><b>Payment Receipt</b></p><p>Ref: ${esc(pay.reference)}<br>Date: ${esc(fmtDateTime(pay.dateTime))}<br>Customer: ${esc(customer?.name||'')}<br>Method: ${esc(pay.method)}<br>Amount: <b>${fmtAmount(pay.amount)}</b></p>${r.showFooter?`<p>${esc(s.receiptFooter)}</p>`:''}</div>`);
  }
  printLedger(customerId:string):void {
    const customer=this.data.getCustomers().find(c=>c.id===customerId); if(!customer)return;
    const s=this.data.getSettings(), r=this.data.getReceiptSettings();
    const cycleId=customer.currentLedgerCycleId;
    const transactions=this.data.getTransactions().filter(t=>t.customerId===customerId&&(!cycleId||t.ledgerCycleId===cycleId)&&t.status==='Completed'&&!t.reversed);
    const payments=this.data.getPayments().filter(p=>p.customerId===customerId&&(!cycleId||p.ledgerCycleId===cycleId)&&p.status==='Completed');
    const rows=[...transactions.map(t=>({date:t.dateTime,ref:t.reference,desc:t.items.map(i=>i.desc).join(', '),debit:t.total,credit:0})),...payments.map(p=>({date:p.dateTime,ref:p.reference,desc:p.method,debit:0,credit:p.amount}))].sort((a,b)=>a.date.localeCompare(b.date)).map(v=>`<tr><td>${esc(fmtDateTime(v.date))}</td><td>${esc(v.ref)}</td><td>${esc(v.desc)}</td><td>${fmtAmount(v.debit)}</td><td>${fmtAmount(v.credit)}</td></tr>`).join('');
    this.write(`<div class="receipt"><h2>${esc(s.shopName)}</h2>${r.showAddress?`<p>${esc(s.address)}</p>`:''}${r.showMobile?`<p>${esc(s.mobile)}</p>`:''}<h3>${esc(customer.name)} - Current Ledger</h3><p>Cycle ${customer.currentLedgerCycleNumber||1} | Opening Balance: ${fmtAmount(customer.currentLedgerOpeningBalance??customer.openingBalance)}</p><table><thead><tr><th>Date</th><th>Ref</th><th>Description</th><th>Debit</th><th>Credit</th></tr></thead><tbody>${rows}</tbody></table><p>Current Outstanding: ${fmtAmount(this.calc.customerBalance(customerId))}</p></div>`);
  }
  printCustomerLedgerReport(report: CustomerLedgerReport, cycles: CustomerLedgerCycle[]): void {
    const s = this.data.getSettings();
    const r = this.data.getReceiptSettings();
    const sections = cycles.map(cycle => {
      const rows = cycle.entries.map(entry => {
        const itemDetails = entry.items.map(item =>
          `<div class="ledger-item">${esc(item.description)} — ${item.quantity} × ${fmtAmount(item.unitPrice)}</div>`
        ).join('');
        return `<tr><td>${esc(fmtDateTime(entry.dateTimeUtc))}</td><td>${esc(entry.reference)}</td><td>${esc(entry.description)}${itemDetails}</td><td>${fmtAmount(entry.debit)}</td><td>${fmtAmount(entry.credit)}</td><td>${fmtAmount(entry.runningBalance)}</td></tr>`;
      }).join('');
      const period = `${fmtDateTime(cycle.startedAtUtc)} to ${cycle.closedAtUtc ? fmtDateTime(cycle.closedAtUtc) : 'Current'}`;
      return `<section><h3>Ledger Cycle ${cycle.cycleNumber}</h3><p>Period: ${esc(period)}</p><p>Opening: ${fmtAmount(cycle.openingBalance)} | Purchases: ${fmtAmount(cycle.totalPurchases)} | Payments: ${fmtAmount(cycle.totalPayments)} | Closing: ${fmtAmount(cycle.closingBalance)}</p>${cycle.balanceDisposition ? `<p>Outstanding handling: ${esc(cycle.balanceDisposition)}</p>` : ''}<table><thead><tr><th>Date</th><th>Reference</th><th>Description</th><th>Debit</th><th>Credit</th><th>Balance</th></tr></thead><tbody>${rows}</tbody></table></section>`;
    }).join('');
    const title = report.isCompleteHistory || cycles.length > 1
      ? 'Complete Customer History'
      : cycles[0]?.closedAtUtc ? 'Previous Ledger' : 'Current Ledger';
    this.write(`<div class="receipt"><h2>${esc(s.shopName)}</h2>${r.showAddress?`<p>${esc(s.address)}</p>`:''}${r.showMobile?`<p>${esc(s.mobile)}</p>`:''}<h3>${esc(report.customerName)} — ${title}</h3><p>Customer ID: ${esc(report.customerId)} | Mobile: ${esc(report.customerMobile)}</p>${sections}<p><b>Customer outstanding:</b> ${fmtAmount(report.totalOutstanding)}</p></div>`);
  }
  printPaymentLedger(ledger: PaymentLedger): void {
    const s = this.data.getSettings();
    const r = this.data.getReceiptSettings();
    const dateRange = ledger.dateFrom || ledger.dateTo
      ? `<p>Date: ${esc(ledger.dateFrom ? fmtDateTime(ledger.dateFrom) : 'Any')} to ${esc(ledger.dateTo ? fmtDateTime(ledger.dateTo) : 'Any')}</p>`
      : '';
    const rows = ledger.entries.map(entry =>
      `<tr><td>${esc(fmtDateTime(entry.date))}</td><td>${esc(entry.reference)}</td><td>${esc(entry.method)}</td><td>${fmtAmount(entry.amount)}</td><td>${fmtAmount(entry.cumulativeTotal)}</td></tr>`
    ).join('');
    this.write(`<div class="receipt"><h2>${esc(s.shopName)}</h2>${r.showAddress?`<p>${esc(s.address)}</p>`:''}${r.showMobile?`<p>${esc(s.mobile)}</p>`:''}<h3>Payment Ledger</h3><p>Customer: ${esc(ledger.customerName)} (${esc(ledger.customerMobile)})</p>${dateRange}<table><thead><tr><th>Date</th><th>Reference</th><th>Method</th><th>Amount</th><th>Cumulative</th></tr></thead><tbody>${rows}</tbody></table><p><b>Total Paid:</b> ${fmtAmount(ledger.totalPaid)} | <b>Count:</b> ${ledger.paymentCount} | <b>Average:</b> ${fmtAmount(ledger.averagePayment)} | <b>Outstanding:</b> ${fmtAmount(ledger.currentOutstanding)}</p></div>`);
  }
}
