/**
 * form-logic.ts — framework-agnostic pure form logic (no Angular, no moment).
 * Used by the renderer/builder (and portable to any consumer): label resolution, display
 * formatting, nested tab/record value access, mask resolution, and conditional visibility.
 */

import type {
  AutoPatchConfig,
  DropdownOption,
  EntityFormConfig,
  LocalizedText,
  NestedFieldConfig,
  NestedTabConfig,
  PatchOnTrueMapping,
  RawDropdownOption,
  RichFieldType,
} from './form-model.types';
import { formatDuration } from './duration';
import { normalizeTags } from './field-values';

const EMPTY = '—';

/**
 * Resolve a localized text to a display string: `lang` → `en` → first language → ''.
 *
 * The last fallback skips `$key`. An option carries its key in the same object as its
 * translations, so for a keyed option authored in a language the caller does not have,
 * `Object.values(...).find(Boolean)` returned the key — and the slug was rendered to a user
 * as the option's label.
 *
 * It is `Object.entries` with the key filtered out rather than `languageEntries`, which is
 * stricter: this fallback deliberately answers for shapes that are not language maps at all
 * (`UiTextService` leans on it for an array-valued override), and narrowing it here would
 * make an override resolve by a different rule from the field label beside it.
 */
export function resolveLabel(text: LocalizedText | undefined | null, lang = 'en'): string {
  if (!text) return '';
  if (typeof text === 'string') return text;
  const fallback = Object.entries(text).find(([key, value]) => key !== OPTION_KEY && !!value)?.[1];
  return text[lang] ?? text['en'] ?? fallback ?? '';
}

/**
 * Upcast any legacy option shape to the canonical `LocalizedText`.
 *
 * `{ value, label }` keeps the **label** — the label is what the user picked and what the
 * displayed-text-is-the-value contract stores. The old scalar `value` is dropped, so a
 * record saved under it will no longer match by identity; `valuesMatch` covers that by
 * comparing resolved labels.
 */
export function normalizeOption(option: RawDropdownOption | null | undefined): DropdownOption {
  if (option === null || option === undefined) return { en: '' };
  if (typeof option === 'string' || typeof option === 'number' || typeof option === 'boolean') {
    return { en: String(option) };
  }
  if (typeof option === 'object') {
    const o = option as Record<string, unknown>;
    // An authored `$key` survives normalisation, and one is never invented here.
    //
    // Minting at runtime would be worse than having no key at all: two deployments
    // normalising the same config would each slug the label they happen to hold, and two
    // slugs for one option is not an identity. Keys come from the builder (on create) or
    // from a lookup list's `code`/`_id` — both places where a human or a database has
    // already decided what the value *is*.
    const key = optionKeyOf(o);
    const withKey = (text: DropdownOption): DropdownOption =>
      key === undefined ? text : { [OPTION_KEY]: key, ...text };

    if ('label' in o && o['label'] !== undefined) return withKey(normalizeLocalizedText(o['label']));
    if ('value' in o && o['value'] !== undefined) return withKey(normalizeLocalizedText(o['value']));
    return withKey(normalizeLocalizedText(o));
  }
  return { en: String(option) };
}

/**
 * Enforce the option-shape invariant on a whole config, at the point it enters the library.
 *
 * `DropdownOption` is `LocalizedText`, but a config arrives as plain JSON from storage or an
 * API and TypeScript cannot police that. Without this the type is a compile-time claim the
 * runtime never checks, and a legacy config would quietly produce scalar control values
 * alongside object ones in the same form.
 *
 * Returns a new config when anything changed, and the original object when nothing did, so
 * callers can use identity to skip redundant work.
 */
