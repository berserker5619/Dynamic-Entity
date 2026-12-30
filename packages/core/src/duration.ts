import type { LocalizedText, NestedFieldConfig } from './form-model.types';

/**
 * `duration` field: an amount and a unit, e.g. 3 days.
 *
 * The units are the field's `options`, written like a dropdown's. A field with no options
 * offers minutes, hours, days and weeks. Nothing here imports `form-logic`, because
 * `formatDisplayValue` imports this.
 */

/** What a `duration` field stores: an amount and the key of the unit it is counted in. */
export interface DurationValue {
  value: number;
  unit: string;
}

/**
 * One unit on offer. `key` is what is stored; `label` is what is shown, or `null` for a
 * built-in unit, whose name then comes from `Intl` in the reader's language.
 */
export interface DurationUnitOption {
  key: string;
  label: LocalizedText | null;
}

/** Units offered when a `duration` field has no options. Their keys are the stored values. */
export const DEFAULT_DURATION_UNITS = ['minutes', 'hours', 'days', 'weeks'] as const;

const OPTION_KEY = '$key';

const INTL_UNIT: Record<string, string> = {
  seconds: 'second',
  minutes: 'minute',
  hours: 'hour',
  days: 'day',
  weeks: 'week',
  months: 'month',
  years: 'year',
};

/** Spellings accepted when importing text, for the built-in keys only. */
const BUILT_IN_ALIASES: Record<string, string[]> = {
  seconds: ['s', 'sec', 'secs', 'second', 'seconds'],
  minutes: ['m', 'min', 'mins', 'minute', 'minutes'],
  hours: ['h', 'hr', 'hrs', 'hour', 'hours'],
  days: ['d', 'day', 'days'],
  weeks: ['w', 'wk', 'wks', 'week', 'weeks'],
  months: ['mo', 'mos', 'month', 'months'],
  years: ['y', 'yr', 'yrs', 'year', 'years'],
};

function languageMap(source: unknown): Record<string, string> {
  if (typeof source === 'string') return source ? { en: source } : {};
  if (typeof source === 'number') return { en: String(source) };
  if (!source || typeof source !== 'object' || Array.isArray(source)) return {};
  const map: Record<string, string> = {};
  for (const [lang, text] of Object.entries(source as Record<string, unknown>)) {
    if (lang !== OPTION_KEY && typeof text === 'string' && text !== '') map[lang] = text;
  }
  return map;
}

function pickText(label: LocalizedText, lang: string): string {
  const map = label as Record<string, string>;
  return map[lang] ?? map['en'] ?? Object.values(map)[0] ?? '';
}

/**
 * The units a `duration` offers, from `field.options`.
 *
 * Each option is read as a dropdown option is: a plain string, `{ value, label }` (the label
 * is what counts), or a language map. An option's identity is its `$key`, or else its text,
 * so give options a `$key` if their wording may change. Blank and repeated options are dropped.
 * With none left, the default units are offered.
 */
export function durationUnitOptions(field: Pick<NestedFieldConfig, 'options'> | null | undefined): DurationUnitOption[] {
  const raw: unknown[] = Array.isArray(field?.options) ? field.options : [];
  const out: DurationUnitOption[] = [];
  for (const option of raw) {
    let label: Record<string, string>;
    let key: string | undefined;
    if (option && typeof option === 'object' && !Array.isArray(option)) {
      const rec = option as Record<string, unknown>;
      label = languageMap('label' in rec && rec['label'] !== undefined ? rec['label'] : 'value' in rec ? rec['value'] : rec);
      key = typeof rec[OPTION_KEY] === 'string' && rec[OPTION_KEY] !== '' ? (rec[OPTION_KEY] as string) : undefined;
    } else {
      label = languageMap(option);
    }
    key ??= Object.values(label)[0];
    if (!key || out.some(u => u.key === key)) continue;
    out.push({ key, label });
  }
  return out.length ? out : DEFAULT_DURATION_UNITS.map(key => ({ key, label: null }));
}

/** The offered unit a stored unit refers to: by key, or else by its text in any language. */
export function resolveDurationUnit(unit: unknown, options: DurationUnitOption[]): DurationUnitOption | undefined {
  if (typeof unit !== 'string' || unit === '') return undefined;
  const exact = options.find(o => o.key === unit);
  if (exact) return exact;
  const wanted = unit.trim().toLowerCase();
  return options.find(o => o.label && Object.values(o.label).some(text => text.toLowerCase() === wanted));
}

/** A stored value read as a duration, or `null` when it is not one (empty, wrong shape, NaN). */
export function normalizeDuration(value: unknown): DurationValue | null {
  if (!value || typeof value !== 'object') return null;
  const { value: amount, unit } = value as { value?: unknown; unit?: unknown };
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) return null;
  if (typeof unit !== 'string' || unit === '') return null;
  return { value: amount, unit };
}

/** The unit's name in the reader's language, agreeing in number with `amount` for built-ins. */
export function durationUnitText(option: DurationUnitOption, lang = 'en', amount = 2): string {
  if (option.label) return pickText(option.label, lang) || option.key;
  try {
    const part = new Intl.NumberFormat(lang, { style: 'unit', unit: INTL_UNIT[option.key], unitDisplay: 'long' })
      .formatToParts(amount)
      .find(p => p.type === 'unit');
    if (part?.value) return part.value;
  } catch {
    /* unsupported locale: fall through */
  }
  return option.key;
}

/** "3 days", "1 hour" — empty for a value that is not a duration. */
export function formatDuration(
  value: unknown,
  field: Pick<NestedFieldConfig, 'options'> | null | undefined,
  lang = 'en',
): string {
  const d = normalizeDuration(value);
  if (!d) return '';
  const option = resolveDurationUnit(d.unit, durationUnitOptions(field));
  return `${d.value} ${option ? durationUnitText(option, lang, d.value) : d.unit}`;
}

/**
 * Reads text such as "3 days", "5h" or "1.5 sprints" against the offered units.
 * A unit matches by key or by its text in any language; the built-in units also accept the
 * usual abbreviations. `null` when it is not an amount followed by an offered unit.
 */
export function parseDurationText(text: string, options: DurationUnitOption[]): DurationValue | null {
  const match = /^\s*(\d+(?:\.\d+)?)\s*(\S.*?)\s*$/.exec(text);
  if (!match) return null;
  const word = match[2].toLowerCase();
  const option =
    options.find(o => o.key.toLowerCase() === word) ??
    options.find(o => o.label && Object.values(o.label).some(t => t.toLowerCase() === word)) ??
    options.find(o => BUILT_IN_ALIASES[o.key]?.includes(word));
  return option ? { value: Number(match[1]), unit: option.key } : null;
}
