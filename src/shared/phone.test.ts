import { describe, it, expect } from 'vitest';
import { normalizeBangladeshPhone } from './phone.js';

describe('normalizeBangladeshPhone', () => {
  it('normalizes 01XXXXXXXXX to 8801XXXXXXXXX', () => {
    const result = normalizeBangladeshPhone('01712345678');
    expect(result.valid).toBe(true);
    expect(result.normalized).toBe('8801712345678');
    expect(result.display).toBe('+8801712345678');
  });

  it('normalizes +8801XXXXXXXXX to 8801XXXXXXXXX', () => {
    const result = normalizeBangladeshPhone('+8801712345678');
    expect(result.valid).toBe(true);
    expect(result.normalized).toBe('8801712345678');
    expect(result.display).toBe('+8801712345678');
  });

  it('keeps 8801XXXXXXXXX as is', () => {
    const result = normalizeBangladeshPhone('8801712345678');
    expect(result.valid).toBe(true);
    expect(result.normalized).toBe('8801712345678');
    expect(result.display).toBe('+8801712345678');
  });

  it('handles spaces and dashes', () => {
    const result = normalizeBangladeshPhone('01712-345 678');
    expect(result.valid).toBe(true);
    expect(result.normalized).toBe('8801712345678');
  });

  it('rejects invalid numbers', () => {
    const result = normalizeBangladeshPhone('1234567890');
    expect(result.valid).toBe(false);
    expect(result.normalized).toBeNull();
    expect(result.error).toContain('Invalid Bangladesh mobile number');
  });

  it('rejects empty string', () => {
    const result = normalizeBangladeshPhone('');
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Tenant phone number is missing.');
  });

  it('rejects null', () => {
    const result = normalizeBangladeshPhone(null);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Tenant phone number is missing.');
  });

  it('rejects undefined', () => {
    const result = normalizeBangladeshPhone(undefined);
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Tenant phone number is missing.');
  });

  it('rejects wrong prefix (02)', () => {
    const result = normalizeBangladeshPhone('0212345678');
    expect(result.valid).toBe(false);
  });

  it('rejects too short number', () => {
    const result = normalizeBangladeshPhone('017123456');
    expect(result.valid).toBe(false);
  });

  it('rejects too long number', () => {
    const result = normalizeBangladeshPhone('0171234567890');
    expect(result.valid).toBe(false);
  });
});