export function normalizeConfigOptions(config: EntityFormConfig): EntityFormConfig {
  // The signature says EntityFormConfig, but this is a library boundary: the renderer calls
  // it with whatever a host bound to `[config]`, and a null there is a bad input rather than
  // a reason to throw inside change detection.
  if (!config || typeof config !== 'object') return config;

  let changed = false;

  /** Two canonical options are the same when they carry the same languages and text. */
  const sameOption = (a: DropdownOption, b: unknown): boolean => {
    if (a === b) return true;
    if (!b || typeof b !== 'object' || Array.isArray(b)) return false;
    const other = b as Record<string, unknown>;
    const aKeys = Object.keys(a);
    if (aKeys.length !== Object.keys(other).length) return false;
    return aKeys.every(k => a[k] === other[k]);
  };

  const normalizeFieldOptions = (field: NestedFieldConfig): NestedFieldConfig => {
    // A malformed entry inside `fields` is passed through untouched rather than crashing the
    // walk: `validateConfig` is what reports it, and normalising is not the place to decide
    // a config is unusable.
    if (!field || typeof field !== 'object') return field;

    const children = asTyped(field.children)?.map(normalizeFieldOptions);
    const childrenChanged = !!children?.some((c, i) => c !== asArrayLoose(field.children)[i]);

    let options = field.options;
    let listName = field.listName;

    if (Array.isArray(options)) {
      const next = options
        .filter(opt => opt !== null && opt !== undefined)
        .map(opt => normalizeOption(opt as RawDropdownOption));
      // Compared by value, not reference: `normalizeLocalizedText` always allocates, so an
      // already-canonical option comes back as an equal-but-distinct object.
      if (next.length !== options.length || next.some((o, i) => !sameOption(o, options![i]))) {
        options = next;
        changed = true;
      }
    }

    if (options && options.length > 0 && typeof listName === 'string') {
      listName = undefined;
      changed = true;
    }

    if (options === field.options && listName === field.listName && !childrenChanged) return field;
    changed = true;
    const res: NestedFieldConfig = {
      ...field,
      ...(children ? { children } : {}),
      ...(options ? { options } : {}),
    };
    if (listName === undefined && typeof field.listName === 'string') {
      delete res.listName;
    }
    return res;
  };

  const normalizeTabOptions = (tab: NestedTabConfig): NestedTabConfig => {
    if (!tab || typeof tab !== 'object') return tab;

    const fields = asTyped(tab.fields)?.map(normalizeFieldOptions);
    const children = asTyped(tab.children)?.map(normalizeTabOptions);
    const fieldsChanged = !!fields?.some((f, i) => f !== asArrayLoose(tab.fields)[i]);
    const childrenChanged = !!children?.some((c, i) => c !== asArrayLoose(tab.children)[i]);

    if (!fieldsChanged && !childrenChanged) return tab;
    return { ...tab, ...(fields ? { fields } : {}), ...(children ? { children } : {}) };
  };

  const tabs = asTyped(config.tabs)?.map(normalizeTabOptions);
  if (!changed) return config;
  return { ...config, tabs: tabs ?? [] };
}

/**
 * The reserved key carrying an option's stable identity, inside the option object itself.
 *
 * `$` cannot begin a BCP-47 subtag, so this cannot collide with a language. Every read of a
 * localized text's languages goes through `languageEntries` so the key is never mistaken for
 * one — see that function.
 */
export const OPTION_KEY = '$key';

/**
 * An option value's stable identity, or `undefined` when it carries none.
 *
 * Keys are authored, never invented: a value that has one was written by the builder or
 * projected from a lookup list's `code`/`_id`. `undefined` is the answer for every record
 * saved before keys existed, and it is what makes the matching rule in `valuesEqual` and
 * `valuesMatch` degrade to exactly the pre-2.0 text comparison.
 */
export function optionKeyOf(value: unknown): string | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const key = (value as Record<string, unknown>)[OPTION_KEY];
  return typeof key === 'string' && key !== '' ? key : undefined;
}

/**
 * The language entries of a localized text, with the reserved `$key` removed.
 *
 * `DropdownOption` is a language map with one non-language key in it, and TypeScript cannot
 * tell the two apart — both are `string`. So every read that treats the object as "a set of
 * translations" has to drop `$key` first, or the key leaks out as a label: `resolveLabel`
 * falls back to the first truthy value, and for a keyed option authored in a language the
 * caller does not have, that value would be the key.
 *
 * One accessor rather than the same filter written at eight call sites, because the failure
 * mode of missing one is a slug rendered to a user.
 */
export function languageEntries(text: unknown): [string, string][] {
  if (!text || typeof text !== 'object' || Array.isArray(text)) return [];
  return Object.entries(text as Record<string, unknown>).filter(
    (entry): entry is [string, string] => entry[0] !== OPTION_KEY && typeof entry[1] === 'string',
  );
}

