import { formatCurrency } from './utils.js';

export type ReminderLanguage = 'en' | 'bn';

export interface ReminderTemplateParams {
  lang: ReminderLanguage;
  tenantName: string;
  propertyName: string;
  buildingName: string;
  unitNumber: string;
  billingPeriodStart: string;
  outstandingPaisa: number;
  dueDate: string;
  organizationName: string;
}

const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_NAMES_BN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];

export function formatBillingMonthLabel(billingPeriodStart: string, lang: ReminderLanguage): string {
  const [yearStr, monthStr] = billingPeriodStart.split('-');
  const monthIdx = Math.max(0, Math.min(11, Number(monthStr) - 1));
  if (lang === 'bn') {
    return `${MONTH_NAMES_BN[monthIdx]} ${yearStr}`;
  }
  return `${MONTH_NAMES_EN[monthIdx]} ${yearStr}`;
}

export function buildReminderMessage(params: ReminderTemplateParams): string {
  const monthLabel = formatBillingMonthLabel(params.billingPeriodStart, params.lang);
  const amountText = formatCurrency(params.outstandingPaisa);
  const location = `${params.propertyName} (${params.buildingName}, Unit ${params.unitNumber})`;

  if (params.lang === 'bn') {
    return [
      `প্রিয় ${params.tenantName},`,
      `${location}-এর ${monthLabel} মাসের ভাড়া বাবদ বকেয়া পরিমাণ ${amountText}।`,
      `পরিশোধের শেষ তারিখ: ${params.dueDate}।`,
      `অনুগ্রহ করে নির্ধারিত সময়ের মধ্যে ভাড়া পরিশোধ করার জন্য অনুরোধ করা হচ্ছে।`,
      `ধন্যবাদ,`,
      `${params.organizationName}`,
    ].join('\n');
  }

  return [
    `Hello ${params.tenantName},`,
    `This is a rent reminder for ${location} for ${monthLabel}.`,
    `Outstanding balance: ${amountText}`,
    `Due date: ${params.dueDate}`,
    `Please arrange payment at your earliest convenience.`,
    `Thank you,`,
    `${params.organizationName}`,
  ].join('\n');
}

export function buildWhatsAppUrl(normalizedPhone: string, message: string): string {
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}
