import type { NowSection, ResolvedNowConfig, ResolvedUsesConfig, UsesGroup, UsesItem } from './types';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

function normalizeSafeUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

function normalizeOptionalString(value: unknown): string | undefined {
  if (typeof value === 'string' || typeof value === 'number') {
    const trimmed = String(value).trim();
    return trimmed || undefined;
  }
  return undefined;
}

function normalizeIsoDate(value: unknown): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, '0');
    const d = String(value.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = normalizeOptionalString(value);
  if (!str || !ISO_DATE_RE.test(str)) return undefined;
  const parsed = parseIsoDateUtc(str);
  return parsed ? str : undefined;
}

function parseIsoDateUtc(isoDate: string): number | null {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) return null;
  const [y, m, d] = parts;
  const utc = Date.UTC(y, m - 1, d);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return utc;
}

function toLocalDayUtc(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

export interface UsesItemCostStats {
  daysUsed: number;
  dailyCost: number | null;
}

/**
 * Compute how many days an item has been used and its amortized daily cost.
 * Uses local calendar day boundaries and clamps minimum duration to 1 day once purchased.
 */
export function calculateItemUsageStats(
  item: Pick<UsesItem, 'price' | 'purchasedAt' | 'retiredAt'>,
  referenceDate: Date = new Date(),
): UsesItemCostStats | null {
  if (!item.purchasedAt) return null;
  const startMs = parseIsoDateUtc(item.purchasedAt);
  if (startMs === null) return null;

  const endMs = item.retiredAt
    ? (parseIsoDateUtc(item.retiredAt) ?? toLocalDayUtc(referenceDate))
    : toLocalDayUtc(referenceDate);
  const diffDays = Math.floor((endMs - startMs) / MS_PER_DAY) + 1;
  const daysUsed = Math.max(1, diffDays);
  const dailyCost = typeof item.price === 'number' && item.price >= 0 ? item.price / daysUsed : null;

  return { daysUsed, dailyCost };
}

/**
 * Format monetary amount with thousands separators.
 */
export function formatCurrencyAmount(amount: number, currency = '¥', decimals?: number): string {
  const fractionDigits = decimals ?? (Number.isInteger(amount) ? 0 : 2);
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return `${currency}${formatted}`;
}

export interface UsesCostSummary {
  trackedCount: number;
  totalSpent: number;
  totalDailyCost: number;
  currency: string;
}

/**
 * Aggregate total purchase price and combined daily amortized cost across all priced items.
 */
export function summarizeUsesCost(groups: readonly UsesGroup[], referenceDate: Date = new Date()): UsesCostSummary {
  let trackedCount = 0;
  let totalSpent = 0;
  let totalDailyCost = 0;
  let currency = '¥';

  for (const group of groups) {
    for (const item of group.items) {
      if (typeof item.price !== 'number') continue;
      if (trackedCount === 0 && item.currency) currency = item.currency;
      trackedCount += 1;
      totalSpent += item.price;
      const stats = calculateItemUsageStats(item, referenceDate);
      if (stats?.dailyCost !== null && stats?.dailyCost !== undefined) {
        totalDailyCost += stats.dailyCost;
      }
    }
  }

  return { trackedCount, totalSpent, totalDailyCost, currency };
}

export function normalizeNowConfig(raw: unknown): ResolvedNowConfig {
  if (!raw || typeof raw !== 'object') return { sections: [] };
  const record = raw as Record<string, unknown>;
  const updated = normalizeOptionalString(record.updated);
  const intro = normalizeOptionalString(record.intro);
  const rawSections = Array.isArray(record.sections) ? record.sections : [];

  const sections: NowSection[] = [];
  for (const entry of rawSections) {
    if (!entry || typeof entry !== 'object') continue;
    const section = entry as Record<string, unknown>;
    const title = normalizeOptionalString(section.title);
    if (!title) continue;
    const icon = normalizeOptionalString(section.icon);
    const items = Array.isArray(section.items)
      ? section.items
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter(Boolean)
      : [];
    if (items.length === 0) continue;
    sections.push({ title, ...(icon ? { icon } : {}), items });
  }

  return {
    ...(updated ? { updated } : {}),
    ...(intro ? { intro } : {}),
    sections,
  };
}

export function normalizeUsesConfig(raw: unknown): ResolvedUsesConfig {
  if (!raw || typeof raw !== 'object') return { groups: [] };
  const record = raw as Record<string, unknown>;
  const updated = normalizeOptionalString(record.updated);
  const intro = normalizeOptionalString(record.intro);
  const rawGroups = Array.isArray(record.groups) ? record.groups : [];

  const groups: UsesGroup[] = [];
  for (const entry of rawGroups) {
    if (!entry || typeof entry !== 'object') continue;
    const group = entry as Record<string, unknown>;
    const title = normalizeOptionalString(group.title);
    if (!title) continue;
    const icon = normalizeOptionalString(group.icon);
    const rawItems = Array.isArray(group.items) ? group.items : [];

    const items: UsesItem[] = [];
    for (const rawItem of rawItems) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const obj = rawItem as Record<string, unknown>;
      const name = normalizeOptionalString(obj.name);
      if (!name) continue;
      const detail = normalizeOptionalString(obj.detail);
      const link = normalizeSafeUrl(obj.link);
      const rawPrice = typeof obj.price === 'number' && Number.isFinite(obj.price) && obj.price >= 0 ? obj.price : undefined;
      const currency = normalizeOptionalString(obj.currency) ?? (rawPrice !== undefined ? '¥' : undefined);
      const purchasedAt = normalizeIsoDate(obj.purchasedAt);
      const retiredAt = normalizeIsoDate(obj.retiredAt);
      items.push({
        name,
        ...(detail ? { detail } : {}),
        ...(link ? { link } : {}),
        ...(rawPrice !== undefined ? { price: rawPrice } : {}),
        ...(currency ? { currency } : {}),
        ...(purchasedAt ? { purchasedAt } : {}),
        ...(retiredAt ? { retiredAt } : {}),
      });
    }

    if (items.length === 0) continue;
    groups.push({ title, ...(icon ? { icon } : {}), items });
  }

  return {
    ...(updated ? { updated } : {}),
    ...(intro ? { intro } : {}),
    groups,
  };
}