/**
 * Equality for rule operators — "does this rule fire", as against `valuesMatch`'s "did the
 * user pick this option".
 *
 * The two questions have different right answers and this library answered both with the
 * lenient one. `valuesMatch` ends in `String(a) === String(b)`, so a rule reading `EQUAL 0`
 * fired on the string `'0'` and `EQUAL false` fired on the string `'false'`; and it compares
 * objects through `resolveLabel`, which falls back to the first available language, so two
 * options with no language in common matched whenever they happened to be spelled the same.
 *
 * What this tightens, and nothing more:
 *
 *   - **Scalars never coerce.** `0 ≠ '0'`, `false ≠ 'false'`, `1 ≠ true`.
 *   - **Objects never match across languages.** `{ en: 'A' }` and `{ de: 'A' }` are two
 *     different options that happen to be spelled alike; they agree on no language, so they
 *     are not equal. They *are* equal under `valuesMatch`, and that is correct there.
 *   - **A `$key` on both sides settles it alone.** That is what a key is for: a renamed
 *     option keeps firing the rules that named it.
 *   - **`VALUE_CHANGED` becomes answerable.** The engine compared with `!==`, so every
 *     object-valued field — which is every choice field, the displayed text being the stored
 *     value — read as changed on every evaluation.
 *
 * What it deliberately keeps:
 *
 *   - **An option object equals the text that names it, in any of its languages.** The
 *     builder's condition editor is a free-text box, so *every* rule authored against a
 *     dropdown compares a string to a language-keyed object. Refusing that comparison would
 *     not be strictness; it would switch off every choice-field rule ever written and leave
 *     the builder unable to author a working one. A non-string scalar names no option.
 *   - **Two keyless option objects match on a shared language.** A record saved before a
 *     translation was added carries fewer languages than the option does, and it is still
 *     the same option.
 *
 * Deliberately not built on `canonicalizeValue`, which projects to a string and so re-admits
 * the coercion above: `{ n: 1 }` and `{ n: '1' }` canonicalize identically.
 */
export function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  // Both sides absent is equal; one side absent never is. `==` is the deliberate idiom.
  if (a == null || b == null) return a == null && b == null;

  const aKey = optionKeyOf(a);
  const bKey = optionKeyOf(b);
  if (aKey !== undefined && bKey !== undefined) return aKey === bKey;

  const aIsObject = typeof a === 'object';
  const bIsObject = typeof b === 'object';

  // Two scalars, and `a === b` already failed: only a coercion could rescue this, and a rule
  // must not be rescued by one.
  if (!aIsObject && !bIsObject) return false;

  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, i) => valuesEqual(item, b[i]));
  }

  // Without this two Dates would both project to `{}` and compare equal.
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }

  if (aIsObject !== bIsObject) {
    const [obj, scalar] = aIsObject ? [a, b] : [b, a];
    if (typeof scalar !== 'string' || scalar === '') return false;
    return languageEntries(obj).some(([, text]) => text === scalar);
  }

  if (matchesInAnyLanguage(a, b)) return true;

  // Otherwise structural: the same keys, and every value equal under this same comparator.
  // Key *order* is irrelevant; key *presence* is not.
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  if (keys.length !== Object.keys(right).length) return false;
  return keys.every(
    key => Object.prototype.hasOwnProperty.call(right, key) && valuesEqual(left[key], right[key]),
  );
}

/**
 * Lenient match: "did the user pick this option".
 *
 * Kept lenient on purpose, and kept where leniency is the feature — display formatting, the
 * choice components' `compareFn`, import cell coercion, the lookup-list integrity report and
 * entity-reference selection. All of those are asking whether a stored value and an option
 * are *the same option*, across a rename, a missing language, or a record saved as a bare
 * string years ago. A rule asks a different question; it uses `valuesEqual`.
 */
export function valuesMatch(val1: unknown, val2: unknown, lang = 'en'): boolean {
  if (val1 === val2) return true;
  // At this point at least one side is null or undefined, and `==` is deliberate: a record
  // holding `null` and one holding `undefined` are both "no value" and must compare equal.
  // eslint-disable-next-line eqeqeq
  if (val1 == null || val2 == null) return val1 == val2;
  // When both sides carry a stable key, the key *is* the identity and the text is display
  // only — which is what makes renaming an option safe. When either side lacks one, every
  // rule below this line is exactly what 1.x did, so a keyless config and a record saved
  // before keys existed behave identically.
  const key1 = optionKeyOf(val1);
  const key2 = optionKeyOf(val2);
  if (key1 !== undefined && key2 !== undefined) return key1 === key2;
  if (typeof val1 === 'object' || typeof val2 === 'object') {
    const l1 = resolveOptionLabel(val1, lang);
    const l2 = resolveOptionLabel(val2, lang);
    if (l1 && l2 && l1 === l2) return true;
    if (matchesInAnyLanguage(val1, val2)) return true;
    return canonicalizeValue(val1) === canonicalizeValue(val2);
  }
  return String(val1) === String(val2);
}

/**
 * Match on **any** language, not only the active one.
 *
 * The stored value carries every language (§2), so renaming one language of an option must not
 * orphan a record whose other languages still match: a record holding
 * `{ en: 'Active', de: 'Aktiv' }` still matches an option renamed to
 * `{ en: 'Active', de: 'Aktiviert' }` while `lang` is `de`. Without this, a rename in a
 * language nobody is looking at silently breaks display and comparison in the one they are.
 *
 * Two objects match when they agree on a shared key; an object and a scalar match when any of
 * the object's texts equals the scalar (the legacy single-language record). Keys are compared
 * like-for-like rather than as a flat value set — this helper alone will not equate
 * `{ en: 'A' }` with `{ de: 'A' }`. Note that `valuesMatch` as a whole is already looser than
 * that: `resolveLabel` falls back to the first available language, so two objects with no
 * language in common but the same spelling match on the label comparison above, and did
 * before this existed. This adds a rule; it does not tighten the ones around it.
 *
 * The accepted cost: two options that share one language's text but differ in another now
 * compare equal. That is the correct reading for a renamed value, which is the case this
 * exists to serve.
 */
