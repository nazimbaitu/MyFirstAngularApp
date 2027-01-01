import { afterEach, describe, expect, it } from 'vitest';
import { fmtAmount, referenceDisplay, setCurrency } from './formatters';

describe('currency formatting', () => {
  afterEach(() => setCurrency(''));

  it('uses the currency configured for the current shop', () => {
    setCurrency('cad');
    expect(fmtAmount(1234.5)).toContain('CAD');
    expect(fmtAmount(1234.5)).toContain('1,234.50');
  });

  describe('reference display formatting', () => {
    it('removes recognizable date suffixes without changing numeric references', () => {
      expect(referenceDisplay('KH-1234 2026-12-27')).toBe('KH-1234');
      expect(referenceDisplay('KH-1234 (27/12/2026)')).toBe('KH-1234');
      expect(referenceDisplay('KH-1234')).toBe('KH-1234');
      expect(referenceDisplay('KH-2026-12-27')).toBe('KH-2026-12-27');
    });
  });

  it('does not inject a default currency when none is configured', () => {
    expect(fmtAmount(12)).toContain('12.00');
    expect(fmtAmount(12)).not.toContain('PKR');
  });
});
