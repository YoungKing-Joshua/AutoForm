import { describe, expect, it } from 'vitest';
import {
  digitalAddress,
  ghanaCard,
  normalizeDigitalAddress,
  normalizeGhanaCard,
  normalizePhone,
  optional,
  phone,
  tin,
} from './common';

describe('normalisers', () => {
  it('formats Ghana Card numbers', () => {
    expect(normalizeGhanaCard('gha 123456789 0')).toBe('GHA-123456789-0');
    expect(normalizeGhanaCard('GHA-123456789-0')).toBe('GHA-123456789-0');
  });
  it('turns international and 9-digit phones into 10-digit local form', () => {
    expect(normalizePhone('+233 24 412 3456')).toBe('0244123456');
    expect(normalizePhone('244123456')).toBe('0244123456');
    expect(normalizePhone('024-412-3456')).toBe('0244123456');
  });
  it('formats digital addresses with 3- and 4-digit middles', () => {
    expect(normalizeDigitalAddress('ga1436447')).toBe('GA-143-6447');
    expect(normalizeDigitalAddress('ws 1234 5678')).toBe('WS-1234-5678');
  });
});

describe('validators', () => {
  it('accepts and canonicalises a Ghana Card', () => {
    expect(ghanaCard.parse(' gha123456789 0 ')).toBe('GHA-123456789-0');
  });
  it('rejects a short Ghana Card with a helpful message', () => {
    const r = ghanaCard.safeParse('GHA-12345-0');
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/Ghana Card must look like/);
  });
  it('validates phones and digital addresses', () => {
    expect(phone.parse('+233244123456')).toBe('0244123456');
    expect(phone.safeParse('12345').success).toBe(false);
    expect(digitalAddress.safeParse('nonsense').success).toBe(false);
  });
  it('accepts a Ghana Card or legacy alphanumeric TIN, rejects junk', () => {
    expect(tin.parse('gha123456789 0')).toBe('GHA-123456789-0');
    expect(tin.parse('p0012345678')).toBe('P0012345678');
    expect(tin.safeParse('12').success).toBe(false);
  });
  it('optional(): empty string means not provided, bad value still errors', () => {
    const optPhone = optional(phone);
    expect(optPhone.parse('')).toBeUndefined();
    expect(optPhone.parse(undefined)).toBeUndefined();
    expect(optPhone.parse('0244123456')).toBe('0244123456');
    const bad = optPhone.safeParse('123');
    expect(bad.success).toBe(false);
    expect(bad.error?.issues[0]?.message).toMatch(/10 digits/);
  });
});