function matchesInAnyLanguage(val1: unknown, val2: unknown): boolean {
  const isPlainObject = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

  if (isPlainObject(val1) && isPlainObject(val2)) {
    // `languageEntries` rather than `Object.keys`, so a shared `$key` is not mistaken for a
    // shared language — two options with different keys must not match on them.
    return languageEntries(val1).some(([key, text]) => text !== '' && val2[key] === text);
  }

  const [obj, scalar] = isPlainObject(val1) ? [val1, val2] : isPlainObject(val2) ? [val2, val1] : [];
  if (!obj || scalar === undefined || typeof scalar === 'object') return false;
  const text = String(scalar);
  return text !== '' && languageEntries(obj).some(([, v]) => v === text);
}

/**
 * Order-independent projection of a value for equality.
 *
 * `JSON.stringify` was used here and is key-order sensitive: `{en:'A',de:'B'}` and
 * `{de:'B',en:'A'}` are the same option written by two different serialisers, and must not
 * compare unequal just because the keys arrived in a different order.
 */
export function canonicalizeValue(value: unknown): string {
  if (value == null) return '';
  if (typeof value !== 'object') return String(value);
  if (Array.isArray(value)) return value.map(canonicalizeValue).join('|');

  const obj = value as Record<string, unknown>;
  return Object.keys(obj)
    .filter(key => key !== OPTION_KEY)
    .sort()
    .map(key => `${key}:${canonicalizeValue(obj[key])}`)
    .join('|');
}

/** Resolve option value for dropdown/radio/multiSelect options as a display string. */
export function resolveOptionValue(option: unknown, lang = 'en'): string | number | boolean {
  if (option == null) return '';
  if (typeof option === 'object') {
    return resolveLabel(option as LocalizedText, lang);
  }
  return option as string | number | boolean;
}

/** Resolve option display label for dropdown/radio/multiSelect options. Handles {value, label}, LocalizedText, or primitives. */
export function resolveOptionLabel(option: unknown, lang = 'en'): string {
  if (option == null) return '';
  if (typeof option === 'string' || typeof option === 'number' || typeof option === 'boolean') {
    return String(option);
  }
  if (typeof option === 'object') {
    const opt = option as Record<string, unknown>;
    if ('label' in opt && opt['label'] !== undefined) {
      return resolveLabel(opt['label'] as LocalizedText, lang);
    }
    return resolveLabel(opt as LocalizedText, lang);
  }
  return String(option);
}

/** Format a raw stored value for read-only display, per field type. */
/**
 * How a date, datetime or time is turned into display text.
 *
 * The defaults use the browser's locale, which is what this has always done — passing the
 * form's `language` instead would silently change the format for every existing consumer
 * whose browser is not set to it, and nobody asked for that. `language` selects *content*
 * (which `LocalizedText` key), which is a different question from how to format a date.
 *
 * A host that wants the two tied together, or a fixed format, replaces these:
 *
 * ```ts
 * setDateFormatters({ date: (d, lang) => d.toLocaleDateString(lang ?? []) });
 * ```
 */
export interface DateFormatters {
  date(value: Date, lang?: string): string;
  datetime(value: Date, lang?: string): string;
  time(value: Date, lang?: string): string;
}

const DEFAULT_DATE_FORMATTERS: DateFormatters = {
  date: d => d.toLocaleDateString(),
  datetime: d => d.toLocaleString(),
  time: d => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
};

let formatters: DateFormatters = DEFAULT_DATE_FORMATTERS;

/**
 * Override how dates are displayed, for the whole application.
 *
 * Module-level rather than an injection token because `formatDisplayValue` is a pure
 * function in a framework-agnostic package — the renderer, the builder and a Node CLI all
 * call it, and only one of those has an injector. Pass a partial object to change one kind;
 * call with no argument to restore the defaults.
 */
export function setDateFormatters(next?: Partial<DateFormatters>): void {
  formatters = next ? { ...DEFAULT_DATE_FORMATTERS, ...next } : DEFAULT_DATE_FORMATTERS;
}

