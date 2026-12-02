import { afterEach, describe, expect, it } from 'vitest';
import { fmtAmount, setCurrency } from './formatters';

describe('currency formatting', () => {
  afterEach(() => setCurrency(''));

  it('uses the currency configured for the current shop', () => {
    setCurrency('cad');
    expect(fmtAmount(1234.5)).toContain('CAD');
    expect(fmtAmount(1234.5)).toContain('1,234.50');
  });

  it('does not inject a default currency when none is configured', () => {
    expect(fmtAmount(12)).toContain('12.00');
    expect(fmtAmount(12)).not.toContain('PKR');
  });
});
