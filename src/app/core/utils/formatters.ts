let currency = '';
export function setCurrency(value: string): void { currency = value.trim().toUpperCase(); }
export function toPaisa(v: unknown): number { const n = Number(v); return isFinite(n) ? Math.round(n * 100) : 0; }
export function fromPaisa(p: number): number { return p / 100; }
export function fmtAmount(v: number): string {
  const n = Number(v);
  const formatted = (isFinite(n) ? n : 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency ? `${currency} ${formatted}` : formatted;
}
export function fmtDate(d: string | null): string {
  if (!d) return '—';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
export function fmtDateTime(d: string | null): string {
  if (!d) return '—';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function todayISO(): string { return new Date().toISOString().slice(0, 10); }
export function nowISO(): string { return new Date().toISOString(); }
export function startOfDay(d: string): Date { const dt = new Date(d); dt.setHours(0,0,0,0); return dt; }
export function endOfDay(d: string): Date { const dt = new Date(d); dt.setHours(23,59,59,999); return dt; }
export function uid(prefix = 'ID'): string { return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`; }
export function initials(name: string): string {
  if (!name) return '?';
  return name.trim().split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase()).join('');
}
export function esc(str: unknown): string {
  if (str === null || str === undefined) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
export function referenceDisplay(reference: string): string {
  const value = reference.trim();
  const dateSuffix = /([- ]+|[\[(])(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4})(?:[\])])?\s*$/;
  const match = dateSuffix.exec(value);
  if (!match) return value;
  const dateParts = match[2].split(/[-/]/).map(Number);
  const yearFirst = match[2].startsWith(String(dateParts[0]).padStart(4, '0'));
  const year = yearFirst ? dateParts[0] : dateParts[2];
  const month = yearFirst ? dateParts[1] : dateParts[1];
  const day = yearFirst ? dateParts[2] : dateParts[0];
  const validDate = year >= 1900 && year <= 2100 && month >= 1 && month <= 12
    && day >= 1 && day <= new Date(year, month, 0).getDate();
  const prefix = value.slice(0, match.index).trimEnd();
  if (!validDate || (match[1].includes('-') && !/\d/.test(prefix))) return value;
  return prefix;
}
export function imageUrlToPngDataUrl(url: string): Promise<string | null> {
  return new Promise(resolve => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context) { resolve(null); return; }
        context.drawImage(image, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = url;
  });
}