export function formatDisplayValue(
  type: RichFieldType | string,
  options: DropdownOption[] | undefined,
  raw: unknown,
  lang = 'en',
): string {
  if (raw === null || raw === undefined || raw === '') return EMPTY;

  switch (type) {
    case 'boolean':
    case 'checkbox':
      return raw === true || raw === 'true' ? 'Yes' : 'No';

    case 'password':
      return raw ? '••••••••' : EMPTY;

    case 'date':
    case 'monthYear': {
      const d = new Date(raw as string);
      return Number.isNaN(d.getTime()) ? EMPTY : formatters.date(d, lang);
    }
    case 'datetime': {
      const d = new Date(raw as string);
      return Number.isNaN(d.getTime()) ? EMPTY : formatters.datetime(d, lang);
    }

    // A bare time has no date and no zone, so it is stored as `HH:mm` and never goes
    // through `new Date(raw)` — which cannot parse it at all. The arbitrary date below
    // exists only to reach the locale time formatter.
    case 'time': {
      const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(String(raw));
      if (!match) return EMPTY;
      const hours = Number(match[1]);
      const minutes = Number(match[2]);
      if (hours > 23 || minutes > 59) return EMPTY;
      return formatters.time(new Date(2000, 0, 1, hours, minutes), lang);
    }

    case 'dropdown':
    case 'radio': {
      const opt = (options ?? []).find(o => valuesMatch(o, raw, lang));
      if (opt) return resolveOptionLabel(opt, lang);
      if (typeof raw === 'object') return resolveLabel(raw as LocalizedText, lang);
      return String(raw);
    }

    case 'multiSelect': {
      if (!Array.isArray(raw)) return typeof raw === 'object' ? resolveLabel(raw as LocalizedText, lang) : String(raw);
      return raw
        .map(item => {
          const opt = (options ?? []).find(o => valuesMatch(o, item, lang));
          if (opt) return resolveOptionLabel(opt, lang);
          if (typeof item === 'object') return resolveLabel(item as LocalizedText, lang);
          return String(item);
        })
        .filter(Boolean)
        .join(', ');
    }

    // Plain strings, so nothing to look up. Without this an array fell into the default
    // branch and was read as a language map, which shows the first tag and drops the rest.
    case 'tags': {
      const tags = normalizeTags(raw);
      return tags.length ? tags.join(', ') : EMPTY;
    }

    case 'duration':
      return formatDuration(raw, { options }, lang) || EMPTY;

    default:
      return typeof raw === 'object' ? resolveLabel(raw as LocalizedText, lang) : String(raw);
  }
}

// ─── Nested record access & Dot-Notation ──────────────────────────────────────

/**
 * Keys that must never be walked or written through when building a path.
 *
 * Paths here come from config (`refererField`, tab ids), and config is authored in a
 * low-code builder or loaded from an API — it is data, not code the library controls. A
 * path of `__proto__.isAdmin` would otherwise write onto `Object.prototype` and affect
 * every object in the running application.
 */
export const UNSAFE_PATH_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

/**
 * True when a dot-path contains a segment that could reach an object's prototype.
 *
 * Takes `unknown` rather than `string` because every caller hands it config data — a
 * mapping target, a `refererField`, a tab id — and config is JSON, so the value may be a
 * number, an array or absent. Anything that is not a string names no path at all.
 */
export function isUnsafePath(path: unknown): boolean {
  if (typeof path !== 'string') return false;
  return path.split('.').some(part => UNSAFE_PATH_KEYS.has(part));
}

/** Extract a nested property value by dot-notation path (e.g. "employment.jobTitle"). */
export function getValueByPath(obj: any, path: string): unknown {
  if (!obj || !path) return undefined;
  const parts = path.split('.');
  // Reading through `__proto__` would surface prototype internals as a field value.
  if (parts.some(part => UNSAFE_PATH_KEYS.has(part))) return undefined;

  let curr = obj;
  for (const part of parts) {
    if (curr == null) return undefined;
    curr = curr[part];
  }
  return curr;
}

/** Set a nested property value by dot-notation path (e.g. "employment.jobTitle"). */
export function setValueByPath(obj: any, path: string, value: unknown): void {
  if (!obj || !path) return;
  const parts = path.split('.');
  if (parts.some(part => UNSAFE_PATH_KEYS.has(part))) return;

  let curr = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (curr[part] == null || typeof curr[part] !== 'object') {
      curr[part] = {};
    }
    curr = curr[part];
  }
  curr[parts[parts.length - 1]] = value;
}

/** Find a tab anywhere in the (possibly nested) tab tree by id. */
export function findTab(tabs: NestedTabConfig[] | undefined, tabId: string): NestedTabConfig | null {
  for (const tab of tabs ?? []) {
    if (tab.id === tabId) return tab;
    const child = findTab(tab.children, tabId);
    if (child) return child;
  }
  return null;
}

