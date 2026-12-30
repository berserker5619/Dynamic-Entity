import { Component, Input, ChangeDetectionStrategy, ChangeDetectorRef, OnDestroy, inject, signal } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import type { DropdownOption, NestedFieldConfig } from '@dynamic-entity/core';
import {
  durationUnitOptions,
  durationUnitText,
  formatDuration,
  normalizeDuration,
  resolveDurationUnit,
  resolveLabel,
  type DurationUnitOption,
} from '@dynamic-entity/core';
import type { Subscription } from 'rxjs';
import { MASKED_PLACEHOLDER } from '../tokens/injection-tokens';
import { LookupRegistryService, refreshChoiceOptions } from '../services/lookup-registry.service';
import { ValidationMessagesService } from '../services/validation-messages.service';
import { fieldDescribedBy, fieldDomId, nextFieldInstanceId } from './field-dom-id';

/**
 * Duration field: an amount and a unit, such as `3 days` or `5 hours`.
 *
 * The stored value is `{ value: number, unit }`, or `null` while there is no amount. The unit
 * dropdown is built from `field.options` or a named `listName` lookup list (minutes, hours, days,
 * weeks when there are none); the stored `unit` is an option's `$key`, or else its text. Picking a unit
 * before typing an amount keeps the choice but stores nothing, so an untouched required field
 * still fails at save instead of silently holding `0`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'ngx-duration-field',
  standalone: true,
  template: `
    <div
      class="ngx-field ngx-field--duration"
      [attr.data-testid]="'field-' + field.id"
      [attr.data-field-type]="field.type"
      [class.ngx-field--readonly]="readonly"
      [class.ngx-field--masked]="masked"
      [class.ngx-field--invalid]="control && control.invalid && control.touched"
    >
      <div class="ngx-field__label-row">
        <label class="ngx-field__label" [attr.for]="domId()">
          {{ label }}
          @if (field.validators?.required) {
            <span class="ngx-field__req">*</span>
          }
        </label>
        @if (hint) {
          <span class="ngx-field__hint-wrap">
            <span class="ngx-field__hint-icon" aria-hidden="true">i</span>
            <span
              class="ngx-field__hint"
              role="tooltip"
              [attr.data-testid]="'field-' + field.id + '-hint'"
              [id]="domId('-hint')"
              >{{ hint }}</span
            >
          </span>
        }
      </div>
      @if (masked) {
        <span class="ngx-field__value ngx-field__value--masked" [attr.data-testid]="'field-' + field.id + '-masked'">{{
          maskedText
        }}</span>
      } @else if (readonly) {
        <span class="ngx-field__value" [attr.data-testid]="'field-' + field.id + '-value'">{{ display }}</span>
      } @else {
        <div class="ngx-field__duration-wrap">
          <input
            [id]="domId()"
            class="ngx-field__input ngx-field__input--duration"
            [attr.data-testid]="'field-' + field.id + '-input'"
            type="number"
            min="0"
            step="any"
            inputmode="decimal"
            [value]="amountText"
            [attr.aria-invalid]="control.invalid && control.touched"
            [attr.aria-describedby]="describedBy()"
            [attr.disabled]="field.disabled || control.disabled ? true : null"
            (input)="onAmount($any($event.target).value)"
            (blur)="control.markAsTouched()"
          />
          <select
            class="ngx-field__input ngx-field__select--duration"
            [attr.data-testid]="'field-' + field.id + '-unit'"
            [attr.name]="field.id + '-unit'"
            [attr.aria-label]="label"
            [attr.disabled]="field.disabled || control.disabled ? true : null"
            (change)="onUnit($any($event.target).value)"
            (blur)="control.markAsTouched()"
          >
            @for (u of units; track u.key) {
              <option [value]="u.key" [selected]="u.key === unit">{{ unitLabel(u) }}</option>
            }
          </select>
        </div>
        @if (errorMessage) {
          <span
            class="ngx-field__error"
            [attr.data-testid]="'field-' + field.id + '-error'"
            [id]="domId('-error')"
            role="alert"
            >{{ errorMessage }}</span
          >
        }
      }
    </div>
  `,
})
export class DurationFieldComponent implements OnDestroy {
  /**
   * Unique to this component instance: an `array` renders the same field once per row, and a
   * DOM id may not repeat. See `field-dom-id.ts`.
   */
  private readonly instanceId = nextFieldInstanceId();
  protected domId(suffix = ''): string {
    return fieldDomId(this.field, this.instanceId, suffix);
  }

  /** Overridable via MASKED_PLACEHOLDER; the default is the historic literal. */
  protected readonly maskedText = inject(MASKED_PLACEHOLDER, { optional: true }) ?? 'XXXXXXXXX';
  private readonly messages = inject(ValidationMessagesService);
  private readonly lookups = inject(LookupRegistryService);
  private readonly cdr = inject(ChangeDetectorRef);

  private _field!: NestedFieldConfig;
  private _language: string = 'en';

  /** Inline `options`, or the field's named list resolved through the registry. */
  readonly options = signal<DropdownOption[]>([]);

  @Input() set field(value: NestedFieldConfig) {
    this._field = value;
    refreshChoiceOptions(this, this.lookups);
  }
  get field(): NestedFieldConfig {
    return this._field;
  }

  @Input() set language(value: string) {
    this._language = value;
    refreshChoiceOptions(this, this.lookups);
  }
  get language(): string {
    return this._language;
  }

  @Input() readonly: boolean = false;
  @Input() masked: boolean = false;

  private _control!: AbstractControl;
  private _controlSub?: Subscription;
  /** The unit picked while there is no amount yet; once there is one, the value owns it. */
  private pendingUnit: string | null = null;

  /**
   * Subscribed so external updates (reset, autoPatch, form.markAllAsTouched on submit) redraw an
   * OnPush view. Uses Angular 18+'s `events` stream when available and falls back to `valueChanges`
   * on Angular 17.
   */
  @Input() set control(value: AbstractControl) {
    this._control = value;
    this._controlSub?.unsubscribe();
    const events = (this._control as { events?: { subscribe: (fn: () => void) => Subscription } })?.events;
    this._controlSub = (events ?? this._control?.valueChanges)?.subscribe(() => this.cdr.markForCheck());
  }
  get control(): AbstractControl {
    return this._control;
  }

  ngOnDestroy(): void {
    this._controlSub?.unsubscribe();
  }

  get label(): string {
    return resolveLabel(this.field?.label, this.language);
  }

  /** Author help text, shown under the control and named by `aria-describedby`. */
  get hint(): string {
    return resolveLabel(this.field?.hint, this.language);
  }

  get units(): DurationUnitOption[] {
    return durationUnitOptions({ options: this.options() });
  }

  /** The key of the unit shown: the stored one, else the one just picked, else the first on offer. */
  get unit(): string {
    const units = this.units;
    const stored = resolveDurationUnit(normalizeDuration(this.control?.value)?.unit, units);
    const pending = resolveDurationUnit(this.pendingUnit, units);
    return (stored ?? pending ?? units[0]).key;
  }

  get amountText(): string {
    const stored = normalizeDuration(this.control?.value);
    return stored ? String(stored.value) : '';
  }

  get display(): string {
    return formatDuration(this.control?.value, { options: this.options() }, this.language) || '—';
  }

  /** The unit's name in the reader's language, agreeing in number for built-in units. */
  unitLabel(unit: DurationUnitOption): string {
    const amount = normalizeDuration(this.control?.value)?.value ?? 2;
    return durationUnitText(unit, this.language, amount);
  }

  onAmount(text: string): void {
    const amount = text.trim() === '' ? NaN : Number(text);
    if (!Number.isFinite(amount) || amount < 0) {
      this.control.setValue(null);
    } else {
      this.control.setValue({ value: amount, unit: this.unit });
    }
    this.control.markAsDirty();
  }

  onUnit(unit: string): void {
    const picked = this.units.find(u => u.key === unit)?.key;
    if (!picked) return;
    this.pendingUnit = picked;
    const stored = normalizeDuration(this.control?.value);
    if (stored) {
      this.control.setValue({ value: stored.value, unit: picked });
      this.control.markAsDirty();
    }
    this.cdr.markForCheck();
  }

  /** The ids of whatever is describing this control right now. */
  protected describedBy(): string | null {
    return fieldDescribedBy(s => this.domId(s), { hint: !!this.hint, error: !!this.errorMessage });
  }

  get errorMessage(): string {
    if (!this.control?.errors || !this.control.touched) return '';
    return this.messages.resolveForField(this.control.errors, this.language, this.field.type);
  }
}
