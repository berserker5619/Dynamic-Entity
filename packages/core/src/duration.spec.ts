import {
  durationUnitOptions,
  durationUnitText,
  formatDuration,
  normalizeDuration,
  parseDurationText,
  resolveDurationUnit,
} from './duration';
import { formatDisplayValue } from './form-logic';
import { validateConfig } from './validate-config';

const sprintOptions = [
  { en: 'Sprints', de: 'Sprints', $key: 'sprint' },
  { en: 'Quarters', $key: 'quarter' },
] as never[];

describe('duration units from options', () => {
  it('offers minutes, hours, days and weeks when there are no options', () => {
    expect(durationUnitOptions({}).map(u => u.key)).toEqual(['minutes', 'hours', 'days', 'weeks']);
    expect(durationUnitOptions({ options: [] }).map(u => u.key)).toEqual(['minutes', 'hours', 'days', 'weeks']);
  });

  it('uses the configured options, in order, keyed by $key or else by text', () => {
    const units = durationUnitOptions({
      options: [...sprintOptions, { en: 'Days' }, 'Hours', { value: 'x', label: { en: 'Fortnights' } }, { en: 'Days' }, { en: '' }] as never,
    });
    expect(units.map(u => u.key)).toEqual(['sprint', 'quarter', 'Days', 'Hours', 'Fortnights']);
  });

  it('names a unit in the reader language, falling back to English', () => {
    const [sprint, quarter] = durationUnitOptions({ options: [{ en: 'Sprints', de: 'Zyklen', $key: 'sprint' }, { en: 'Quarters', $key: 'quarter' }] as never });
    expect(durationUnitText(sprint, 'de')).toBe('Zyklen');
    expect(durationUnitText(quarter, 'de')).toBe('Quarters');
  });

  it('names the built-in units with the amount agreeing in number', () => {
    const [minutes, , days] = durationUnitOptions({});
    expect(durationUnitText(days, 'en', 1)).toBe('day');
    expect(durationUnitText(days, 'en', 3)).toBe('days');
    expect(durationUnitText(minutes, 'en', 2)).toBe('minutes');
  });

  it('finds an offered unit by key or by its text in any language', () => {
    const units = durationUnitOptions({ options: sprintOptions });
    expect(resolveDurationUnit('sprint', units)?.key).toBe('sprint');
    expect(resolveDurationUnit('QUARTERS', units)?.key).toBe('quarter');
    expect(resolveDurationUnit('weeks', units)).toBeUndefined();
  });
});

describe('duration values', () => {
  it('only accepts { value >= 0, unit } as a duration', () => {
    expect(normalizeDuration({ value: 0, unit: 'days' })).toEqual({ value: 0, unit: 'days' });
    expect(normalizeDuration({ value: -1, unit: 'days' })).toBeNull();
    expect(normalizeDuration({ value: 2, unit: '' })).toBeNull();
    expect(normalizeDuration('3 days')).toBeNull();
    expect(normalizeDuration(null)).toBeNull();
  });

  it('parses an amount and an offered unit', () => {
    const custom = durationUnitOptions({ options: sprintOptions });
    expect(parseDurationText('2 sprints', custom)).toEqual({ value: 2, unit: 'sprint' });
    expect(parseDurationText('1.5 quarter', custom)).toEqual({ value: 1.5, unit: 'quarter' });
    expect(parseDurationText('1.5 quarterly', custom)).toBeNull();
    expect(parseDurationText('3 days', custom)).toBeNull();
    const builtIn = durationUnitOptions({});
    expect(parseDurationText('5h', builtIn)).toEqual({ value: 5, unit: 'hours' });
    expect(parseDurationText('1.5 Weeks', builtIn)).toEqual({ value: 1.5, unit: 'weeks' });
    expect(parseDurationText('soon', builtIn)).toBeNull();
  });

  it('formats with the unit named by its option', () => {
    expect(formatDuration({ value: 1, unit: 'days' }, {})).toBe('1 day');
    expect(formatDuration({ value: 3, unit: 'sprint' }, { options: sprintOptions })).toBe('3 Sprints');
    expect(formatDuration({ value: 3, unit: 'gone' }, { options: sprintOptions })).toBe('3 gone');
    expect(formatDuration(null, {})).toBe('');
    expect(formatDisplayValue('duration', sprintOptions, { value: 2, unit: 'quarter' })).toBe('2 Quarters');
  });
});

describe('duration config checks', () => {
  const config = (field: Record<string, unknown>) =>
    ({
      entity: 'e',
      defaultLanguage: 'en',
      tabs: [{ id: 'main', label: { en: 'Main' }, fields: [{ id: 'd', type: 'duration', label: { en: 'D' }, ...field }] }],
    }) as never;

  it('accepts a default whose unit is one of the options', () => {
    const problems = validateConfig(config({ options: sprintOptions, defaultValue: { value: 2, unit: 'sprint' } }));
    expect(problems.filter(p => p.code === 'CONFIG_DEFAULT_TYPE_MISMATCH')).toEqual([]);
  });

  it('rejects a default whose unit is not offered', () => {
    const problems = validateConfig(config({ options: sprintOptions, defaultValue: { value: 2, unit: 'days' } }));
    expect(problems.some(p => p.code === 'CONFIG_DEFAULT_TYPE_MISMATCH')).toBe(true);
  });
});