/** Returns the array of path keys for a given tab in the tab hierarchy, respecting `flatData`. */
export function getTabPath(tabs: NestedTabConfig[] | undefined, targetId: string, currentPath: string[] = []): string[] | null {
  for (const tab of tabs ?? []) {
    const nextPath = tab.flatData ? currentPath : [...currentPath, tab.id];
    if (tab.id === targetId) return nextPath;
    const childPath = getTabPath(tab.children, targetId, nextPath);
    if (childPath) return childPath;
  }
  return null;
}

/** The sub-object holding a tab's fields in a record — the record root when `flatData`. */
export function getTabData(tabId: string, record: any, config?: EntityFormConfig): any {
  if (!record) return null;
  const tabs = config?.tabs;
  if (!tabs) {
    return record[tabId] ?? record;
  }
  const path = getTabPath(tabs, tabId);
  if (!path) {
    const tab = findTab(tabs, tabId);
    return tab?.flatData ? record : record?.[tabId];
  }
  if (path.length === 0) return record;
  let curr = record;
  for (const p of path) {
    if (curr == null) return null;
    curr = curr[p];
  }
  return curr;
}

/** Merge a tab's form value back into a record, honoring `flatData`. Returns the record. */
export function setTabData(
  record: any,
  tab: NestedTabConfig | string,
  formValue: Record<string, unknown>,
  config?: EntityFormConfig,
): any {
  const target = record ?? {};
  const tabId = typeof tab === 'string' ? tab : tab.id;
  const tabs = config?.tabs ?? (typeof tab === 'object' ? [tab] : undefined);
  const path = tabs ? getTabPath(tabs, tabId) : (typeof tab === 'object' && tab.flatData ? [] : [tabId]);

  if (!path || path.length === 0) {
    Object.assign(target, formValue);
    return target;
  }
  // Tab ids are config data too, and this walk creates intermediate objects the same way.
  if (path.some(p => UNSAFE_PATH_KEYS.has(p))) return target;

  let curr = target;
  for (let i = 0; i < path.length - 1; i++) {
    const p = path[i];
    if (curr[p] == null || typeof curr[p] !== 'object') {
      curr[p] = {};
    }
    curr = curr[p];
  }
  const last = path[path.length - 1];
  curr[last] = { ...(curr[last] ?? {}), ...formValue };
  return target;
}

/**
 * Write a tab's own fields into a record the way a saved record holds them.
 *
 * Each value goes to its position (`setTabData`, honouring `flatData`) and, when its field
 * carries a `refererField`, to that path as well — so a tab-level `array` or `group` moved by an
 * override is in both places, and so is a leaf. A stamped ref is the field's own position, so
 * writing it again changes nothing. Only the tab's direct `fields` are placed, because those are
 * the only ones whose override the form honours; sub-tabs are their own call.
 *
 * `values` is keyed by field id. A field with no key is left alone at both addresses.
 *
 * The form saves through this (`extractRecord`), and so does import (`applyMapping`), so an
 * imported record and a saved one carry the same keys.
 */
export function placeTabFields(
  record: any,
  tab: NestedTabConfig,
  values: Record<string, unknown>,
  config?: EntityFormConfig,
): any {
  const target = setTabData(record, tab.id, values, config);
  for (const field of tab.fields ?? []) {
    if (field.refererField && Object.prototype.hasOwnProperty.call(values, field.id)) {
      setValueByPath(target, field.refererField, values[field.id]);
    }
  }
  return target;
}

/** Ensure every `array` field in the config is stored as an array (coerce null/undefined → []). */
export function normalizeArrayStructures(record: any, config: EntityFormConfig): any {
  if (!record) return record;
  const walkFields = (fields: NestedFieldConfig[] | undefined, container: any) => {
    for (const f of fields ?? []) {
      if (!container) continue;
      if (f.type === 'array') {
        if (!Array.isArray(container[f.id])) container[f.id] = container[f.id] == null ? [] : [container[f.id]];
      } else if (f.type === 'group' && container[f.id]) {
        walkFields(f.children, container[f.id]);
      }
    }
  };
  const walkTabs = (tabs: NestedTabConfig[] | undefined) => {
    for (const tab of tabs ?? []) {
      const container = getTabData(tab.id, record, config);
      walkFields(tab.fields, container);
      if (tab.children) walkTabs(tab.children);
    }
  };
  walkTabs(config.tabs);
  return record;
}

// ─── Masking (3-level: form → tab → field) ────────────────────────────────────

export function resolveEffectiveMask(formMask?: boolean, tabMask?: boolean, fieldMask?: boolean): boolean {
  return !!(formMask || tabMask || fieldMask);
}

/** Whether a field should be masked for a user (any of the user's roles is a masked role). */
export function shouldMaskField(
  field: NestedFieldConfig,
  tab: NestedTabConfig | undefined,
  config: EntityFormConfig,
  userRoles: string[],
  maskedRoles: string[],
): boolean {
  if (!maskedRoles.some(r => userRoles.includes(r))) return false;
  return resolveEffectiveMask(config.maskData, tab?.maskData, field.maskData);
}

