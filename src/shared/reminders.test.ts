import { describe, it, expect } from 'vitest';
import { buildReminderMessage, buildWhatsAppUrl, formatBillingMonthLabel } from './reminders.js';

describe('formatBillingMonthLabel', () => {
  it('formats English month correctly', () => {
    expect(formatBillingMonthLabel('2026-01', 'en')).toBe('January 2026');
    expect(formatBillingMonthLabel('2026-12', 'en')).toBe('December 2026');
    expect(formatBillingMonthLabel('2026-06', 'en')).toBe('June 2026');
  });

  it('formats Bangla month correctly', () => {
    expect(formatBillingMonthLabel('2026-01', 'bn')).toBe('জানুয়ারি 2026');
    expect(formatBillingMonthLabel('2026-12', 'bn')).toBe('ডিসেম্বর 2026');
    expect(formatBillingMonthLabel('2026-06', 'bn')).toBe('জুন 2026');
  });

  it('handles invalid month gracefully', () => {
    expect(formatBillingMonthLabel('2026-13', 'en')).toBe('December 2026');
    expect(formatBillingMonthLabel('2026-00', 'en')).toBe('January 2026');
  });
});

describe('buildReminderMessage', () => {
  const baseParams = {
    tenantName: 'Ahmed Ali',
    propertyName: 'Gulshan Heights',
    buildingName: 'Block A',
    unitNumber: 'G01',
    billingPeriodStart: '2026-11-01',
    outstandingPaisa: 1000000,
    dueDate: '2026-11-05',
    organizationName: 'Demo Landlord Properties',
  };

  it('builds English message with all required fields', () => {
    const msg = buildReminderMessage({ ...baseParams, lang: 'en' });
    expect(msg).toContain('Hello Ahmed Ali');
    expect(msg).toContain('Gulshan Heights (Block A, Unit G01)');
    expect(msg).toContain('November 2026');
    expect(msg).toContain('৳10,000.00');
    expect(msg).toContain('2026-11-05');
    expect(msg).toContain('Demo Landlord Properties');
  });

  it('builds Bangla message with all required fields', () => {
    const msg = buildReminderMessage({ ...baseParams, lang: 'bn' });
    expect(msg).toContain('প্রিয় Ahmed Ali');
    expect(msg).toContain('Gulshan Heights (Block A, Unit G01)');
    expect(msg).toContain('নভেম্বর 2026');
    expect(msg).toContain('৳10,000.00');
    expect(msg).toContain('2026-11-05');
    expect(msg).toContain('Demo Landlord Properties');
  });

  it('handles zero outstanding', () => {
    const msg = buildReminderMessage({ ...baseParams, lang: 'en', outstandingPaisa: 0 });
    expect(msg).toContain('৳0.00');
  });

  it('handles different currencies (paisa to taka conversion)', () => {
    const msg = buildReminderMessage({ ...baseParams, lang: 'en', outstandingPaisa: 2500050 });
    expect(msg).toContain('৳25,000.50');
  });
});

describe('buildWhatsAppUrl', () => {
  it('builds correct wa.me URL with encoded message', () => {
    const url = buildWhatsAppUrl('8801712345678', 'Hello world');
    expect(url).toBe('https://wa.me/8801712345678?text=Hello%20world');
  });

  it('encodes special characters', () => {
    const url = buildWhatsAppUrl('8801712345678', 'Hello & goodbye\nNew line');
    expect(url).toContain('Hello%20%26%20goodbye%0ANew%20line');
  });

  it('encodes Bangla characters', () => {
    const url = buildWhatsAppUrl('8801712345678', 'প্রিয় احمد');
    expect(url).toContain('%E0%A6%AA');
  });

  it('builds valid wa.me URL for full Bangla reminder message matching server contract', () => {
    const msg = buildReminderMessage({
      lang: 'bn',
      tenantName: 'Ahmed Ali',
      propertyName: 'Gulshan Heights',
      buildingName: 'Block A',
      unitNumber: 'G01',
      billingPeriodStart: '2026-11-01',
      outstandingPaisa: 500000,
      dueDate: '2026-11-05',
      organizationName: 'Demo Landlord Properties',
    });
    const url = buildWhatsAppUrl('8801712345678', msg.trim());
    expect(url.startsWith('https://wa.me/8801712345678?text=')).toBe(true);
    expect(decodeURIComponent(url.split('text=')[1])).toBe(msg);
  });
});