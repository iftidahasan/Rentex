import formatInTimeZone from 'date-fns-tz/formatInTimeZone';
import { parseISO } from 'date-fns';
import { PAISA_PER_TAKA, BDT_CURRENCY_SYMBOL, DEFAULT_TIMEZONE, DATE_FORMAT } from './constants.js';

export function formatCurrency(paisa: number, showSymbol = true): string {
  const taka = paisa / PAISA_PER_TAKA;
  const formatted = taka.toLocaleString('en-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return showSymbol ? `${BDT_CURRENCY_SYMBOL}${formatted}` : formatted;
}

export function formatCompactCurrency(paisa: number): string {
  const taka = paisa / PAISA_PER_TAKA;
  const abs = Math.abs(taka);
  const sign = taka < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}${BDT_CURRENCY_SYMBOL}${(abs / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `${sign}${BDT_CURRENCY_SYMBOL}${(abs / 100000).toFixed(2)}L`;
  if (abs >= 1000) return `${sign}${BDT_CURRENCY_SYMBOL}${(abs / 1000).toFixed(1)}K`;
  return `${sign}${BDT_CURRENCY_SYMBOL}${abs.toLocaleString('en-BD', { maximumFractionDigits: 0 })}`;
}

export function parseCurrency(amount: string): number {
  const cleaned = amount.replace(/[^\d.-]/g, '');
  const taka = parseFloat(cleaned);
  if (isNaN(taka)) return 0;
  return Math.round(taka * PAISA_PER_TAKA);
}

export function takaInputToPaisa(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const taka = Number(trimmed);
  if (!Number.isFinite(taka) || taka < 0) return 0;
  return Math.round(taka * PAISA_PER_TAKA);
}

export function formatDate(date: string | Date, pattern = DATE_FORMAT): string {
  if (typeof date === 'string') {
    // Pure YYYY-MM-DD calendar strings should not shift across timezones
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && pattern === DATE_FORMAT) {
      return date;
    }
    const normalized = date.includes(' ') && !date.includes('T') ? date.replace(' ', 'T') : date;
    const d = parseISO(normalized);
    if (isNaN(d.getTime())) return date;
    return formatInTimeZone(d, DEFAULT_TIMEZONE, pattern);
  }
  return formatInTimeZone(date, DEFAULT_TIMEZONE, pattern);
}

export function formatDateTime(date: string | Date): string {
  return formatDate(date, 'yyyy-MM-dd HH:mm');
}

export function getCurrentDateInDhaka(): string {
  return formatInTimeZone(new Date(), DEFAULT_TIMEZONE, DATE_FORMAT);
}

export function getCurrentDateTimeInDhaka(): string {
  return formatInTimeZone(new Date(), DEFAULT_TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
}

export function getDhakaDaysAgo(days: number): string {
  const target = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return formatInTimeZone(target, DEFAULT_TIMEZONE, DATE_FORMAT);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function daysInMonth(year: number, month1To12: number): number {
  return new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
}

function parseCalendarDate(date: string | Date): { year: number; month: number; day: number } {
  const str = typeof date === 'string' ? date.slice(0, 10) : formatInTimeZone(date, DEFAULT_TIMEZONE, DATE_FORMAT);
  const [y, m, d] = str.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function addMonths(date: string | Date, months: number): string {
  const { year, month, day } = parseCalendarDate(date);
  const zeroBasedMonth = (month - 1) + months;
  const targetYear = year + Math.floor(zeroBasedMonth / 12);
  const targetMonth = ((zeroBasedMonth % 12) + 12) % 12 + 1;
  const clampedDay = Math.min(day, daysInMonth(targetYear, targetMonth));
  return `${targetYear}-${pad2(targetMonth)}-${pad2(clampedDay)}`;
}

export function getMonthStart(date: string | Date): string {
  const { year, month } = parseCalendarDate(date);
  return `${year}-${pad2(month)}-01`;
}

export function getMonthEnd(date: string | Date): string {
  const { year, month } = parseCalendarDate(date);
  return `${year}-${pad2(month)}-${pad2(daysInMonth(year, month))}`;
}

export function getDhakaMonthRange(year?: number, month?: number): { start: string; end: string } {
  const today = parseCalendarDate(getCurrentDateInDhaka());
  const y = year ?? today.year;
  const m = month ?? today.month;
  return {
    start: `${y}-${pad2(m)}-01`,
    end: `${y}-${pad2(m)}-${pad2(daysInMonth(y, m))}`,
  };
}

export function getBillingPeriod(startDate: string, dueDay: number): { start: string; end: string; due: string } {
  const { year, month } = parseCalendarDate(startDate);
  const lastDay = daysInMonth(year, month);
  const clampedDueDay = Math.max(1, Math.min(dueDay, lastDay));
  return {
    start: `${year}-${pad2(month)}-01`,
    end: `${year}-${pad2(month)}-${pad2(lastDay)}`,
    due: `${year}-${pad2(month)}-${pad2(clampedDueDay)}`,
  };
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function clsx(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}
