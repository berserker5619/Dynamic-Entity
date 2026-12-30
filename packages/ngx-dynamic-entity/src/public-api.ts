// Tokens
export * from './lib/tokens/injection-tokens';

// Providers
export * from './lib/providers/provide-ngx-dynamic-entity';
export * from './lib/providers/provide-field-types';

// Services
export * from './lib/services/field-registry.service';
export * from './lib/services/hook-registry.service';
export * from './lib/services/validator-registry.service';
export * from './lib/services/entity-ref-registry.service';
export * from './lib/services/entity-ref-selection.service';
export * from './lib/services/cascade-data.service';
export * from './lib/services/entity-reference.service';
export * from './lib/services/entity-ref-cache';
export * from './lib/services/lookup-registry.service';
export * from './lib/services/rbac.service';
export * from './lib/services/rules-evaluation.service';
export * from './lib/services/config-source.service';
export * from './lib/services/validation-messages.service';
export * from './lib/services/ui-text.service';

// Components — the library ships form UI only; rendering a data table is the consumer's choice.
export * from './lib/form/dynamic-form.component';
export * from './lib/form/dynamic-record-form.component';
export * from './lib/form/dynamic-field/dynamic-field.component';

// Import wizard — the shell, and each screen individually, same reusability rule as above.
export * from './lib/import/import-contracts';
export * from './lib/import/sheet-parser';
export * from './lib/import/local-import-transport';
export * from './lib/import/http-import-transport';
export * from './lib/import/entity-import.component';
export * from './lib/import/import-mapper.component';
export * from './lib/import/import-preview.component';
export * from './lib/import/import-template.component';
export * from './lib/import/import-errors.component';
export * from './lib/import/import-messages';

// The contract a field component must satisfy to be registered with provideFieldTypes.
// Previously this existed only as a code comment and an ADR that is gitignored, so a
// consumer had no interface to implement against.
export * from './lib/field-types/field-component.contract';
// Unique DOM ids, for a custom field type that renders a `<label for>` — see the contract.
export * from './lib/field-types/field-dom-id';

// Field type components — every one, individually importable.
//
// The tree-shaking seam is `provideFieldTypes({ image: ImageFieldComponent })`: register
// only what you use and the rest never enters the bundle. That only works for components a
// consumer can name, and ten of these were unreachable — so wanting eleven of the twenty
// meant calling provideBuiltInFieldTypes() and bundling all of them, which is exactly what
// the seam exists to avoid.
export * from './lib/field-types/text-field.component';
export * from './lib/field-types/textarea-field.component';
export * from './lib/field-types/markdown-field.component';
export * from './lib/field-types/number-field.component';
export * from './lib/field-types/currency-field.component';
export * from './lib/field-types/email-field.component';
export * from './lib/field-types/password-field.component';
export * from './lib/field-types/checkbox-field.component';
export * from './lib/field-types/boolean-field.component';
export * from './lib/field-types/date-field.component';
export * from './lib/field-types/date-time-field.component';
export * from './lib/field-types/time-field.component';
export * from './lib/field-types/month-year-field.component';
export * from './lib/field-types/dropdown-field.component';
export * from './lib/field-types/radio-field.component';
export * from './lib/field-types/multi-select-field.component';
export * from './lib/field-types/entity-ref-field.component';
export * from './lib/field-types/group-field.component';
export * from './lib/field-types/array-field.component';
export * from './lib/field-types/image-field.component';
export * from './lib/field-types/file-field.component';
export * from './lib/field-types/url-field.component';
export * from './lib/field-types/phone-field.component';
export * from './lib/field-types/slider-field.component';
export * from './lib/field-types/rating-field.component';
export * from './lib/field-types/color-field.component';
export * from './lib/field-types/tags-field.component';
export * from './lib/field-types/duration-field.component';

// Value helpers — a dropdown value is now a language-keyed object, so a consumer rendering
// record values needs these. Re-exported so they don't have to depend on core directly.
export {
  resolveLabel,
  resolveOptionLabel,
  resolveOptionValue,
  formatDisplayValue,
  valuesMatch,
  normalizeOption,
  normalizeConfig,
} from '@dynamic-entity/core';

// Re-export core types so consumers need only one import
export type {
  EntityFormConfig,
  NestedTabConfig,
  NestedFieldConfig,
  FieldTableConfig,
  RichFieldType,
  LocalizedText,
  DropdownOption,
  VersionedRecord,
  EntityPermissions,
  RbacContext,
  FieldValidators,
  EntityReferenceConfig,
  EntityReferenceLoader,
  ReferenceOption,
  ReferenceLoaderContext,
  AutoPatchConfig,
  PatchOnTrueMapping,
  FileRef,
  FormRule,
  RuleCondition,
  RuleAction,
  RuleEvaluationResult,
  CommonModuleEntry,
  ComponentClass,
} from '@dynamic-entity/core';
