import { describe, it, expect } from 'vitest';
import { formatCurrency, formatDate, parseCurrency, takaInputToPaisa } from './utils.js';

describe('formatCurrency', () => {
  it('formats positive paisa to BDT with 2 decimals', () => {
    expect(formatCurrency(0)).toBe('৳0.00');
    expect(formatCurrency(100)).toBe('৳1.00');
    expect(formatCurrency(1000000)).toBe('৳10,000.00');
    expect(formatCurrency(2500050)).toBe('৳25,000.50');
    expect(formatCurrency(999999999)).toBe('৳9,999,999.99');
  });

  it('formats negative paisa correctly (symbol first)', () => {
    expect(formatCurrency(-100)).toBe('৳-1.00');
    expect(formatCurrency(-1000000)).toBe('৳-10,000.00');
  });

  it('can hide symbol', () => {
    expect(formatCurrency(1000000, false)).toBe('10,000.00');
    expect(formatCurrency(-100, false)).toBe('-1.00');
  });
});

describe('formatDate', () => {
  it('returns YYYY-MM-DD as-is (no timezone shift for calendar dates)', () => {
    expect(formatDate('2026-01-15')).toBe('2026-01-15');
    expect(formatDate('2026-12-31')).toBe('2026-12-31');
    expect(formatDate('2026-06-01')).toBe('2026-06-01');
  });

  it('formats ISO string with time to YYYY-MM-DD (default DATE_FORMAT)', () => {
    expect(formatDate('2026-11-05T10:30:00')).toBe('2026-11-05');
    expect(formatDate('2026-11-05 10:30:00')).toBe('2026-11-05');
  });

  it('formats with custom pattern', () => {
    expect(formatDate('2026-11-05T10:30:00', 'dd MMM yyyy')).toBe('05 Nov 2026');
    expect(formatDate('2026-11-05 10:30:00', 'dd MMM yyyy')).toBe('05 Nov 2026');
  });
});

describe('parseCurrency', () => {
  it('parses BDT input to paisa', () => {
    expect(parseCurrency('0')).toBe(0);
    expect(parseCurrency('1')).toBe(100);
    expect(parseCurrency('10000')).toBe(1000000);
    expect(parseCurrency('25000.50')).toBe(2500050);
    expect(parseCurrency('1,00,000')).toBe(10000000);
  });

  it('handles invalid string input', () => {
    expect(parseCurrency('')).toBe(0);
    expect(parseCurrency('abc')).toBe(0);
    expect(parseCurrency('   ')).toBe(0);
  });
});

describe('takaInputToPaisa', () => {
  it('converts valid BDT numeric strings including non-100 amounts to paisa', () => {
    expect(takaInputToPaisa('2350')).toBe(235000);
    expect(takaInputToPaisa('550')).toBe(55000);
    expect(takaInputToPaisa('25000.50')).toBe(2500050);
  });

  it('safely returns 0 for empty, negative, or non-numeric inputs (never NaN)', () => {
    expect(takaInputToPaisa('')).toBe(0);
    expect(takaInputToPaisa('   ')).toBe(0);
    expect(takaInputToPaisa('-100')).toBe(0);
    expect(takaInputToPaisa('abc')).toBe(0);
  });
});