// ─── Conditional visibility (showWhen / dependsOn) ────────────────────────────

/** Evaluate a field's static `showWhen` visibility against the current record values. */
export function evaluateFieldVisibility(field: NestedFieldConfig, values: Record<string, unknown>): boolean {
  if (field.visibility === false) return false;
  if (field.showWhen) {
    for (const [key, expected] of Object.entries(field.showWhen)) {
      if (!valuesMatch(values[key], expected)) return false;
    }
  }
  return true;
}

// ─── Label / ID utilities ────────────────────────────────────────────────────

/**
 * Converts a human label into a camelCase slug field ID.
 * Example: "Employee Count" → "employeeCount", "first_name" → "firstName"
 */
export function labelToId(label: string): string {
  if (!label) return '';
  const cleaned = label
    .trim()
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .replace(/[_-]+/g, ' ');
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  return words
    .map((w, i) => (i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join('');
}

/** Collision-safe ID generator. Prefix defaults to 'field'. */
let _idCounter = 0;
export function uniqueId(prefix = 'field'): string {
  return `${prefix}_${Date.now()}_${++_idCounter}`;
}

/**
 * Maps a BCP-47 locale string to the 2-char language code used in LocalizedText.
 * Falls back to 'en' for any unrecognised locale.
 * Example: 'de-DE' → 'de', 'fr-FR' → 'fr', 'en-US' → 'en'
 */
export function getLocaleLang(locale: string): string {
  if (!locale) return 'en';
  const prefix = locale.split('-')[0].toLowerCase();
  const supported = ['en', 'de', 'fr', 'es', 'it', 'pt', 'nl', 'pl', 'ru', 'zh', 'ja', 'ar'];
  return supported.includes(prefix) ? prefix : 'en';
}

/**
 * Coerces a value into a valid LocalizedText map ({ en: string }).
 *
 * The result is translations and nothing else: `$key` is dropped here, because a
 * `LocalizedText` has no identity of its own — only a `DropdownOption` does. `normalizeOption`
 * reads the key before calling this and puts it back, which keeps the one place that knows
 * about option identity to one place.
 */
export function normalizeLocalizedText(value: unknown): LocalizedText {
  if (!value) return { en: '' };
  if (typeof value === 'string') return { en: value };
  if (typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    const out: LocalizedText = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k === OPTION_KEY) continue;
      if (typeof v === 'string') out[k] = v;
      else if (v != null) out[k] = String(v);
    }
    if (Object.keys(out).length > 0) return out;
  }
  return { en: String(value) };
}

// ─── Config normalization (from raw API / storage) ────────────────────────────

/**
 * Normalises a raw field from storage into a well-typed NestedFieldConfig.
 * Handles legacy string options, label/value pairs, object-keyed children.
 */
export function normalizeField(field: unknown): NestedFieldConfig {
  if (!field || typeof field !== 'object') return field as NestedFieldConfig;
  const f = field as Record<string, unknown>;
  const computedId = String(f['id'] ?? f['_id'] ?? '');
  const { _id, ...rest } = f;
  void _id; // suppress unused-var warning

  // Normalize children — handle object-keyed map: { fieldId: { ... } } → array
  let children = (f['children'] ?? []) as unknown[];
  if (children && !Array.isArray(children)) {
    children = Object.entries(children as Record<string, unknown>).map(([id, c]) => ({
      ...(c as object),
      id,
    }));
  }

  // Normalise options to the one canonical shape: a language-keyed object whose displayed
  // text is the stored value. Legacy shapes ({value,label}, bare string/number) are upcast
  // here, at the parse boundary, so nothing downstream has to branch on shape.
  // Nullish entries are dropped rather than upcast: a blank option is a phantom choice in
  // the dropdown, which is worse than the missing entry it came from.
  const rawOptions = f['options'];
  const normalizedOptions = Array.isArray(rawOptions)
    ? rawOptions.filter((opt: unknown) => opt !== null && opt !== undefined).map(opt => normalizeOption(opt as RawDropdownOption))
    : undefined;

  const normalized: NestedFieldConfig = {
    ...rest,
    id: computedId,
    label: normalizeLocalizedText(f['label']),
    children: (children as unknown[]).map(c => normalizeField(c)),
  } as NestedFieldConfig;

  // Only attach options when they were present in the raw data
  if (normalizedOptions !== undefined) normalized.options = normalizedOptions;

  // Option/list exclusivity: inline options win over listName. Drop listName when inline options exist.
  if (normalized.options && normalized.options.length > 0 && typeof normalized.listName === 'string') {
    delete normalized.listName;
  }

  return normalized;
}

