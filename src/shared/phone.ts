export interface PhoneNormalizationResult {
  valid: boolean;
  normalized: string | null;
  display: string | null;
  error?: string;
}

/**
 * Normalize Bangladesh mobile numbers (`01XXXXXXXXX`, `+8801XXXXXXXXX`, `8801XXXXXXXXX`)
 * to `8801XXXXXXXXX` for WhatsApp Click-to-Chat (`https://wa.me/8801XXXXXXXXX`).
 */
export function normalizeBangladeshPhone(raw: string | null | undefined): PhoneNormalizationResult {
  if (!raw || !raw.trim()) {
    return {
      valid: false,
      normalized: null,
      display: null,
      error: 'Tenant phone number is missing.',
    };
  }

  const cleaned = raw.replace(/[\s\-().]/g, '');

  // +8801[3-9]XXXXXXXX -> 8801[3-9]XXXXXXXX
  if (/^\+8801[3-9]\d{8}$/.test(cleaned)) {
    const normalized = cleaned.slice(1);
    return { valid: true, normalized, display: `+${normalized}` };
  }

  // 8801[3-9]XXXXXXXX -> 8801[3-9]XXXXXXXX
  if (/^8801[3-9]\d{8}$/.test(cleaned)) {
    return { valid: true, normalized: cleaned, display: `+${cleaned}` };
  }

  // 01[3-9]XXXXXXXX -> 8801[3-9]XXXXXXXX
  if (/^01[3-9]\d{8}$/.test(cleaned)) {
    const normalized = `88${cleaned}`;
    return { valid: true, normalized, display: `+${normalized}` };
  }

  return {
    valid: false,
    normalized: null,
    display: raw.trim(),
    error: 'Invalid Bangladesh mobile number. Expected 01XXXXXXXXX or +8801XXXXXXXXX.',
  };
}
