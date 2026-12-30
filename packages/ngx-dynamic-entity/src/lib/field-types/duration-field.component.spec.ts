import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import type { NestedFieldConfig } from '@dynamic-entity/core';
import { LOOKUP_REGISTRY } from '../tokens/injection-tokens';
import { DurationFieldComponent } from './duration-field.component';

describe('DurationFieldComponent', () => {
  let fixture: ComponentFixture<DurationFieldComponent>;

  const field: NestedFieldConfig = {
    id: 'leadTime',
    type: 'duration',
    label: { en: 'Lead time' },
    options: [{ en: 'Hours', $key: 'hours' }, { en: 'Days', de: 'Tage', $key: 'days' }],
  };

  function mount(control: FormControl, readonly = false) {
    fixture = TestBed.createComponent(DurationFieldComponent);
    fixture.componentRef.setInput('field', field);
    fixture.componentRef.setInput('control', control);
    fixture.componentRef.setInput('readonly', readonly);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const type = (el: HTMLElement, text: string) => {
    const input = el.querySelector('input') as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  const pick = (el: HTMLElement, unit: string) => {
    const select = el.querySelector('select') as HTMLSelectElement;
    select.value = unit;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DurationFieldComponent, ReactiveFormsModule] }).compileComponents();
  });

  it('offers only the configured units, in order', () => {
    const options = Array.from(mount(new FormControl(null)).querySelectorAll('option')).map(o => o.value);
    expect(options).toEqual(['hours', 'days']);
  });

  it('stores { value, unit } as an amount is typed', () => {
    const control = new FormControl<unknown>(null);
    const el = mount(control);
    type(el, '3');
    expect(control.value).toEqual({ value: 3, unit: 'hours' });
  });

  it('changes the unit of an existing value', () => {
    const control = new FormControl<unknown>({ value: 3, unit: 'hours' });
    const el = mount(control);
    pick(el, 'days');
    expect(control.value).toEqual({ value: 3, unit: 'days' });
  });

  it('remembers a unit picked before any amount, and stores nothing until one is typed', () => {
    const control = new FormControl<unknown>(null);
    const el = mount(control);
    pick(el, 'days');
    expect(control.value).toBeNull();
    type(el, '5');
    expect(control.value).toEqual({ value: 5, unit: 'days' });
  });

  it('clears the control when the amount is emptied, so required fails', () => {
    const control = new FormControl<unknown>({ value: 3, unit: 'days' }, Validators.required);
    const el = mount(control);
    type(el, '');
    expect(control.value).toBeNull();
    expect(control.hasError('required')).toBe(true);
  });

  it('shows the value as text when read-only', () => {
    const el = mount(new FormControl({ value: 3, unit: 'days' }), true);
    expect(el.querySelector('[data-testid="field-leadTime-value"]')?.textContent).toContain('3 Days');
    expect(el.querySelector('input')).toBeNull();
  });

  it('resolves units from a named lookup list when listName is set', async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [DurationFieldComponent, ReactiveFormsModule],
      providers: [
        {
          provide: LOOKUP_REGISTRY,
          useValue: new Map([
            [
              'periodUnits',
              [
                { code: 'sprint', name: { en: 'Sprints' }, sortOrder: 1 },
                { code: 'quarter', name: { en: 'Quarters' }, sortOrder: 2 },
              ],
            ],
          ]),
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DurationFieldComponent);
    fixture.componentRef.setInput('field', {
      id: 'cycle',
      type: 'duration',
      label: { en: 'Cycle' },
      listName: 'periodUnits',
    } as NestedFieldConfig);
    fixture.componentRef.setInput('control', new FormControl<unknown>(null));
    fixture.detectChanges();

    for (let i = 0; i < 5; i++) await Promise.resolve();
    await new Promise(resolve => setTimeout(resolve, 0));
    fixture.detectChanges();

    const options = Array.from(fixture.nativeElement.querySelectorAll('option')).map((o: any) => [
      o.value,
      o.textContent?.trim(),
    ]);
    expect(options).toEqual([
      ['sprint', 'Sprints'],
      ['quarter', 'Quarters'],
    ]);
  });
});