/** Comparison helper for the structural-sharing checks; never indexes a non-array. */
function asArrayLoose(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/**
 * Keep `undefined` as `undefined` — the structural-sharing checks below distinguish "absent"
 * from "empty" — but turn any other non-array into an empty one. `?.map` only ever guarded
 * the first of those, so a `fields: ''` from a hand-edited config threw.
 */
function asTyped<T>(value: T[] | undefined): T[] | undefined {
  if (value === undefined) return undefined;
  return Array.isArray(value) ? value : [];
}

/**
 * Coerce a `tabs` / `fields` / `children` slot into an array.
 *
 * Older configs stored these as objects keyed by id, so an object is converted and its key
 * lifted into `id`. Anything else — a string, a number, `null` — is not a collection and
 * becomes an empty one, because the alternative is `.map` throwing on data the caller has
 * no control over.
 */
function toEntryArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).map(([id, v]) =>
      v && typeof v === 'object' ? { ...(v as object), id } : { id },
    );
  }
  return [];
}

/**
 * Normalises a raw tab from storage, supporting object-keyed fields and children.
 */
export function normalizeTab(tab: unknown): NestedTabConfig {
  if (!tab || typeof tab !== 'object') return tab as NestedTabConfig;
  const t = tab as Record<string, unknown>;
  const computedId = String(t['id'] ?? t['_id'] ?? '');
  const { _id, ...rest } = t;
  void _id;

  // `x && !Array.isArray(x)` let every *falsy* non-array through untouched — a `''` or a
  // `0` in `fields` reached `.map` and threw. Anything that is not an array is either an
  // object to convert or nothing usable at all.
  const fields = toEntryArray(t['fields']);
  const children = toEntryArray(t['children']);

  return {
    ...rest,
    id: computedId,
    label: normalizeLocalizedText(t['label']),
    isPrimaryTab: Boolean(t['isPrimaryTab']),
    fields: fields.map(f => normalizeField(f)),
    children: children.map(c => normalizeTab(c)),
  } as NestedTabConfig;
}

/**
 * Normalises a full raw EntityFormConfig from storage/API.
 * Handles both array-based and object-keyed tabs.
 */
export function normalizeConfig(config: unknown): EntityFormConfig {
  if (!config || typeof config !== 'object') return config as EntityFormConfig;
  const c = config as Record<string, unknown>;
  const computedId = String(c['id'] ?? c['_id'] ?? '');
  const { _id, ...rest } = c;
  void _id;

  const tabs = toEntryArray(c['tabs']);

  return {
    ...rest,
    id: computedId,
    name: normalizeLocalizedText(c['name'] ?? { en: (c['entity'] as string) ?? 'New Entity' }),
    isSystemDefined: (c['isSystemDefined'] as boolean) ?? false,
    tabs: tabs.map(t => normalizeTab(t)),
  } as unknown as EntityFormConfig;
}

// ─── Rule evaluation ─────────────────────────────────────────────────────────
// Rules live in `rules-engine.ts` (`evaluateFormRules`), and only there: two exported
// engines would let an importer silently get the wrong comparison semantics.

// ─── AutoPatch / PatchOnTrue ──────────────────────────────────────────────────

/**
 * Builds a partial patch object for a target tab from an autoPatch config
 * and the selected entity reference record.
 * Returns `{ fieldId: value }` pairs to patch into the target tab's form.
 */
export function applyAutoPatch(
  config: AutoPatchConfig,
  selectedRecord: Record<string, unknown>,
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const mapping of config.mappings ?? []) {
    // A mapping target is config data, so it may name `__proto__`. Nothing propagates
    // today because `Object.entries` skips the key at the call site — but SECURITY.md
    // states the invariant absolutely ("a config cannot reach an object's prototype"), and
    // an invariant that holds only because of a caller's choice of iterator is not one.
    // `validateConfig` reports such a mapping as an error; this is the runtime half.
    if (!mapping || isUnsafePath(mapping.target)) continue;
    if (mapping.source in selectedRecord) {
      patch[mapping.target] = selectedRecord[mapping.source];
    }
  }
  return patch;
}

/**
 * When a boolean field flips to `true`, copy `from` → `to` fields within the same record.
 * Returns partial patch of `{ toFieldId: fromFieldValue }`.
 */
export function applyPatchOnTrue(
  mappings: PatchOnTrueMapping[],
  record: Record<string, unknown>,
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const mapping of mappings ?? []) {
    // Same guard, same reason — see `applyAutoPatch`.
    if (!mapping || isUnsafePath(mapping.to)) continue;
    if (mapping.from in record) {
      patch[mapping.to] = record[mapping.from];
    }
  }
  return patch;
}

