# Changelog

All notable changes to `@dynamic-entity/core`, `ngx-dynamic-entity`,
`ngx-dynamic-entity-builder` and `@dynamic-entity/server`. The four packages share a version
and are released together.

This project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]
\n### Added
- New `duration` field type: an amount plus a unit dropdown (3 days, 5 hours). The value is stored as `{ value, unit }`. The units are the field's `options`, written like a dropdown's (`{ en: "Sprints", $key: "sprint" }`, a plain string, or `{ value, label }`), so labels can be localised and any unit can be offered. The stored `unit` is the option's `$key`, or else its text. With no options the field offers minutes, hours, days and weeks, named through `Intl`. The builder's options editor configures it. Covered by the catalog, `validateConfig` (a `defaultValue` must use an offered unit), history, import (text such as `3 days`, `2 sprints`) and display formatting, and shipped as `DurationFieldComponent` in `provideBuiltInFieldTypes()`. `validators.min`/`max` do not apply to a duration.

---

## [3.3.3]

### Fixed
- Secondary entry points (`ngx-dynamic-entity/xlsx`) now declare a `typesVersions` map in
  the published `package.json`. On Angular 17 where `moduleResolution` defaults to `node`
  (Node10), TypeScript ignores `package.json#exports`; `typesVersions` maps every secondary
  entry point to its `.d.ts` bundle so `import ... from "ngx-dynamic-entity/xlsx"` resolves
  without `TS2307`.

---

## [3.3.2]

### Fixed
- `entityAuditAdapter` and `diffEntityRecords` now build history for an `array` on a tab or
  config marked `maskData`. 3.3.1 threw `SENSITIVE_KEY` for such a config, so no change to it
  could be recorded: every column inherited the mask, and the row was named by its first text
  column. A row is now never named by a masked column. A row's `$rowId` and an option's `$key`
  are identities, not data, and are never marked sensitive, so rows are still matched by id and
  reported as added, removed or changed. Every value inside them stays masked: none reaches the
  stored change or the sentence.
- The same throw for an unmasked array whose first text column is marked `maskData` or is a
  `password`. The row is now named by its first column that is not masked.

---

## [3.3.1]

**Form history in the reader's language.** Changes are stored and compared exactly as in
3.3.0. What differs is the names they carry and how they are worded.

### Changed
- `diffFormConfigs` names every tab, field and option by its label in every language the
  config has. 3.3.0 named them only in `defaultLanguage`. `describeFormChanges` reads the names
  in the reader's `language`: "Feld „E-Mail“ zu Kontakt hinzugefügt" where 3.3.0 wrote
  "Field "Email" added to Contact" for a German reader. Changes stored by 3.3.0 still read, in
  the language they were stored in.
- `describeFormChanges` takes `messages` as templates, the way record history does:
  `{item}`, `{itemNoun}`, `{parent}`, `{list}`, `{field}`, `{before}`, `{after}` and `{context}`,
  with `:root` and `:redacted` variants. `formChangeMessages` now holds the English templates
  as strings, and `FormMessageKey` names every key. A `FIELD_*` template without `{context}`
  is still prefixed with "Contact › Phone: ".
- The words around the names, such as "Field", "Label" and "Options", stay plain English, so
  `translateLabel` translates them into any language. A built-in language map would bypass
  `translateLabel` and lock other languages out.

---

## [3.3.0]

**Change history, for records and for form configs.** A new entry,
`@dynamic-entity/core/history`, says what changed between two versions of a record or of a
config, as structured changes to store and one plain sentence each, in any language. It is
built on [`audit-trail-text`](https://www.npmjs.com/package/audit-trail-text), reading the config
as the schema, so there is no label map to maintain. Core only: there is no history UI in the
renderer. See "Change history" in the
[README](https://github.com/berserker5619/Dynamic-Entity/blob/main/README.md#-change-history).

### Upgrading
- `@dynamic-entity/core` depends on `audit-trail-text` `^1.2.0`. Nothing else is required.
- `audit-trail-text` is ESM-only, so it is loaded only by `@dynamic-entity/core/history`; the
  root entry never loads it, and works on every Node version it did. Importing `/history` from
  CommonJS needs Node 20.19 or later or 22.12 or later, or a dynamic `import()`.
- `ngx-dynamic-entity-builder` and `@dynamic-entity/server` depend on `@dynamic-entity/core`
  `^3.3.0`, and the builder on `ngx-dynamic-entity` `^3.3.0`.

### Added
- `diffEntityRecords(before, after, config, { migrations, assumeVersion, ... })`: the changes
  between two saved versions of a record. Both are brought to the config's version with
  `migrateRecord` first, so a field a migration renamed or moved never reads as an edit, then
  given row ids with `applyRowIds`, so a 3.1 record without them matches the same record saved
  since. `null` before is a create, `null` after a delete.
- `describeEntityChanges(changes, { config, language, ... })`: one sentence per change, with
  labels in the config's `defaultLanguage` unless `language` says otherwise.
- `entityAuditAdapter(config)` and `entitySchema(config)`: the `audit-trail-text` adapter and the
  JSON Schema a config reads as.
  - Tabs, `flatData`, groups and sub-tabs nest exactly as DE saves them. An array with
    `children` is a list of rows matched by `$rowId` and named by its first text column.
  - Labels are language maps, so one stored change reads in every language the config has.
  - A `{ value, label }` option's stored code reads as its label. An option stored whole, and a
    lookup list value, is compared by `$key` and read in the reader's language.
  - A file or image is compared by `url` and named by its file name. An `entity-ref` holds the
    referenced record's id and reads as that id.
  - Dates, date-times, numbers and booleans read as dates, digits and Yes / No.
  - `password` fields, and fields under `maskData` on the field, its tab or the config, are
    reported without their values, and their values are never stored in the change.
  - `_configVersion`, `_deletedAt`, other root `_` keys that are not fields, and the second copy
    of a field moved by `refererField` are ignored.
- `diffFormConfigs(oldConfig, newConfig, { oldRules, newRules })` and
  `describeFormChanges(changes, { config })`: history for the config itself. Tabs are matched by
  id, fields by id within their list (so a field moved between tabs reads as removed and
  added), options by `$key`, else by a `{ value, label }` option's code, else by their label in
  `defaultLanguage`, and rules by id. Labels, validators, visibility and `showWhen` read as
  changes to the field: "Field "Phone" added to Contact", "Contact › Mobile: Label changed from
  Phone to Mobile", "Option "Inactive" removed from Status". **Rules need ids:** if any rule in
  either version has none, the rules are compared as one value and read "Rules changed".

### Fixed
- `ngx-dynamic-entity`: the rows of an `array` inside a `group`, or inside another array's row,
  now load into the form, and so survive a save
  ([#38](https://github.com/berserker5619/Dynamic-Entity/issues/38)). Only a tab-level array got
  its rows before. Deeper ones went through `patchValue`, which fills only the `FormArray`
  controls that already exist, so the rows were not shown and the next save dropped them. Each
  nested row keeps its `$rowId`.

---

## [3.2.0]

**Stable row ids for `array` fields.** Every object row of an `array` field with `children`
now carries a `$rowId`, so a history or an audit trail can tell which row is which across saves.
Records saved by 3.1 keep working: the form gives their rows positional ids when it loads them,
the same ids a server migration gives. See "Row identity" in the
[README](https://github.com/berserker5619/Dynamic-Entity/blob/main/README.md#-row-identity).

### Upgrading
- **`validateConfig` now refuses a field id that starts with `$`** (`CONFIG_RESERVED_FIELD_ID`,
  an error). It was a warning before (`CONFIG_FIELD_ID_NOT_IDENTIFIER`), so a config that
  validated under 3.1 can fail under 3.2. `$` is reserved for keys the library writes into a
  record, `$key` and now `$rowId`. Rename any such field. An id with `$` later in it is
  unaffected.
- Saved records gain a `$rowId` on each array row. Code that compares a saved row with a whole
  object, or that sends rows to a strict schema, has to allow the extra key.
- To give stored records their ids once rather than on every load, register
  `rowIdMigration(config)` or run `applyRowIds` over them, **and save the result**. A legacy id
  stands for a position, so it is stable only once it is written.
- `ngx-dynamic-entity-builder` and `@dynamic-entity/server` depend on `@dynamic-entity/core`
  `^3.2.0`, and the builder on `ngx-dynamic-entity` `^3.2.0`.

### Added
- `@dynamic-entity/core`: `ROW_ID_KEY` (`'$rowId'`), `newRowId()`, `applyRowIds(record, config)`,
  `rowIdMigration(config, { from, to })`, `stampNewRowIds(record, config)` and
  `LEGACY_ROW_ID_PREFIX`.
  - `newRowId()` uses `crypto.randomUUID()` where it exists, and otherwise a v4 UUID from
    `crypto.getRandomValues`, so it works outside a secure context, such as an intranet app
    served over plain HTTP.
  - `applyRowIds` walks the record against the config the way `applyOptionKeys` does: tabs,
    `flatData`, groups, nested arrays, and an array moved by `refererField`. A row with no id
    gets `legacy-1`, `legacy-2`, … in list order, skipping numbers already used in that list.
    It never changes an existing id, and the same input always gives the same output.
- `ngx-dynamic-entity`: each array row's `FormGroup` has a `$rowId` control. A row keeps its id
  through edits in place and in the drawer, and through adding, removing and reordering the rows
  around it. A new row gets a fresh id, from the drawer or from the inline Add button.
- Import: every imported row gets a fresh id. `@dynamic-entity/server`'s `runImport` (and so
  `createImportRouter`) adds them to the records it hands `onBatch`, and the browser's
  `LocalImportTransport` to the records its commit returns. The import engine's own output
  (`applyMapping`) stays free of ids, so it remains deterministic and comparable with 2.5.0.

### Changed
- The form runs `applyRowIds` on every record it loads, so one 3.1 record opened in the browser
  and the same record migrated on a server agree row for row.
- `$rowId` is never a value. It is not rendered or validated, the values rules and `showWhen`
  see do not include it, it does not make a critical array field read as changed, and it is
  never a template column, a mapping suggestion or a preview column. A row holding nothing but
  its id counts as empty.

---

## [3.1.0]

**`.xlsx` in the browser through a new entry, `ngx-dynamic-entity/xlsx`; grouping on the server,
opt-in; and an HTTP transport that checks what a server can do before it uploads.** An app
upgrading from 3.0 with no code changes behaves the same, except that the built-in parser now
decides a file's format by its bytes, not its name.
[MIGRATING-3.1.md](https://github.com/berserker5619/Dynamic-Entity/blob/main/docs/MIGRATING-3.1.md)
says what to do about each change.

The code is identical to 3.1.0-rc.1; only the version and `CORE_VERSION` changed. The candidate
was tested from npm in fresh Angular 21 apps, in Chromium, Firefox and WebKit, against real 3.1 and
3.0.0 servers, and Round 3's typings case passed on `@types/express` 5, 4 and none
([docs/3.1-rc-feedback.md](https://github.com/berserker5619/Dynamic-Entity/blob/main/docs/3.1-rc-feedback.md)).
What follows is the whole change from 3.0.0. [3.1.0-rc.1] below has it in full.

### Upgrading
- `@dynamic-entity/core`, `@dynamic-entity/server` and `ngx-dynamic-entity` (new) depend on
  `sheet-to-schema` `^1.3.0`. npm installs one copy for all three.
- Nothing else is required. `exceljs` is needed only by an app that imports
  `ngx-dynamic-entity/xlsx`.

### Added
- `ngx-dynamic-entity/xlsx`: `provideSheetFileParser()` reads CSV, TSV and `.xlsx` in the browser,
  giving the grid the server reads from the same bytes.
  - `exceljs` is an optional peer, needed only with this entry. An app that never imports it
    builds without ExcelJS, under `ng build` too.
  - ExcelJS is a lazy chunk, fetched on the first workbook.
- `createImportRouter({ grouping: true })` on `@dynamic-entity/server/express`: grouped plans import
  and validate, and previews say `features: ["group"]`. Off by default, so a grouped plan is
  refused exactly as in 3.0.
- `HttpImportTransport` sends a grouped plan only to a server whose preview lists `"group"`, and
  refuses it before upload otherwise (`ImportCapabilityError`, `UNSUPPORTED_BY_SERVER`).
- The wizard says what each failure means, by its code, in `UI_TEXT`:
  - an unsupported runtime;
  - a missing `exceljs`;
  - a file it cannot read, and what to save it as;
  - the capability refusal, and `PLAN_GROUP` refusals by reason;
  - each group failure, with its key and rows.
- `ImportTransport.accept` and the `SHEET_ACCEPT` token: the picker offers the file types the
  transport reads.

### Changed
- The built-in parser decides a file's format by its bytes (sheet-to-schema's `readCsvFile`): a
  CSV under any name is read, and a workbook is refused whatever it is called.
- `HttpImportTransport` no longer uploads a grouped plan to a v2 server without `"group"`; 3.0's
  server refused it after the upload.
- A problem inside a collected item names the item's own row (sheet-to-schema 1.3).

### Fixed
- The review screen no longer throws when a grouped plan's sample hits a group failure.

### Known
- The errors table shows a field's ref (`items.1.sku`), not its label, as 3.0 did. Labels come in
  3.2, with the Phase 4 mapper's (R1-1).

---

## [3.1.0-rc.1]

**The browser wizard reads `.xlsx` (opt-in), DE's server can group rows into records
(opt-in), and the HTTP transport checks what a server can do before it uploads.** An app
upgrading from 3.0 with no code changes behaves the same, except that the built-in parser now
decides a file's format by its bytes (below). Built to
[docs/3.1-spec.md](https://github.com/berserker5619/Dynamic-Entity/blob/main/docs/3.1-spec.md);
[MIGRATING-3.1.md](https://github.com/berserker5619/Dynamic-Entity/blob/main/docs/MIGRATING-3.1.md)
says what to do about each change.

### Upgrading
- `@dynamic-entity/core`, `@dynamic-entity/server` and, new, `ngx-dynamic-entity` depend on
  `sheet-to-schema` `^1.3.0`, one copy for all three. npm installs it.
- Nothing else is required. `exceljs` is needed only by an app that imports the new
  `ngx-dynamic-entity/xlsx` entry.

### Added
- **`ngx-dynamic-entity/xlsx`**, a secondary entry. `provideSheetFileParser()` registers
  `sheetFileParser`, which reads CSV, TSV and `.xlsx` in the browser with sheet-to-schema's
  `readSheetFile`, giving the grid the server reads from the same bytes. List it after
  `provideNgxDynamicEntity`.
  - `exceljs` is an optional peer of `ngx-dynamic-entity`, needed only with this entry. Without
    it, `ng build` fails with `Could not resolve "exceljs"`, so an app that never reads a
    workbook never imports the entry, and builds without ExcelJS.
  - ExcelJS is a lazy chunk, fetched on the first workbook.
- **`createImportRouter({ grouping: true })`** on `@dynamic-entity/server/express`: imports and
  validates plans that group rows into one record (contiguous groups), and says so on a preview
  (`features: ["group"]`). Off by default: without it a grouped plan is refused exactly as in
  3.0.
- **`HttpImportTransport` checks a grouped plan against the server's `features`** before
  uploading. A server that does not list `"group"` (DE 3.0, or 3.1 without `grouping: true`)
  gets nothing sent, and an `ImportCapabilityError` (`code: 'UNSUPPORTED_BY_SERVER'`,
  `feature: 'group'`) says so. It also keeps a server error's `code`, `details` and `status`.
- **The wizard names each failure by its code**, in `UI_TEXT`, so a host can translate it:
  - `UNSUPPORTED_RUNTIME`, `PEER_MISSING`;
  - `UNSUPPORTED_FORMAT`, by what the file is (a workbook where the app reads CSV only, a zip
    that is no workbook, `.xls`, UTF-16);
  - the capability refusal, and a server's `PLAN_GROUP` refusal by reason;
  - `GROUP_NOT_CONTIGUOUS`, `GROUP_TOO_LARGE` and `TOO_MANY_GROUPS`, with the key and rows, from
    either transport.

  `importMessage` is exported, and there are new `UI_TEXT` keys (`importUnsupportedRuntime` and
  the rest).
- **`ImportTransport.accept`** (optional) and the **`SHEET_ACCEPT`** token: the picker's
  `accept` list follows what the transport reads.
  - `LocalImportTransport` offers `.csv,.tsv,.txt` with the built-in parser, or what a
    registered parser declares through `SHEET_ACCEPT`. `provideSheetFileParser()` provides
    `.csv,.tsv,.txt,.xlsx`.
  - A parser registered without `SHEET_ACCEPT` leaves the picker unrestricted, as in 3.0.
  - `HttpImportTransport` offers `.xlsx` always, because the server reads it.
  - A transport of your own without `accept` leaves the picker unrestricted.
- **The demo** (`packages/demo-angular`) gains two switches:
  - `?parser=xlsx` registers `provideSheetFileParser()`, so the in-browser wizard reads `.xlsx`.
  - `?plan=grouped` wraps the transport so each suggestion becomes a grouped plan
    (`mock/grouping-transport.ts`), with `?transport=http` too, because grouped plans come from
    code in 3.1.

  `e2e/import-messages.spec.ts` drives both.

### Changed
- **The built-in parser decides a file's format by its bytes, not its name.** It is
  sheet-to-schema's `readCsvFile`.
  - A CSV that 3.0 refused for its name is read.
  - An `.xlsx` (or any zip), a `.xls` and a UTF-16 file are refused with `UNSUPPORTED_FORMAT`
    whatever they are called, where 3.0 refused only by extension, with its own message.
- **`HttpImportTransport` no longer sends a grouped plan to a server that reads plan v2 but does
  not list `"group"`**. 3.0 sent it and the server refused it after the upload, so no working
  setup changes outcome.
- **A problem inside a collected item names the item's own row** (sheet-to-schema 1.3), where it
  named the group's first row.

### Fixed
- The review screen no longer throws when a grouped plan's sample hits a group failure. It
  leaves that failure to the commit, which reports the sheet's own rows.

---

## [3.0.0]

**The spreadsheet-import engine is now its own package,
[`sheet-to-schema`](https://github.com/berserker5619/sheet-to-schema), developed in its own
repository, and Dynamic Entity runs on top of it.** Forms, rules, the renderer and the builder
are unchanged: if your app does not import spreadsheets, 3.0 is a version bump.

If it does, the same file and the same stored mapping import to the same records as 2.5.0
produced, for every config in this repository and seventeen cases written by hand.
[MIGRATING-3.0.md](https://github.com/berserker5619/Dynamic-Entity/blob/main/docs/MIGRATING-3.0.md)
lists everything that changes and what to do about each. The code is identical to 3.0.0-rc.4;
what follows is the whole change from 2.5.0, gathered from the four release candidates.

### Upgrading
- Be on **2.5.0** first. It changed how a date such as `05/09/2026` is read.
- Deploy the browser app and the server together where you can. A 3.0 wizard talking to a 2.x
  server works; a plan using something only plan v2 has is refused before it is sent.
- `@dynamic-entity/core` and `@dynamic-entity/server` depend on `sheet-to-schema` `^1.0.0`. npm
  installs it; there is nothing to add.

### Changed — breaking
- **A mapping plan is plan v2** (`target`, `schemaVersion`, `planVersion: 2`, where 2.x wrote
  `entity` and `configVersion`). Every stored 2.x plan still imports, unchanged.
- **`MappingPlan` is the v2 type.** Type a 2.x plan as `MappingPlanV1`, or `AnyMappingPlan`.
- **Plan-problem messages are reworded** ("schema" where they said "config"). Codes and paths
  are the same: match on `code`.
- **A ref into `__proto__`, `constructor` or `prototype` is `PLAN_UNSAFE_PATH`** (was
  `PLAN_UNKNOWN_REF`).
- **A required field whose cell could not be read is reported once**, as unreadable.
- **The server refuses a plan that groups rows** (`INVALID_PLAN`, 400); its streaming runner
  does not group yet.
- **`HttpImportTransport.commit` rejects** a v2-only plan when the server has not said it reads
  plan v2.
- **A numeric cell past `Number.MAX_SAFE_INTEGER` mapped to a text field is `CELL_FORMAT`**
  ("too many digits to read exactly; format the column as Text in the source file"), on both
  sides, instead of importing digits it could not read exactly.
- **`@dynamic-entity/server/express` typings name nothing from `express`.** The `request`
  handed to `configs`, `onImport` and `lang` is an `ImportRequest`; a callback that reads
  Express-only properties annotates its parameter (`(entity, request: express.Request) => ...`)
  and the options take that type. A TypeScript app compiles with `@types/express` 4, 5 or none.
  Nothing changes at run time.

### Added
- **`entityFormConfigAdapter`**, a config as a `sheet-to-schema` adapter; **`readPlan`**,
  **`planForServer`**, **`v2OnlyFields`** and **`planForConfig`** from `@dynamic-entity/core`.
- **Every import error carries a `code`**, and a result may carry `warnings`.
- **Through a v2 plan, `applyMapping` and the wizard group rows into records** and read each
  date column in its own order (the mapper cannot build grouped plans yet).
- **Server answers say more**: `adapter`, `planVersions`, `slots`, `warnings`, `warningCount`,
  `rowsInImported`. Nothing was removed; `engineVersion` is still core's version.
- **The review step reads each column in its plan entry's date order**, as the commit does.

### Fixed during the release candidates
- `sheet-to-schema/node` under CommonJS Jest: no `--experimental-vm-modules` needed (rc.3).
- Browser `.xlsx`: EXTENDING.md's `sheetParser` example uses ExcelJS, held to the server path
  by a test; the SheetJS example lost characters above U+FFFF in openpyxl-written workbooks
  (rc.4).
- The covered cells of a merged range are `''` on both sides, as the `SheetParser` contract now
  states (rc.2).
- Links in the published READMEs are absolute, so they work on npmjs.com (rc.4).

### Deprecated
Removed in 4.0; each is the same function or type, re-exported.
- From `@dynamic-entity/core`, now in `sheet-to-schema`: the CSV functions and types,
  `cellText`, `ImportPreviewResponse`, `ImportErrorResponse`, `PLAN_PROBLEM_CODES`,
  `PlanProblemCode`, and `MappingPlanV1`.
- From `@dynamic-entity/server`, now in `sheet-to-schema/node`: the limits, `ImportError`,
  `toErrorBody`, the byte helpers, `guardZip`, `xlsxRows`, `cellValue`, `readSheet`,
  `detectFormat`, `guardRows`, and the template constants.

### Release process
- `release.yml` publishes a stable version as `latest` and moves `next` up to it where `next`
  is older; npm is installed at a pinned version.
- A daily `sheet-to-schema drift` workflow tests Dynamic Entity against the engine's `latest`
  and `next`.

## [3.0.0-rc.4]

A release candidate. Fixes from the third round of testing against the published packages
(`docs/rc-feedback.md`, Round 3).
- **`sheet-to-schema` is now a normal dependency, `^1.0.0`**, the engine's first stable release.
- **Browser `.xlsx` (R3-1).** EXTENDING.md's `sheetParser` example now uses ExcelJS, the
  library the server reads workbooks with, so a workbook imports to the same records in the
  browser and on the server. The SheetJS example it replaces lost characters above U+FFFF
  (most emoji) when a workbook stored them as numeric character references, as openpyxl does,
  while the server read them correctly. A test runs the documented parser against the server
  path on four real-world workbooks, the emoji one among them.
- **`@dynamic-entity/server/express` typings (R3-2, R3-3).** They no longer import `express`:
  the router, request and response are structural types, so a TypeScript app compiles with
  `@types/express` 4, 5 or none, with `skipLibCheck` off. The options take a request type
  parameter, inferred from an annotated callback (`(entity, request: express.Request) => ...`)
  and `ImportRequest` otherwise. **A callback that read Express-only properties of an
  unannotated `request` now needs the annotation**; see MIGRATING-3.0.md. Nothing changes at
  run time.
- **Docs.** `importComplete` over HTTP carries `imported` and an empty `records` (R3-4).
  Links in the published package READMEs are absolute, so they work on npmjs.com, and a lint
  check fails on a relative one (R3-5).

## [3.0.0-rc.3]

A release candidate. **`sheet-to-schema` has moved to its own repository,
[berserker5619/sheet-to-schema](https://github.com/berserker5619/sheet-to-schema)**, and
Dynamic Entity now installs it from npm like any other dependency. Nothing changes for an app.
- Pins `sheet-to-schema` exactly at `1.0.0-rc.3` (core and server). It is `^1.0.0` from the
  engine's 1.0.0.
- From `sheet-to-schema@1.0.0-rc.3`: its CommonJS `/node` build loads `exceljs` and `busboy`
  with `require`, so a CommonJS Jest suite that imports `@dynamic-entity/server` and reads a
  workbook no longer needs `--experimental-vm-modules`; and its typings no longer import
  `@types/express`, so a project with Express 4 and 5 types installed side by side compiles.
- The Phase 2 parity gate and the bundle check read the installed engine
  (`node_modules/sheet-to-schema`), so a bad published build of it still fails this repository's
  CI. Its own source-level checks and acceptance test are in its repository.
- A daily `sheet-to-schema drift` workflow runs the parity gate and the import suites against
  the engine's `latest` and `next` dist-tags, and names the version when one fails.
- The Release workflow publishes four packages, and installs npm at a pinned version rather than
  `npm@latest`.

## [3.0.0-rc.2]

A release candidate.
- Bumps exact dependency on `sheet-to-schema` to `1.0.0-rc.2`.
- **Unsafe integer guard**: When a numeric cell's absolute value exceeds `Number.MAX_SAFE_INTEGER` and its target is a string kind, both generic adapters and the Dynamic Entity adapter report `CELL_FORMAT`: `"too many digits to read exactly; format the column as Text in the source file"`. Numeric targets remain unchanged.
- **`SheetParser` contract for merged ranges**: Documented that covered cells of a merged range must be `''` (as the server streaming reader emits). Updated the documented xlsx examples and test parsers to follow this contract.
- Added parity tests and CI test suites for real-world fixtures (Mac Excel 1904 dates, numeric identifiers, and merged headers).

## [3.0.0-rc.1]

A release candidate. **The spreadsheet-import engine is now its own package,
[`sheet-to-schema`](./packages/sheet-to-schema), and Dynamic Entity runs on top of it.** Forms,
rules, the renderer and the builder are unchanged. If your app does not import spreadsheets,
this release changes nothing for you.

If it does: the same file and the same stored mapping import to the same records. That is
held by a test against what the published 2.5.0 produced, for every config shipped in this
repository and seventeen cases written by hand. What changes is the shape of a mapping plan,
the wording of some messages, and where a few functions are imported from.
[MIGRATING-3.0.md](./docs/MIGRATING-3.0.md) has the whole list and what to do about each.

### Upgrading
- Be on **2.5.0** first. It changed how a date such as `05/09/2026` is read, and its entry
  below says how to find records imported with the wrong date.
- Deploy the browser app and the server together where you can. A 3.0 wizard talking to a 2.x
  server works: it sends the mapping in the 2.x form. A plan that uses something only plan v2
  has is refused before it is sent, because a 2.x server would ignore it.
- `@dynamic-entity/core` has one dependency, `sheet-to-schema`, and `@dynamic-entity/server`
  depends on it too. npm installs it; there is nothing to add.

### Changed — breaking
- **A mapping plan is plan v2.** `target`, `schemaVersion` and `planVersion: 2`, where 2.x
  wrote `entity` and `configVersion`. `suggestMapping`, a preview's `suggestion` and the
  mapper all produce v2. **Every stored 2.x plan still imports**, unchanged, wherever a plan
  is taken.
- **`MappingPlan` is the v2 type.** Type a 2.x plan as `MappingPlanV1`, or as
  `AnyMappingPlan` when it may be either. The wizard's contracts
  (`ImportPreview.suggestion`, the `[plan]` inputs, `ImportTransport.commit`) take either.
- **Plan-problem messages are reworded**, and say "schema" where they said "config". Codes
  and paths are the same. Match on `code`.
- **A ref into `__proto__`, `constructor` or `prototype` is `PLAN_UNSAFE_PATH`**, where it
  was `PLAN_UNKNOWN_REF`. Still an error; still nothing is imported.
- **A required field whose cell could not be read is reported once**, as unreadable. 2.x
  reported it a second time as required. The same rows fail.
- **The server refuses a plan that groups rows** (`INVALID_PLAN`, 400). Its streaming runner
  does not group yet (deferred to Phase 3), and ignoring `group` would import one record per row.
- **`HttpImportTransport.commit` rejects** a plan using `group`, `lists`, or an entry's
  `split` or `dateOrder` when the server did not report that it reads plan v2.

### Added
- **`entityFormConfigAdapter(config, options)`**: a config as a `sheet-to-schema` adapter.
- **`readPlan`**, to read a plan in either shape as v2; **`planForServer`** and
  **`v2OnlyFields`**, for a client deciding what it may send; **`planForConfig`**. All from
  `@dynamic-entity/core`.
- **Every import error carries a `code`** (`CELL_FORMAT`, `RECORD_REQUIRED`, …), and a
  result may carry `warnings`: problems that did not stop a record being imported.
- **Through a v2 plan, `applyMapping` and the wizard can group several rows into one record**
  and read each date column in its own order. Note that the mapper cannot build grouped plans yet,
  streaming servers refuse them (Phase 3), and the wizard shows no warnings yet in its review UI.
- **Server answers say more**: `adapter` (`{ name: 'dynamic-entity', version }`),
  `planVersions` (`[1, 2]`), `slots`, `warnings`, `warningCount`, `rowsInImported`.
  Nothing was removed, and `engineVersion` is still the server's `@dynamic-entity/core`
  version.
- **The review step reads each column in its plan entry's date order**, as the commit does.

### Deprecated
Removed in 4.0. Each is the same function or type, re-exported.
- From `@dynamic-entity/core`, now in `sheet-to-schema`: the CSV functions and types
  (`parseCsv`, `toCsv`, `createCsvReader`, …), `cellText`, `ImportPreviewResponse`,
  `ImportErrorResponse`, `PLAN_PROBLEM_CODES`, `PlanProblemCode`. And `MappingPlanV1`.
- From `@dynamic-entity/server`, now in `sheet-to-schema/node`: the limits, `ImportError`
  and `toErrorBody`, the byte helpers, `guardZip`, `xlsxRows`, `cellValue`, `readSheet`,
  `detectFormat`, `guardRows`, and the template constants.

`applyMapping`, `suggestMapping`, `validateMappingPlan`, `runImport`, `previewSheet`,
`writeTemplate` and `createImportRouter` keep their signatures and are not deprecated.

---

## [2.5.0]

### Changed — check your imports of dates
- **A date like `05/09/2026` is no longer read month first.** It is now an import error
  unless the import states which order its dates are in. If your sheets write dates day
  first, records you have already imported may hold the wrong dates: read on.

  **What was wrong.** A date cell that was not written `YYYY-MM-DD` was handed to JavaScript's
  `Date`, which reads digits month first. So in a sheet of day-first dates, which is how most
  of the world writes them:

  | Cell | Meant | Was imported as |
  | --- | --- | --- |
  | `05/09/2026` | 5 September | `2026-05-09`, 9 May, **with no error** |
  | `12/01/2026` | 12 January | `2026-12-01`, 1 December, **with no error** |
  | `13/09/2026` | 13 September | nothing: `"13/09/2026" is not a date` |

  The same reading applied to `monthYear` fields (`05/09/2026` stored as `2026-05`) and to the
  date in a `datetime` (`05/09/2026 10:30` stored as 9 May, 10:30).

  **Which versions.** Every release that can import: **1.14.0 through 2.4.1**, in the browser
  wizard and on the server alike.

  **Which cells.** Text only: a CSV file, or a workbook cell formatted as text. A real date
  cell in an `.xlsx` was always read correctly, and so was `YYYY-MM-DD`.

  **How to find affected records.** Go back to the sheets you imported, not the records: a
  stored `2026-05-09` does not say what it was read from.
  1. Open the file and look down each date column. If any cell has a first part over 12
     (`13/09/2026`, `31/08/2026`), that column is day first.
  2. In a day-first column, every row whose date has a day of 12 or less was imported with
     day and month swapped. The one exception is a date whose day equals its month
     (`05/05/2026`), which reads the same both ways.
  3. Rows whose day was over 12 are not in your data at all. They failed at the time, with
     `is not a date`, and were reported in the import's errors.
  4. If no cell in the column has a first part over 12, the file itself cannot tell you.
     Ask whoever produced it which way they write dates.

  **How to repair them.** Import the same file again with `dateOrder: 'DMY'` (below). It
  reads every row correctly, including the ones that failed before. Your `onImport` must
  overwrite by key for this to correct records in place, which it must already do to be safe
  to retry. Otherwise, swap the day and month of the affected dates in your store.

  **What you have to do now.** State the order wherever you run an import:

  | Where | How |
  | --- | --- |
  | `applyMapping` (`@dynamic-entity/core`) | `applyMapping(rows, plan, config, { dateOrder: 'DMY' })` |
  | `runImport` (`@dynamic-entity/server`) | `runImport({ …, dateOrder: 'DMY' })` |
  | `createImportRouter` | `createImportRouter({ …, dateOrder: 'DMY' })`, for every import and validation it runs |
  | The wizard (`ngx-dynamic-entity`) | `<ngx-entity-import [dateOrder]="'DMY'" … />`, which reaches `LocalImportTransport` through `ImportContext.dateOrder` |

  - `'DMY'` is day first and `'MDY'` is month first. `'YMD'` says the sheet is year first, so
    a date that is not is an error.
  - **To keep exactly the reading you had, state `'MDY'`.** That is the fixed order every
    earlier release applied without saying so. Nothing then changes for a month-first sheet.
  - With no order stated, a date that reads two ways (both of its first two parts are 12 or
    less) fails its row: `"05/09/2026" could be day first or month first; state the import's
    date order`. The other rows of the file still import.
  - **With a server transport, the server's order is the one that is applied,** because the
    server reads the file. Its preview now says which order its router reads with, and the
    wizard reads the review sample with that, so the review shows what will be stored.
    - If the wizard's `[dateOrder]` differs from the server's, **the import is refused**
      before anything is sent, with a message naming both. The commit button is disabled and
      `HttpImportTransport.commit` throws. Nothing is ever committed on a mismatch.
    - If the wizard states an order and the server confirms none, the wizard's order is not
      being applied. That is a warning, on the review step and through the transport's
      `warn`, not a refusal. It says what the server will do: a server on 2.5.0 or later
      refuses a date that reads two ways, and **a server older than 2.5.0 reads it month
      first**, whatever the wizard states. Upgrade the server and state the order on its
      router.
    - Stating the order on the router alone is enough. The wizard needs no `[dateOrder]`.
  - The order is an option of the import, not part of a `MappingPlan`. A stored plan is
    unchanged and needs no migration.

  **What did not change.** Proven by tests that run in six timezones:
  - `YYYY-MM-DD`, and a typed date cell from a workbook, read exactly as before, whatever
    order is stated.
  - A date only one order fits reads exactly as before when no order is stated:
    `09/13/2026` is still 13 September, and `13/09/2026` is still an error. State `'DMY'` and
    `13/09/2026` imports.
  - A year-first date with slashes (`2026/09/05`) and a date with a month's name
    (`March 7, 2024`) read exactly as before.

  **Two-digit years.** With no order stated, a date that only one order fits still reads as
  it did. One that reads two ways used to import and is now refused:

  | Cell, no order stated | 2.4.1 | 2.5.0 |
  | --- | --- | --- |
  | `9/13/26` | `2026-09-13` | `2026-09-13`, unchanged |
  | `13/9/26` | error, `is not a date` | the same error, unchanged |
  | `5/9/26` | `2026-05-09`, 9 May | **refused**: could be day first or month first |

  So a month-first sheet written with two-digit years, which 2.4.1 imported correctly, now
  fails on every date whose day is 12 or less. **The workaround is to state
  `dateOrder: 'MDY'`**: `5/9/26` is then `2026-05-09` again, exactly as before. A two-digit
  year takes the century it always took, 00 to 49 in the 2000s and 50 to 99 in the 1900s, in
  either order, so `'DMY'` reads `5/9/26` as `2026-09-05` and `13/9/26` as `2026-09-13`.

### Added
- `dateOrder?: 'DMY' | 'MDY' | 'YMD'` on `CoerceOptions` (and so `ApplyMappingOptions`),
  `RunImportOptions`, `ImportRouterOptions` and `ImportContext`; a `dateOrder` input on
  `ngx-entity-import` and on the import preview component; and the `DateOrder` type, exported
  from `@dynamic-entity/core`.
- `dateOrder?` on `ImportPreviewResponse`, which is the order the server's router reads
  with, and on `ImportPreview`, which is the order a transport will commit with. Both are
  optional and absent when none is stated, so a transport or a server written for 2.4 still
  fits. `LocalImportTransport` reports the order it was given.
- `compareDateOrders(stated, reported)` from `ngx-dynamic-entity`, for a custom transport
  that wants the wizard's rule: `'agreed'`, `'mismatch'` or `'unconfirmed'`.

### Upgrading
- This is a minor release that can fail an import that used to pass. That is deliberate: the
  imports it fails are the ones that could have been storing the wrong dates. State
  `dateOrder` and they pass again.
- The four packages' internal ranges are now `^2.5.0`.

## [2.4.1]

### Fixed
- **Suggested mappings dropped, and could mismatch, numbered array columns.** This affects
  every release with `suggestMapping`, from **1.14.0 through 2.4.0**, in the browser wizard and
  in the server's preview alike.

  It happens for an array whose label equals its id (an array "Phones" with id `phones`)
  and headers numbered from one ("Phones 1 Number", "Phones 2 Number", …). Each such header
  was read as the ref `phones.<n>.number`, the row *after* the one it names, and marked
  `exact`, so the mapper showed no guess badge that would have prompted a check. When the
  suggestion was accepted:
  - **The last numbered column was dropped.** A sheet with Phones 1–3 imported two phones,
    `[111, 222]`, not three. "Phones 3 Number" names a row past the three the wizard offered,
    so it was left unmapped, and its values were never imported. No error was reported. The
    first two still landed in order, because empty rows are removed.
  - **Since 2.3.0, rows with more than one child came apart.** With "Phones N Number" and
    "Phones N Type", the type columns were matched to the right row and the number columns to
    the row after. Each phone's number was stored beside the *next* phone's type: `[{ kind:
    'home' }, { number: '111', kind: 'work' }, { number: '222', kind: 'cell' }]`. The first
    phone had no number, and the last number was dropped.
  - With only one or two numbered columns and one child per row, the imported records came out
    right. Only the plan's refs were off by one.

  The cause was comparing refs after normalising them: `phones.1.number` normalises to
  `phones1number`, which is also how "Phones 1 Number" reads. A ref with a row in it is now
  matched only as written. A ref without one, such as `dob` for a field labelled "Date of
  Birth", still matches in any case, as before.

  **What to re-check**, for any array whose label equals its id:
  - **Stored plans** saved from a suggestion. 2.4.1 imports a stored plan exactly as before,
    so a plan that maps "Phones 1 Number" to `phones.1.number` still drops the last column.
    Open it in the mapper and save it again.
  - **Records already imported** through such a plan. They may be missing the last numbered
    item, and, for arrays with more than one child, have each item's fields split across
    neighbouring items. Re-importing the original sheet with a corrected plan restores them.

### Upgrading
- Upgrade the four packages together. They share a version train, so the internal ranges are
  now `^2.4.1`.

## [2.4.0]

Machine-readable problem codes. Every `ConfigProblem` that `validateConfig` and
`validateMappingPlan` emit now carries a stable `code`, so a UI, a test or a CI gate can tell
one problem from another without matching message text. Additive only: no check was added or
removed, no level changed, and every message is unchanged except the one correction below.

### Upgrading
- **Upgrade the four packages together.** They share a version train, so the server, renderer
  and builder require core `^2.4.0`. No code change is needed: `code` is optional on the
  `ConfigProblem` type, so code that builds its own problems still compiles.
- **Compare codes, never messages.** Codes are stable identifiers: once shipped, a code keeps its
  meaning, and a check that changes meaning gets a new one. Messages are written for people and
  may be reworded in any release.
- **A 2.4 browser against a 2.3 server logs the usual engine-version warning,** because the
  check compares major.minor. Nothing else differs: a 2.3 server's `planProblems` simply arrive
  without codes.

### Added
- **`ConfigProblem.code`**, set on every problem Dynamic Entity emits, and carried in
  `planProblems` on the wire.
- **`CONFIG_PROBLEM_CODES`** (55 codes, from `validateConfig`) and **`PLAN_PROBLEM_CODES`** (6, from
  `validateMappingPlan`), exported as `const` arrays, with the derived `ConfigProblemCode`,
  `PlanProblemCode` and `ProblemCode` types. They follow the `RULE_OPERATORS` pattern, so the
  type and the list cannot drift.
  - `CONFIG_*` is Dynamic Entity's namespace, and `PLAN_*` the spreadsheet importer's. The plan
    codes are the names from the importer's spec that a check here actually produces:
    `PLAN_SHAPE`, `PLAN_TARGET_MISMATCH`, `PLAN_LEGACY_REF`, `PLAN_UNKNOWN_REF`,
    `PLAN_DUPLICATE_REF`, `PLAN_SOURCE`.
  - Which check emits which code is listed in `docs/de-2.4-problem-codes.md`.
- Some checks that read alike now say which one they are. For example, a field's and a tab's
  "children must be an array" are `CONFIG_CHILDREN_NOT_ARRAY` and `CONFIG_TAB_LIST_NOT_ARRAY`.

### Changed
- **The 2.2 legacy-ref alias stays through 3.x and is removed in 4.0, not 3.0.** The [2.3.0]
  notes below said 3.0, and so did the plan warning (`PLAN_LEGACY_REF`): both now say 4.0. That
  warning's message is the one message this release changes. A stored plan that names a moved
  container by its 2.2 address keeps importing, with the warning, until then.

## [2.3.1]

Two places where an import on the server, an import in the browser and a record saved by the
form did not agree. Both are behaviour changes; the persisted `MappingPlan` shape is
unchanged.

### Upgrading
- **Every package needs core 2.3.1.** The renderer saves records through core's new
  `placeTabFields`, so the internal ranges are now `^2.3.1`.
- **Deploy the server along with the browser packages.** A 2.3.0 server keeps splitting a
  comma-heavy `.tsv` on commas, and keeps writing moved containers at their override only.

### Fixed
- **`.tsv` uploads to the server now split on tabs.** The server chose the separator from the
  header line alone, so a `.tsv` whose header held more commas than tabs (`Name`, a tab, `Note, if any`)
  was split on commas into the wrong columns, and nothing was suggested. The browser always
  read `.tsv` by tabs, and 2.3.0 promised exactly that. Now, once the bytes have said the file
  is text, a name ending in `.tsv` fixes the separator as a tab on the server too. The
  filename still never decides the format: a workbook named `.tsv` is read as a workbook.
- **Imported records now also carry moved tab-level arrays and groups at their original
  position, matching saved records.** The form saves a tab-level field at its position *and*
  at its `refererField`. Import wrote a moved container only at its override, so
  `record.<tab>.<arrayId>` was missing (or `[]` in a `flatData` tab) on an imported record
  while a saved one held the rows. Imported records now hold them in both places. The same
  goes for a tab-level leaf with an authored `refererField`, which the form also saved in both
  places. Code that read only the override sees no difference; code that read the position
  now finds the value there.

### Added
- `placeTabFields(record, tab, values, config?)` in core writes a tab's own fields at their
  position and at each `refererField`. `extractRecord` and `applyMapping` both use it, so the
  form and import cannot place a field differently again.

## [2.3.0]

Import fixes ahead of extracting the import engine, plus fixes found by the end-to-end
coverage work: `validateConfig` catches rules and `required` keys the runtime silently
ignored, a rule-hidden tab no longer blocks Save, and the builder can edit fields inside a
`group`. The persisted `MappingPlan` shape is unchanged, and every API change is additive.

### Upgrading
- **`validateConfig({ rules })` and `dynamic-entity validate --rules` now fail on a rule the
  engine cannot apply.** An unknown operator (`EQUALS`, `GREATER_THAN`), an unknown
  `action.type`, a target type other than `field` or `tab`, and `compareType: 'field'` without a
  `compareToField` are errors. Each of those rules was already dead at runtime, so fixing the
  config changes behaviour only in that the rule starts to fire. A rule with no targets is a
  warning.
- **`validateConfig` reports `required` set on a field instead of under `validators`.** Nothing
  reads a field-level `required`, so such a field was optional everywhere. Move it to
  `validators.required`. The field is then required in the form and in import, which can
  refuse records and rows that used to pass.
- **Every package needs core 2.3.** The server and the renderer import core's new helpers, so
  their peer ranges are now `^2.3.0`.
- **A 2.3 browser against a 2.2 server works, and logs an engine-version warning.** That
  warning is expected until both are upgraded, and is not a refusal. Until then the old server
  sizes previews for three array rows and reads only comma CSV. Deploy the server first.
- **`validateConfig` may report a new error** on a config that puts an authored `refererField`
  on a field inside an `array`. Refs the builder stamped are never flagged.
- **Some rows that 2.2 rejected now import**, because rules addressed by `[ref]` now apply.
  Each of them is a row the form would have saved.
- **Stored plans that reference moved containers** produce a warning and keep importing. Save
  them again before 4.0.

### Fixed
- **A tab hidden by a rule no longer blocks Save.** The form took hidden *fields* out of
  validity but not the fields of a hidden *tab*. A required field on a rule-hidden tab kept the
  form invalid, and the error summary lists only visible tabs, so Save did nothing and said
  nothing. A tab that does not render now relaxes every field it owns, sub-tabs and group
  children included. This applies both to a rule-hidden tab and to `visibility: false` with no
  rule showing it. Import already behaved this way.
- **Fields inside a `group` can be edited in the builder.** The store resolved a field only
  among each tab's own fields and never inside a container. So a group child's row could be
  clicked and highlighted, but the inspector stayed empty and its rules were not listed.
  Remove, duplicate, move and every property setter also did nothing for it. A group child
  now resolves like any other field. It moves only among its siblings, and its duplicate lands
  beside it in the same group.
- **Builder rows show their field name on a phone.** Below 560px a top-level row's name
  collapsed to zero width, leaving only the type badge and id, and the selected row's buttons
  overlapped the badge. The buttons now always take a line of their own, as intended.
- **Required fields in the demo's `patientIntake` and `itAssets` configs are now required.**
  Fifteen fields set `required: true` on the field rather than under `validators`.
- **A typo'd rule operator no longer validates clean.** `evaluateCondition` returns `false` for
  an operator it has no case for, so a misspelling disabled its rule without a word. The error
  suggests the operator that was probably meant (`EQUALS` → `EQUAL`, `GREATER_THAN` →
  `MORE_THAN`). New `RULE_OPERATORS` and `RULE_ACTION_TYPES` export the vocabulary the check
  uses, and `RuleOperator` / `RuleActionType` are derived from them, so the type and the check
  cannot drift.
- **The two rules in `test_data.json`'s `complexFullTest` now fire.** Both used a misspelt
  operator, and the info rule had no target. A test now validates every config the repository
  ships, rules included, so a typo fails `npm test`.
- **A `group` or `array` moved by `refererField` now imports where the form reads it.** The
  renderer moves a tab-level container's whole value to its override, but import built its
  children's addresses from ids. A moved array was therefore not unrolled at all
  (`phones.number`), and a moved group's children landed at their old position. Children are
  now addressed under the override (`contact.phones.0.number`), and a moved array is always an
  array at the override. Column headings are unchanged. New `collectFieldRefs` returns each
  field's record address, and `LeafTarget` gains `recordScope`.
- **Plans saved against 2.2 keep working.** A 2.2 ref for a moved container's child resolves to
  its new address with a plan warning. An un-indexed child of a moved array resolves to slot 0.
  The alias will be removed in 4.0, so save the plan again to update it.
- **Import now applies rules the way the form does.** Rules the builder writes name fields as
  `[tab.field]` refs, but import evaluated rules per tab against values keyed only by bare id.
  So a ref trigger never matched and a ref target was never hidden, and a required field the form
  hid still rejected the row. Import now evaluates every rule against the form's flat value map
  (bare id and `[ref]`), with the form's precedence:
  - a hide beats a show, and a show beats `showWhen` or `visibility: false`;
  - a hidden container hides its children;
  - a hidden tab relaxes every field it owns, including sub-tabs and group children.

  `showWhen` keys written as refs also resolve. **Some rows that 2.2 rejected now import**, and
  every one of them is a row the form would save. New `flattenFieldValues` and `namesOfField`
  in core; the form's `flattenValues` now uses them.

- **The mapper no longer drops plan entries.** Opening a stored plan and changing any selection
  used to emit only the fields the mapper had rows for. Fixed values (`constant`) and rows past
  the third slot were silently lost. Now every incoming entry survives, in its own position and
  exactly as it arrived, until the user changes or removes it:
  - a fixed value appears as its own choice in the field's select;
  - an entry for a field the config no longer has is listed under "Mapped to fields this form no
    longer has" with a Remove button. The import still refuses the plan until it is removed.
- **The wizard offers as many array rows as the sheet needs.** The mapper, the local preview and
  the server's `previewSheet` all used to derive three rows per repeating field, so a sheet
  with `Phone 4` could not be mapped through the UI. They now size from the new
  `arrayBoundFor(headers, config, plan?)`: the highest row any header names, the highest row
  the plan maps, and never fewer than 3. The mapper also has an "Add a … row" button per
  repeating field. `ImportPreview`, `SheetPreview` and `ImportPreviewResponse` gain
  `arrayBound`. It is optional on the Angular and wire types, and `HttpImportTransport` treats it
  as 3 when a pre-2.3 server leaves it out.

- **TSV and semicolon CSV are read in their own columns.** Core's CSV reader only split on
  commas. The browser accepted `.tsv` and then read each line as a single column, and Excel's
  semicolon CSV failed the same way in the browser and on the server. The separator is now
  detected from the header line (`detectDelimiter`): `,`, `;` or tab, counted outside quotes,
  with a tie or a one-column header reading as `,`. `.tsv` always means tab. On the server only
  the header line is held (bounded) before streaming starts. `createCsvReader` and `parseCsv`
  take `{ delimiter }`, `SheetData` reports `delimiter`, and the previews carry it so the wizard
  can say how the file was split. The demo's TSV-only `demoSheetParser` is gone.
- **A semicolon file is read with a decimal comma.** Once those files parse, `1,500` in one would
  otherwise import as 1500, when it means 1.5. `CoerceOptions.decimal` (`'.' | ','`) selects
  the convention. The server, the local transport and the preview dry-run all default it from
  the delimiter through `decimalMarkFor`, so preview and commit agree. Comma-separated files
  behave exactly as before.

- **Typed cells reach the browser importer.** `SheetParser` returned `SheetData`, whose rows are
  `string[][]`, so a browser `.xlsx` parser could only hand over text, and a workbook imported in
  the tab could differ from the same file imported on the server. It now returns the new
  `SheetGrid` (`rows: unknown[][]`). A 2.2 parser still compiles, because `SheetData` is a
  `SheetGrid`. Code that *calls* a `SheetParser` now gets `unknown[][]`. Samples render through
  the new core `cellText` (the server's `sampleText`, moved), so a midnight-UTC `Date` previews
  as `YYYY-MM-DD`. The server keeps `sampleText` as an alias.
- **The documented SheetJS example imported dates a day early east of Greenwich, and as serial
  numbers everywhere.** Checked against SheetJS 0.20.3, it needs `cellDates: true` (or date
  cells arrive as numbers) and `UTC: true` (or they arrive at local midnight). The example now
  has both, and points at SheetJS's CDN, because the npm `xlsx` package stopped at a vulnerable
  0.18.5.

- **A `.docx` or plain `.zip` is named as the wrong kind of file.** Any zip passes the `PK`
  sniff, so these reached the workbook reader and failed as a `MALFORMED_FILE` workbook with no
  worksheet. An archive with no `xl/workbook.xml` is now `UNSUPPORTED_FORMAT` (415): "a zip
  archive that is not an Excel workbook". It is still refused before exceljs is constructed.

- **`@import 'ngx-dynamic-entity/styles.css'` resolves.** The README has given this line since
  the stylesheet shipped, but ng-packagr's `exports` map listed only the entry point, so the
  import failed in every consumer build. The workspace never noticed because it resolves the
  package through a symlink to the source folder. The published manifest now exports
  `./styles.css`, and `verify-consumer.mjs` resolves it from a packed tarball.

### Deprecated
- `ApplyMappingOptions.maxArrayRows`. It has had no effect since 2.1, because the plan decides
  how far its array rows reach. It will be removed in 3.0.

### Added
- **Numbered array headers are recognised.** `suggestMapping` now matches the spellings
  customer sheets use for a row of a repeating field: `Phone 2 Number`, `phone_2_number`,
  `PhoneNumber2`, `Number (2)`, and a bare `Phone 2` for an array with one child. These matches
  are `guess`es. A spelling that more than one field answers to (`Number 1` when phones and
  faxes both have a `number`) matches neither. Before this, array columns only matched their ref
  or the generated heading. `ImportColumn` gains `arrayRef` and `arrayLabel`.
- `validateConfig` rejects an authored `refererField` on a field inside an array, because it
  cannot say which row it means. It warns about an override on a container that is not directly
  on a tab, which the form ignores. A ref the builder stamped (the field's own position) is never
  flagged.

## [2.2.0]

### Added
- **Six field types: `url`, `phone`, `slider`, `rating`, `color` and `tags`**, bringing the
  built-in set to 27. Each has a renderer component (`UrlFieldComponent`,
  `PhoneFieldComponent`, `SliderFieldComponent`, `RatingFieldComponent`,
  `ColorFieldComponent`, `TagsFieldComponent`), a catalogue entry the builder's palette offers,
  and spreadsheet import support.
  - `url` / `phone` store text as typed. New opt-in flag validators `validators.url` (absolute
    `http:`/`https:` with a host) and `validators.phone` (7–15 digits, common separators, optional
    leading `+`) are applied by the form, by `validateImportedRecord`, and may be named from
    `validators.custom` as `'url'` / `'phone'`. A read-only `url` renders a link only for an
    `http(s)` value, so a stored `javascript:` URL is never clickable.
  - `slider` stores a number. Its track is `validators.min`–`validators.max` (0–100 when absent)
    in steps of the new `NestedFieldConfig.step` (default 1). An untouched slider says so rather
    than presenting its midpoint as a value.
  - `rating` stores a whole number from 1 to `validators.max` (default 5, at most 10), built from
    native radio inputs so it is keyboard- and screen-reader-operable.
  - `color` stores lowercase `#rrggbb`. An import accepts `#rgb`, `rrggbb` and either case.
  - `tags` stores `string[]`. Enter, comma or semicolon adds a tag; Backspace in an empty box
    removes the last; pasted lists are split. `minLength`/`maxLength` count tags, and their
    messages say so (`minItems` / `maxItems` in `validationMessages`).
- `@dynamic-entity/core` exports the shared value helpers the form and the import both use:
  `isValidUrl`, `isValidPhone`, `normalizeHexColor`, `normalizeTags`, `ratingScale`,
  `sliderBounds` and `MAX_RATING_SCALE`. The renderer exports `urlValidator` and
  `phoneValidator`.
- UI text keys `ratingValue`, `clearValue`, `addTagPlaceholder` and `removeTag`; builder text
  keys `sliderStep` and `sliderStepHint`.
- `validateConfig` checks a `slider`/`rating` default is a number, a `color` default is
  `#rrggbb`, a `tags` default is a string array, `step` is positive, and a slider's `max` is
  above its `min`.

### Changed
- `validateImportedRecord` applies `minLength`/`maxLength` to array values as Angular does, so
  a `multiSelect` or `tags` cell with too many items is refused at import rather than at save.

### Migration
- A config that already registers its **own** field type named `url`, `phone`, `slider`,
  `rating`, `color` or `tags` keeps working: `provideFieldTypes` registered after
  `provideBuiltInFieldTypes()` still wins, and `registerFieldType` still replaces the catalogue
  entry. Rename it if you want the built-in as well. The demo's custom example type, formerly
  `rating`, is now `nps` for that reason.

---

## [2.1.1]

### Fixed
- **Path-addressed rules inside groups read the wrong field.** The renderer's rule value map
  looked controls up by bare id, so with `city` inside two groups both `[personal.home.city]`
  and `[work.office.city]` carried whichever control was found first. Controls are now found
  by path (`FormStructureService.controlAt` / `flattenValues`).
- **`patchOnTrue` patched across scopes.** A bare `from`/`to` now resolves to a sibling in the
  trigger's own scope before falling back to a form-wide lookup, and the trigger is read by
  its ref.
- **Ordering operators treated empty values as `0`.** `LESS_THAN` and friends no longer match
  `''`, `null`, `[]` or booleans, so a rule such as "amount < 100" does not fire on a blank
  field — in the form or in a server import. A rule meant to fire on an empty field should
  use `IS_EMPTY`.
- **Security (low): the import router resolved `Object.prototype` keys as entities.** With
  `configs` given as a map, `/import/constructor`, `/import/__proto__` and similar resolved to a
  built-in instead of 404ing, and ran preview or import against it. No records could reach
  `onImport` (a built-in has no importable columns), but it bypassed the unknown-entity 404.
  Config and rules maps are now read by own property only.
- **Date operators depended on the host timezone.** A bare `YYYY-MM-DD` is now read as local
  midnight, like a `YYYY-MM-DDTHH:mm` datetime, and an empty date is no longer the epoch.
- **Builder empty-canvas icon failed WCAG AA contrast** (about 1.5:1). It now uses the builder's
  muted text colour.

### Changed
- Development tooling only — nothing below changes a published API. Lint moved to ESLint 10
  with a flat `eslint.config.mjs` (typescript-eslint 8, angular-eslint 21). `@dynamic-entity/core`
  and `@dynamic-entity/server` run Jest 30. The workspace resolves Angular 21.2.24 across every
  `@angular/*` package, and `turbo` is pinned rather than `latest`.
- `BuilderStore`'s undo/redo lives in an internal `BuilderHistory`; behaviour is unchanged.

---

## [2.1.0]

### Added
- **Interactive Rule & Dependency Graph (`ngx-rule-dependency-graph`)**:
  - Visual dependency graph dialog in the Form Builder mapping reactive triggers, condition targets, and rule actions across tabs and fields.
  - Node navigation with 1-click jump to select and edit any target field directly in the canvas and inspector.
- **Regex Validation Pattern Playground**:
  - Live interactive regex testing playground embedded in the Field Inspector's validation section.
  - Real-time pattern evaluation with dynamic status chips (`matches`, `does not match`, `invalid regex syntax`).
  - Pre-packaged regex presets (`Alpha`, `Alphanumeric`, `Digits`, `Postal Code`, `Phone`, `Slug`).
- **Enterprise Industry Templates**:
  - New production-grade demo schemas: `Insurance Claims`, `Patient Intake & Clinical Triage`, and `IT Asset & Fleet Lifecycle`.
  - Comprehensive automated E2E test coverage and visual regression baselines for all new configurations.

### Changed
- **Form Builder Section Discovery**:
  - Expanded all inspector sections by default (`Display`, `Visibility`, `Automation`, `Rules`, `Dependencies`, and `Reference`), providing authors immediate access to advanced configurations without requiring manual unfolding, while preserving collapse-on-click functionality.

---

## [2.0.2]

### Added
- **Dark Mode Theme Switcher (`Light` / `Dark` / `Auto`)**: Dynamic OS theme sync via `prefers-color-scheme: dark` media query listeners and `localStorage` persistence (`demo-theme`). Added curated dark theme palette tokens for `.ngx-form` and `.ngx-record-editor`.
- **Live JSON Schema & Record Data Inspector**: Integrated slide-over drawer in the demo app with real-time formatted preview of `EntityFormConfig` and current `VersionedRecord` data, 1-click clipboard copy with animated state feedback, and entity-specific `.json` file download.

### Fixed
- **WCAG AA Color Contrast**: Adjusted dark mode token pairings (`--ngx-color-accent: #818cf8; --ngx-color-accent-text: #090d16;`) to guarantee >= 6:1 contrast ratio across buttons, active tab headings, and navigation links.
- **Form Builder Canvas Theme Isolation**: Preserved light palette on the Angular Material builder canvas and live form preview, preventing dark theme text bleed on white surfaces and passing automated light/dark contrast audit sweeps with 0 violations.

---

## [2.0.1]

### Fixed
- **Record View, Data Only View & Form View Alignment**: Unified layout under the standard 12-column CSS Grid. Removed the `.ngx-form--readonly` auto-fit grid override that clashed with inline `grid-column: span` definitions, restoring symmetrical 50%/50% two-column layouts across all presentation modes.
- **Readonly Email Field Underline**: Prevented empty/null email fields from rendering an active `<a href="mailto:null">` link, eliminating the double-line artifact over the field baseline.
- **Field Component Block Display**: Added `:host { display: block; width: 100%; min-width: 0; }` to `DynamicFieldComponent` and `width: 100%;` to `.ngx-field` so all controls expand cleanly within their assigned grid tracks.
- **Radio & Month-Year Field Deserialization**: Fixed month/year dropdown option selection bindings and radio button comparison against deserialized records.

### Added
- **Visual Regression Test Suite**: Automated Playwright snapshot testing across Form, Record View, Data Only, List View, Form Builder, and Spreadsheet Import wizard modes.
- **Automated Performance Benchmarks**: Benchmark suite measuring rule evaluation (>440k ops/s), schema validation (>9k configs/s), record migration (>11M records/s), and streaming CSV parsing (>2k ops/s).
- **SSR Hygiene & Safety Gates**: Static AST check ensuring zero browser-specific global leaks across all 54 renderer source files and 21 field types, plus verification in both Zone.js and zoneless modes.

---

## [2.0.0]

The rules engine — the feature the README leads with — was the least finished part of the
system, and the docs described behaviour the code did not have. This release makes the
documented behaviour real, makes nested fields first-class everywhere, gives options an
identity independent of their text, and puts CI gates under the two headline claims that
nothing tested.

### Breaking changes

Read these first. Most configs need no edit; the first one changes what a running
application does.

- **Per-section save now enforces rules.** `filterRulesForTab` compared bare ids against a
  tab's *top-level* fields only, while the builder writes bracketed refs (`[personal.city]`)
  — so for every builder-authored config it matched **zero** rules, and
  `DynamicRecordFormComponent.saveSection()` applied no rule validation at all. It now
  resolves both spellings and reaches every field a tab owns, at any depth. **A section save
  that succeeded yesterday can be refused today**, by a `validation` rule that was always
  meant to apply. This is the highest-blast-radius change in the release: check your rules
  before upgrading a deployment that uses per-tab save.
- **Rule operators no longer coerce across types.** `EQUAL`, `NOT_EQUAL`, `CONTAINS`,
  `NOT_CONTAINS`, `IN`, `NOT_IN` and `VALUE_CHANGED` use a new `valuesEqual` instead of
  `valuesMatch`. `0` no longer equals `'0'`, `false` no longer equals `'false'`, and two
  options spelled alike in *different* languages no longer match. An option still matches the
  text that names it in any of its languages, which is how the builder's condition editor
  authors one, so ordinary rules are unaffected. `valuesMatch` is unchanged and stays where
  leniency is the feature — display, the choice components' `compareFn`, import coercion,
  lookup-list integrity, entity-reference selection.
- **`VALUE_CHANGED` fires differently.** It compared with `!==`, so every object-valued field
  — which is every choice field — read as changed on every evaluation, and a field the record
  had no value for could never fire at all. It now compares by value and treats filling in an
  empty field as a change.
- **`NOT_IN` against a non-array is now `true`.** It was `false`, so `IN` and `NOT_IN` against
  the same malformed target were both false and a rule and its negation could not partition
  anything.
- **`visibility: true` is no longer a no-op.** A rule that shows now overrides static hiding
  (`visibility: false`, an unmet `showWhen`). An explicit hide still beats a show, in either
  order. A config that used `value: true` expecting nothing to happen will now show fields.
- **`RuleEvaluationResult` gained `shownFields` and `shownTabs`.** Anything constructing one
  by hand must add them.
- **`getOptionStoredValue` is removed.** It was an exported identity function whose two
  branches returned their argument unchanged. Pass the option itself.
- **`@dynamic-entity/core` no longer exports the CLI.** `runValidateCli` and `ValidateCliIo`
  moved to the `@dynamic-entity/core/cli` subpath, so importing the library in a browser
  cannot pull in argv parsing. The `dynamic-entity` bin is unchanged; its wrapper is
  `bin.mjs` now, because `cli.mjs` is the subpath bundle. The cost of the split, stated: the
  subpath re-bundles the validator rather than sharing a chunk with the root, so the
  published tarball carries about 30 kB of duplicated code. The point was to keep it out of
  a browser bundle, and it is.
- **Both root barrels are now explicit.** `export *` made every helper semver surface the
  moment it was written. Dropped from `@dynamic-entity/core`: `compactArrays`, `getByPath`,
  `arrayBoundOf`, `parseArrayHeader`, `formatArrayHeader`, `MAX_ARRAY_BOUND` — import-engine
  plumbing with no external consumer and no documentation. `@dynamic-entity/server` still
  exports everything it did; each name is simply listed now.
- **New `validateConfig` errors.** A config that passed before can fail now: an unparseable
  `validators.pattern`, `min` above `max`, `minLength` above `maxLength`, a `defaultValue` a
  `number`/`boolean` field cannot hold, a field or tab id that is a reserved object key
  (`__proto__`, `constructor`, `prototype`), a rule missing `conditions`/`targets`/`action`,
  an option key starting with `$` other than `$key`, and a duplicate `$key`. These describe
  configs that already misbehaved at runtime.
- **Peer ranges move to `^2.0.0`** between the four packages.
- **Supported versions collapse to a policy**: 2.0.x supported, 1.x security fixes only.

### Fixed

- **A malformed rule no longer takes down the form.** `evaluateFormRules` called
  `rule.conditions.every` unguarded, so a rule authored without conditions threw from inside
  change detection. Such a rule is now skipped and reported through a new
  `onProblem` callback; the renderer turns that into one dev-mode warning per problem.
  `validateConfig` reports the same shapes — the loop there used `rule.conditions?.forEach`,
  which validated clean for exactly the shape that crashed.
- **A rule can reach a nested field.** `filterRulesForTab` never walked `group`/`array`
  children or sub-tabs. A new `fieldsUnderTab` in `field-scopes.ts` is the single walk both
  it and `collectFieldScopes` use.
- **A required field inside a `group`, hidden by a rule, no longer pins `form.invalid`
  forever.** `syncHiddenFieldState` walked a tab's own fields only — the exact bug its own
  docblock said it fixed. It and the render filter now share one predicate over
  `collectFieldScopes`, and a container's children are skipped once the container is hidden
  so a child's `enable()` cannot fight its parent.
- **Hiding a field no longer disables its namesake on another tab.** Controls were resolved
  by bare id with no tab, falling through to a first-match search of the whole form. They are
  addressed by path now.
- **"Jump to the first invalid field" finds a nested one**, and the error summary names the
  offending child rather than the `group` containing it.
- **An `autoPatch` target inside a `group` or on a sub-tab now resolves.** It matched a tab's
  top-level fields only and silently copied nothing otherwise.
- **`validators.pattern` is checked.** An unparseable one was silently skipped server-side and
  **threw** client-side while the control was built, taking the whole form with it. It is a
  `validateConfig` error, and at runtime the field degrades to no format check with a warning.
- **An unresolved named validator says so.** `validators.custom` / `customAsync` naming
  something unregistered was dropped in silence — for an async uniqueness check, a duplicate
  saved with nothing anywhere having said so.
- **A field named `__proto__` is reported.** It passed `ID_PATTERN` and then every path guard
  refused to read or write it: a field that rendered, accepted input, and could never hold a
  value.
- **SECURITY.md's prototype claim is now true without qualification.** `applyAutoPatch` and
  `applyPatchOnTrue` wrote config-supplied keys into a fresh object unguarded. Nothing
  propagated, because `Object.entries` skips `__proto__` at the call site — but an invariant
  that holds because of a caller's choice of iterator is not one. Both skip such a mapping,
  `validateConfig` reports it, and `fuzz.spec.ts` covers it.
- **A field rename follows the rules that named it by path.** `renameField` repointed rules
  matching a *bare id* only, while the builder authors them by path — so renaming a field
  orphaned every rule the builder itself had written, leaving it pointing at a path nothing
  resolved to. A path's last segment is the field id, which is what makes the repoint exact:
  renaming `city` rewrites `[status.city]` and leaves `[status.statusCode]` alone.
- **`resolveLabel` cannot return a slug.** Its last fallback was `Object.values(...).find(Boolean)`,
  which for a keyed option authored in a language the caller does not have would have returned
  the `$key`.
- **Undo history is bounded.** The builder kept every step for the life of the session; it now
  caps at 200 and drops the oldest.
- **A markdown field no longer re-parses on every change-detection pass.** `rendered()` is
  called from the template, so the consumer's parser ran over the whole document on every pass
  of every markdown field. Memoised on the source.
- **`warnedAmbiguousIds` is per form, not per process.** It was `private static`: under SSR it
  accumulated for the life of the server, and the first render of a config silenced the
  warning for every request after it.
- **`tsc --noEmit -p tsconfig.spec.json` checked zero files** in both Angular packages. The
  base config excludes `src/**/*.spec.ts` and `exclude` is inherited, so the spec config
  included the specs and then excluded every one of them. Fixing it surfaced 27 type errors in
  specs that had never been checked — including two Jasmine matchers (`toBeTrue`,
  `toBeFalse`) that jest does not have, so those assertions were dead.
- **`verify-consumer.mjs` matched tarballs by filename prefix**, disambiguating
  `ngx-dynamic-entity` from `ngx-dynamic-entity-builder` with the leading digit of the version
  (`ngx-dynamic-entity-1`). It matched nothing at 2.0.0. Keyed by name and version now.

### Added

- **Stable option identity.** `DropdownOption` gains a reserved `$key`. When both sides of a
  comparison carry one the key decides and the text is display only, so renaming an option no
  longer orphans records; when either lacks one, matching is exactly what 1.x did. The builder
  mints a key on option create and never rewrites it on rename, shows it read-only in the
  inspector, and offers **Assign stable keys** for an existing config. `normalizeLookupValues`
  projects a list value's `code ?? _id`. `optionKeyMigration(config)` attaches keys to stored
  records, reaching choice values inside `group`s and in every row of an `array`. Every read
  of an option's translations routes through a new `languageEntries`, so the key is never
  mistaken for a language. See the README's *Option identity*.
- **`valuesEqual`, `optionKeyOf`, `languageEntries`, `OPTION_KEY`, `UNSAFE_PATH_KEYS`,
  `fieldsUnderTab`, `applyOptionKeys`, `optionKeyMigration`** are exported from core.
- **`validateConfig` takes `knownValidators`**, and the CLI takes `--validators a,b`.
- **`evaluateFormRules` takes an options object** with `onProblem`.
- **A tree-shaking CI gate.** `verify-consumer.mjs --size` builds a real consumer application
  twice — three field types registered, then all of them — and asserts a ceiling on each plus
  a minimum gap between them. "An app that uses three field types pays for three" previously
  rested entirely on a bundler eliding one unused exported function in a module that
  statically references all 21 components, and nothing tested it. Measured on Angular 20:
  **245 kB against 327 kB.** Wired into `ci.yml` as its own job.
- **Type-aware ESLint.** `parserOptions.project` across every package, with
  `@typescript-eslint/no-floating-promises` and `no-misused-promises`, plus `@angular-eslint`
  for components and templates. `no-unnecessary-condition` is deliberately left off, and the
  config says why: this codebase guards typed-but-untrusted config data on purpose, and that
  rule flags exactly those guards.
- **The builder can hand its rules to a host.** `EntityBuilderComponent` gained `[rules]` and
  `(rulesChange)`, and `BuilderStore.load` now takes the rules that belong with the config so
  the pair arrives as one snapshot — a builder is not undoable back past the act of opening
  it. It provides `BuilderStore` itself and emitted only an `EntityFormConfig`,
  so a rule authored in the builder **could not leave the component**: loading a config for
  editing dropped every rule already on it, and there was no supported way to persist a new
  one — which made per-section rule validation unreachable for anyone using the builder as
  shipped. The demo now stores rules beside each config, so the round trip has end-to-end
  coverage instead of being a manual step.
- **`FormStructureService`** — config ⇄ `FormGroup`, extracted from `DynamicFormComponent` and
  testable without a TestBed. Rule *interpretation* moved into `RulesEvaluationService`, which
  was a two-method passthrough: visibility precedence and the hidden-state sync now have one
  owner, because the bug above was two methods forty lines apart disagreeing about what
  "every field" meant. The component's public API is unchanged and delegates.

### Documentation

- A **Rules** section: how to name a field (bare id or `[path]`, never a bare dotted string),
  the visibility precedence, what `priority` does and in which direction, what happens to a
  malformed rule, and how a host round-trips rules through the builder.
- The builder README documents `[rules]` / `(rulesChange)`, and says plainly that saving the
  config alone drops what the user just authored.
- An **Option identity** section with the migration sequence.
- The server README qualifies "peak memory is a function of `batchSize`": exact for CSV, while
  for xlsx `guardZip` holds the rebuilt archive — compressed, bounded by `maxBytes` — before
  exceljs is constructed. `xlsx-source.ts` already said so in its own header.
- `provide-field-types.ts`, `field-registry.service.ts` and `field-dom-id.ts` said "nineteen"
  and "all 19"; there are 21.
- The `phase0`…`phase8` e2e specs are renamed to what they assert, and the demo now binds
  `[rules]` on both form components so the two behaviours only a round trip can show — a rule
  that *shows* a statically hidden field, and a per-section save a rule on a field inside a
  `group` refuses — have end-to-end coverage.

---

### Also in this release

The import work that had accumulated since 1.14.0 and was never published on its own. No
published API changes of its own: the import feature gained the coverage its shipped surface
always implied, and the half of it a person could not reach became reachable.

#### Added

- **`templateFormat` is reachable from the demo.** The wizard's `[templateFormat]` input
  shipped in 1.14.0 and the demo never set it, so `write-template.ts` — the xlsx writer —
  could not be exercised by anyone browsing the demo, and `LocalImportTransport`'s deliberate
  refusal of `xlsx` could not be seen. The import page now has a CSV/Excel picker, and
  `EXTENDING.md` documents the input and why binding it unconditionally is safe.
- **The import matrix runs over every config the repository ships.** Every automated import
  test used one or two hand-written configs covering five field types; `test_data.json` carries
  seven configs spanning sixteen, with pattern validators, bounded numbers, a repeating array,
  `file`/`image` columns a sheet cannot carry, and a `listName` that resolves against a lookup
  list. Per config, the generated template's own headers must map back **exactly**, and one
  synthesised row must produce an identical record three ways — `applyMapping` directly, the
  same row as CSV through `runImport`, and the same row as a **typed** workbook. The third is
  the only path that reaches `coerceTypedCell`, which exists because `String(date)` renders
  local time.
- **`config-rows.fixtures.ts`** derives a valid row from an `ImportColumn`, so a config added
  tomorrow is covered by the tests that already exist. It **throws** rather than blanking a
  field whose `pattern` no candidate satisfies — a synthesiser that quietly blanked a required
  field would turn every failure in the matrix into a pass, which is what the prototype did.
- **Stress at width.** `insuranceClaims` — thirty-five columns, four nesting levels — at 50,000
  rows as CSV and as xlsx, with backpressure and exact failure counts asserted at that scale.
  The collected-heap bound is set to discriminate rather than to be comfortable: 2.7 MB as
  written, 163 MB with the per-batch flush removed, bound at 16 MB.
- **Nine entities through a browser**, both transports — the picker's whole list, where the
  E2E suite previously drove two of the narrowest. Plus a twenty-thousand-row upload through
  the wizard and the real server, which is the only place the "the tab never holds the file"
  claim is made in a tab.

#### Changed

- **`check-timezones.mjs` sweeps the server's config matrix too.** The gate watched the string
  path in `core` and nothing else, so the typed path — a `Date` out of a workbook — had never
  run outside UTC. Verified to discriminate: reverting `coerceTypedCell` to local getters fails
  the new suite under `America/Los_Angeles`.
- **The demo's four TypeScript configs are JSON, and the import server serves them.** It used
  to serve five of the nine entities and 404 the rest, because the app overrode four with
  richer schemas and serving a *second copy* would have handed the browser one config and the
  server another. They now live in `src/app/mock/configs/`, read by both halves, so there is
  one source and nothing left to diverge. The E2E server leg covers nine entities instead of
  five — `employees`, whose repeating array becomes numbered columns, and `extensions`, whose
  `file` column a sheet cannot carry, had never run server-side at all.
- **The import wizard's dependency surface is smaller and documented.** 26 advisories down to
  8, with the critical and all twelve highs taken. What remains is accepted with a reason in
  `SECURITY.md` rather than left silent — chiefly `uuid` via `exceljs`, whose advisory covers
  `v3`/`v5`/`v6` with a `buf` argument while `exceljs` calls `v4()` with none. npm's suggested
  remedy is a *downgrade* to a version predating the dependency, and is not taken. Three of the
  four published packages declare no runtime dependencies at all, which is the number that
  actually matters to a consumer and is now a table in `SECURITY.md`.

#### Fixed

- **`LocalStore.createRecords`, in the demo.** Saving imported records one at a time re-read
  and re-serialised the whole table per record — O(n²), and the reason a 1,200-row in-browser
  import took 13.2s against the server's 3.6s for the same file. It also closes an id collision
  only a bulk insert could expose: `_id` was `${entity}_${Date.now()}`, so a thousand records
  written inside one millisecond all got the same one.
- **Two flaky builder E2E specs, root-caused.** One measured `boundingBox()` through the
  shell's 250ms `grid-template-columns` transition with no wait at all — a sound assertion
  taken too early, so it failed on whichever machine was slower. The other was the dev server
  live-reloading mid-test and detaching the element under the cursor; `ng serve` now runs with
  `--live-reload false`, since nothing in a test run edits application source.
- **README snippets that never compiled.** The import section's two examples were a bare class
  method (a syntax error) and a call naming three undeclared identifiers. CI compiles every
  documented snippet and had been red since they landed.

#### Internal

- **`check-lockfile-platforms.mjs`**, first in `npm run lint`. A lockfile regenerated on one
  platform carries only that platform's optional binaries, so `npm ci` fails everywhere else —
  which is how six green local gates preceded a red CI on every workflow. Verified against the
  real regression rather than a synthetic one.
- **`verify-server-consumer.mjs` reads the root README too.** Its `ts` blocks were compiled by
  neither consumer project, so a server-side snippet on the front page could go stale unnoticed.
  `CONTRIBUTING.md` now carries the full fence table, because `ts` genuinely means two different
  things in two places and the docs claimed it meant only one.

---

## [1.14.0] — 2026-09-18

A fourth published package. `@dynamic-entity/server` streams a spreadsheet import for files a
browser cannot hold, over the same `@dynamic-entity/core` functions the browser runs — and the
wizard components do not change at all, because they already talked to a transport.

### Added

- **`@dynamic-entity/server`** — streaming import, with an Express adapter at
  `@dynamic-entity/server/express`. `runImport` pulls rows in batches, hands each to core's
  `applyMapping`, **awaits** `onBatch`, and drops the batch: peak memory is a function of
  `batchSize`, not of file size. Four routes — `template`, `preview`, `validate`, `import` —
  and `express` is an optional peer, reached only through its own entry point, so a consumer
  wiring Fastify never pays for a framework they do not use.
- **`provideHttpImportTransport({ baseUrl })`** in `ngx-dynamic-entity`, built on `fetch`
  rather than `HttpClient` — this package has no `@angular/common/http` dependency and four
  requests is not the reason to acquire one.
- **`createCsvReader()`** in core: push chunks, pull whole rows, with the quote and CRLF state
  carried across chunk boundaries. `parseCsv` is now expressed in terms of it, so there is one
  set of quoting rules rather than two.
- **`CORE_VERSION`**, so a preview response can carry the engine that produced it and a client
  can notice that two separately deployed halves have diverged. `MappingPlan.configVersion`
  catches *config* drift and says nothing about *engine* drift.
- **Wire types in core** — `ImportPreviewResponse`, `ImportCommitResponse`,
  `ImportErrorResponse`. Plain interfaces with no HTTP in them, in core because both sides need
  them and core is the only thing both already depend on.
- `ImportResult` gains optional `imported`, `failed`, `errorCount` and `truncated`, for a
  transport that streams and therefore reports counts rather than returning records.
- An **E2E suite for the import wizard**, and an import section in `EXTENDING.md` covering the
  column contract, `maxArrayRows`, the validation-parity gap, and deduplication being yours.

### Fixed

- **A date cell arriving typed moved a day.** `coerceCell` stringified anything non-string, and
  `String(Date)` renders *local* time — so a spreadsheet's UTC-midnight date read back a day
  early at every negative offset. Reachable today by any consumer whose `sheetParser` returns
  typed cells, which is what a SheetJS or ExcelJS parser naturally does. Typed cells are now
  read by their UTC components, and `check-timezones.mjs` grows typed cases: the gate missed
  this because of what it was given, not because of where it ran.
- **A `time` cell's preview contradicted its own import.** The import read the clock and stored
  `09:05` while the review screen showed `1899-12-30T09:05:00.000Z` and reported "is not a
  time" — a failing row that would have succeeded. `time` now accepts a full ISO instant in
  UTC; offset-bearing forms stay an error, because `09:30+05:00` in a field that stores no zone
  is ambiguous and guessing is how a time moves.

### Security

- SECURITY.md gains a section for `@dynamic-entity/server`: an upload endpoint changes the
  threat model rather than extending it. Every limit has a finite default and each is enforced
  *during* streaming — `maxBytes`, zip-bomb bounds checked as entries inflate, row, column and
  cell caps, multipart bounds, idle and total timeouts, and an error envelope that carries
  nothing from below the package.
- It also says what the router does **not** do: authentication, authorization and concurrency
  limiting are the consumer's, an import is not transactional so `onImport` must be idempotent,
  and `validators.pattern` has become a server concern — a config-supplied regex with
  catastrophic backtracking now runs against attacker-chosen cell text.

---

## [1.13.0] — 2026-09-17

The builder's center column sections (Fields canvas and Live Preview) now support collapsible toggles with smooth accordion transitions, matching the left and right sidebar ergonomics.

### Added

- **Collapsible Fields Canvas & Live Preview.** The Fields canvas (top) and Live Preview (bottom) within the builder center column can now collapse and expand independently via toolbar toggle buttons, the canvas card header collapse button, or dedicated toggle rails when collapsed.
- **`fieldsOpen` / `previewOpen` two-way bindings** (`model()`), allowing consumer hosts to control and persist visibility state for both center sections.
- **Dedicated toggle rail bars** with accessible focus management, ARIA expansion states (`aria-expanded`, `aria-controls`), and localized action labels (`collapseFields`, `expandFields`, `fieldsRailLabel`, `collapsePreview`, `expandPreview`, `previewRailLabel`, `previewHeading`).

### Changed

- **Smooth CSS accordion transitions.** Vertical collapse/expansion uses CSS grid fractional track transitions (`grid-template-rows: 0fr` <-> `1fr`) alongside opacity and subtle vertical translation for 60fps animations.
- Added `@media (prefers-reduced-motion: reduce)` support to respect system reduced motion preferences.

---

## [1.12.0] — 2026-09-16

The builder's two side panels collapse, and the width they give up goes where the work is.
Alongside that, a colour audit that ran in both schemes for the first time and found a Save
button no light-mode check could see.

### Added

- **Collapsible builder sidebars.** The palette/settings column and the field inspector each
  collapse independently, from the toolbar, from a button in the card header, or back from
  the rail a collapsed panel leaves behind. A collapsed side keeps its grid track rather than
  dropping it — the rail button is a child of the same grid, so dropping the track pushed the
  inspector onto a second row underneath the canvas.
- **`leftSidebarOpen` / `rightSidebarOpen` are two-way bindable** (`model()`), so a host can
  persist panel state. The libraries still store nothing themselves — no package here touches
  `localStorage`, which is what keeps them safe to render on a server; the demo binds them to
  a `de_demo_` key to show the wiring.
- **A sticky builder toolbar.** Its toggles are the control of record for the panels, and the
  canvas is long enough that reopening one used to mean scrolling back to the top to find it.

### Changed

- **The canvas is narrower and the palette column wider, at every width.** A field row wants
  about 380px; past that the extra was gutter between a label and its badges, while the tab
  cards beside it truncated names to "Persona". `--deb-left-wide` is computed as
  `left + right - rail`, so collapsing the inspector hands its width to the palette and the
  canvas does not move at all.
- The inspector now stacks under the canvas below **1300px** (was 1240px). In that band three
  columns starved the canvas below the width a row needs.
- **`--deb-accent-ink`** splits the accent's two jobs. As a border it owes 3:1; as text or an
  icon glyph it owes 4.5:1, and `#6366f1` measured 4.47:1 — close enough that axe cleared it
  locally and failed it in CI on the same commit.
- The toolbar wraps instead of pushing the page sideways, and sheds its title and the Copy
  JSON label on narrow screens so a sticky bar stays thin.

### Fixed

- **The side panels clipped their own content.** `overflow: hidden` on a card zeroes a flex
  item's automatic minimum size, so inside a viewport-capped column the cards shrank to fit
  instead of overflowing it. The column's `overflow-y: auto` never fired and no scrollbar
  appeared anywhere: 641px of the palette and 801px of the inspector were unreachable.
- **A "collapsed" sidebar stayed fully visible.** `[hidden]` takes its `display: none` from the
  user-agent sheet, which loses to any author rule setting `display` on the same element —
  and `.deb-col` sets `display: flex`.
- **Contrast below AA** on the width badge (4.34:1), the type chip (3.99:1), the required
  marker (3.76:1), the active sidebar toggle (3.99:1), the drag handle (2.56:1) and the
  inspector chevron (2.45:1). The chip was a duplicate `.deb-chip` rule in the inspector
  shadowing the shared one; it is gone rather than corrected.
- **Field rows overflowed their card on phones.** Four 40px action buttons stay visible under
  `(hover: none)` because there is no hover to reveal them; the row wraps below 560px.
- Keyboard and screen-reader gaps: collapsing destroyed the button that was pressed and
  dropped focus to `<body>`; the toggles now carry `aria-expanded` and `aria-controls`, and
  focus moves to whichever control stands in for the panel.
- **Demo:** the record form's Save was near-black on indigo (3.0:1) for anyone whose machine
  was set to dark. The renderer re-declares its palette under `prefers-color-scheme: dark` on
  the same selectors, at the same specificity, that a consumer overrides tokens on — and the
  demo pinned `--ngx-color-accent` without `--ngx-color-accent-text`. All four tokens it was
  leaving to the dark block are now pinned.

### Notes

- **`ngx-dynamic-entity-builder` now requires Angular >= 17.2** (was >= 17.0). The two-way
  bindable sidebar inputs use `model()`, which Angular added in 17.2.0 — `export declare const
  model` is absent from 17.1.3 and present in 17.2.0. The range is narrowed rather than left
  to fail at a consumer's build: `^17.0.0` would have installed happily on 17.0 and 17.1 and
  then not compiled. The renderer and core are unaffected and still support `^17.0.0`.
- New `contrast-aa.spec.ts` computes composited contrast ratios in **both** colour schemes
  across five views. The dark pass is the point: the Save defect above passed every
  light-mode check, and axe alone would not have caught a pairing between two stylesheets.
- `PLAYWRIGHT_ALL_BROWSERS=1` adds a Firefox project over the CSS-sensitive specs. It is off
  by default because CI installs chromium only. WebKit is deliberately absent: it will not
  launch on a Windows host.

---

## [1.11.0] — 2026-09-16

A UI/UX pass over the two things a person actually uses: the form that gets rendered, and
the builder that authors it. Most of what follows is not new capability — it is capability
that existed in the schema and had no way to reach the screen.

### Added

- **`hint` on a field — help text, as an info icon beside the label.** Available on every
  field type, follows `language` like any other authored string, and is authored in the
  builder's inspector beside the label. The text appears on hovering the icon *and* for as
  long as the field has focus — which is what makes it usable by keyboard and on touch, and
  what keeps it on screen while the field is actually being filled in. It is also named by
  the control's `aria-describedby`, so a screen reader is read it without hovering anything.

  Deliberately not the same thing as `placeholder`: a placeholder is an example of the value
  and disappears at the first keystroke, so a format, a rule, or "where to find the number we
  are asking for" cannot live there — which has not stopped authors putting it there, because
  it was the only box on offer.
- **The error summary says what is wrong, not just where.** Each entry now carries the
  field's name *and* the message the field itself shows — "Email — Invalid format." — so a
  refused save can usually be fixed without visiting each field to ask it what it wanted.
- **`layout` on `ngx-dynamic-form` and `ngx-dynamic-record-form`.** `colSpan` has been in
  the model since the 12-column grid existed, and a field that did not set one took the
  full row — so a form of eight short text fields rendered as an eight-row ladder two
  thirds empty. `layout="auto"` sizes an unset field by its type instead: a date is a third
  of a row, a text field is half, a textarea or a nested group still takes all twelve. An
  authored `colSpan` always wins, and the default stays `stack`, so no existing config
  renders differently unless it asks to.
- **A Width control in the builder's field inspector.** The same `colSpan`, which the
  visual builder had no control for at all: every form authored there came out a
  single-column ladder, and the only way to put two fields on one row was to hand-edit the
  JSON. Five steps — ¼, ⅓, ½, ⅔, full — and the canvas row shows the width when it is not
  the default.
- **An error summary and per-tab error counts when a save is refused.** Pressing Save on an
  invalid form used to mark every control touched and stop, which on a tabbed form is
  indistinguishable from a broken button: the errors appear on whichever tabs hold them and
  the user is looking at a different one. A refused save now names the count, lists each
  field as a link that jumps to it, badges every tab with how many of its fields are at
  fault, and moves focus to the first. New `uiText` keys: `errorSummaryTitle`,
  `tabErrorCount`.
- **A filter and grouping in the builder's field palette.** Twenty-two buttons in a flat
  two-column grid, with the labels clipped mid-word — "Boolean Toggl", "Entity Referen",
  "File Attachmen" — so a third of the palette could not be read. Labels now wrap, the
  types are filed under Basic / Choice / Date & time / Rich & files / Structure, and the
  filter matches descriptions as well as labels, so "money" finds Currency.
- **The builder's issue list is now a list.** The toolbar showed a count whose tooltip said
  to "hover items in the list" — a list that existed nowhere in the builder. The count
  opens the problems themselves, and an entry that names a field selects it.
- **`ngx-form-sticky-actions`.** An opt-in class that keeps Save and Reset in view down a
  long form. Opt-in because `position: sticky` resolves against the nearest scrolling
  ancestor: a form embedded mid-page would detach its bar and float it over whatever is
  below, which is exactly what the builder's live preview does.

### Changed

- **Save stays available while a form is invalid.** It was disabled, and a disabled button
  is the worst possible answer to "why can't I save?" — it cannot be clicked, so the form
  never gets a moment to say which field is at fault or which tab it is on. The save is
  still refused; what changed is that refusing it now produces an explanation instead of
  silence. Save is still withheld for what a retry cannot fix: a save in flight, and an
  async validator whose answer has not come back. Ctrl+S behaves the same way, where it
  previously did nothing at all on an incomplete form. `submitBlocked` keeps its meaning as
  the submit guard; the button reads the new `submitDisabled`.
- **The record editor's header names the record.** It showed the entity twice — "clients",
  with "Entity: clients" underneath — so the one question a record header exists to answer
  was the one thing it did not say. The heading is now the record's own name, taken from a
  `showOnMinimize` field or else the first text/email field with a value, falling back to
  the entity label as before. `recordTitle` is unchanged and still the entity; the new
  `recordHeading` is the record.
- **The base stylesheet is a starting point you can ship.** `ngx-dynamic-entity/styles.css`
  gained a dark palette that follows `prefers-color-scheme`, visible focus rings, an
  invalid state, larger touch targets on radios and toggles, a consistent select arrow
  across browsers, and a read-only record that lays its values out as a table rather than
  one per row. Everything is still driven by the custom properties, and the token names did
  not change.
- **The builder's three columns no longer fight each other.** Both side rails scroll within
  the viewport instead of setting the page height, so a 1200px-tall palette no longer sits
  beside a 140px canvas. The live preview moved out of the footer — it was below a collapsed
  JSON accordion, roughly 1500px under the canvas — to directly beneath the field list, so a
  change and its effect can be seen in one glance. The inspector's fifteen divider-separated
  blocks are now collapsible sections that report what they hold when closed.

### Fixed

- **Sixteen field types never announced their error message.** Only `text`, `number` and
  `dropdown` set `aria-describedby`; on every other type the message was on screen and
  invisible to a screen reader. All nineteen leaf types now point at whatever is describing
  them — the hint, the error, or both, in that order — and
  `hint-reaches-every-field.spec.ts` walks the real registry to check each id resolves, so a
  type added later cannot quietly skip it.
- **One table of validation keys instead of nineteen copies.** Each field component carried
  its own near-identical list of which error to report first. That was survivable while the
  field was the only thing rendering a message; it stopped being survivable when the summary
  started rendering one too, because a `dropdown` would have said "This field is required"
  in the summary and "Please select an option" under the control.
  `ValidationMessagesService.resolveForField` is now the single source both read.
- **The builder's shared styles now reach the components that use them.**
  `.deb-field-row`, `.deb-section-title`, `.deb-hint`, `.deb-chip` and `.deb-empty` are
  written in seven child components' templates and defined only in the builder's own
  stylesheet — and under emulated encapsulation a parent's rules never reach a child, so the
  field rows, the inspector's section titles and the canvas's empty state have been
  rendering unstyled since they were split out. `.cdk-drag-preview` was the same fault seen
  from the other end: the CDK attaches a drag preview to `document.body`, outside the
  component entirely. The stylesheet is no longer scoped, and the duplicate `.deb-row` /
  `.deb-option-row` blocks somebody had copied into `entity-reference-config` to work around
  it are gone.
- **`--primary-50` / `--deb-accent-soft` were not colours.** Both were `#eeef2` — five hex
  digits, which no browser parses — so every surface tinted with them (the builder's type
  badges and chips, the demo's hover states) silently fell back to transparent. Now
  `#eef2ff`, the indigo-50 they were meant to be.
- **The demo stops re-implementing the published stylesheet.** Every `.ngx-field__input`,
  `.ngx-form__tab` and banner rule existed both in the demo and in the library, and the two
  had drifted — the demo grew focus states and a tab treatment the shipped stylesheet never
  got, so what we demonstrated looked nothing like what we published. The demo imports it
  and overrides the tokens, which is what a consumer does.

---

## [1.10.0] — 2026-09-03

Two seams that were configurable in principle and partly ignored in practice: date
formatting reached some surfaces and not others, and a `beforeSave` veto could be
walked around and could not be observed. Found while wiring the demo to exercise
every documented extension point, which is what made both visible.

### Added

- **`saveRejected` on `ngx-dynamic-record-form`.** The record editor embeds
  `ngx-dynamic-form`, so a whole-record save always did run `beforeSave` and always
  did refuse when the hook said no — but nothing carried that refusal out to a host
  binding the record editor. The veto worked and was indistinguishable from a Save
  button that did nothing, which is the exact failure `saveRejected` was added to
  prevent in 1.8.x, one layer up.

### Fixed

- **`saveSection` no longer bypasses `beforeSave`.** The record editor saves one tab
  at a time, and that button emitted `sectionSave` without consulting the hook. The
  payload is `extractRecord()` — the *whole* record, the same object the Save button
  sends — so identical data reached persistence by two routes, only one of which
  could be vetoed. A hook registered to refuse a save is a data-integrity mechanism;
  a second way around it made it advisory. A refused section save now emits
  `saveRejected` and leaves the section open, so the refused values are still in
  front of the user.

  `sectionSave` still fires **synchronously** when no hook is registered. Awaiting an
  already-resolved promise would have deferred the emit by a microtask for every
  consumer, to no purpose; only the hook path defers.

- **`setDateFormatters` now reaches `date` and `datetime` fields.** Both formatted
  with their own `toLocaleDateString()` / `toLocaleString()` calls rather than
  through core's `formatDisplayValue`, so a host that configured formatters got them
  in the record summary and on `time` fields, and silently did not get them on the
  two field types most likely to be the reason it configured formatters at all. Both
  now go through the shared formatter, and are handed the form's `language`.

  No visual change without configuration: the default formatters are the same
  `toLocale*` calls these fields made directly. An unparseable stored value is still
  shown verbatim and never reaches a formatter — records outlive schemas.

  `monthYear` is deliberately unchanged. It renders a month *name*, not a formatted
  date, and routing it through `formatters.date` would print a day component the
  field does not have.

### Notes

No API removed or renamed. `DynamicRecordFormComponent.saveSection()` now returns
`Promise<void>` rather than `void`; callers that ignored the return value are
unaffected.

---

## [1.9.1] — 2026-09-02

The npm README pages now document `MASKED_PLACEHOLDER` and `setDateFormatters`.
Both shipped in 1.9.0, but only `EXTENDING.md` mentioned them, and npm does not
show that file. No runtime change.

### Docs

- Root, core and renderer READMEs cover the masked placeholder, date formatters,
  and that `XXXXXXXXX` is the default rather than the only text. The core Quick
  Start comment on catalog length is 21, matching the list above it.
- The builder README points those two knobs at the renderer and core, so a
  reader of that page is not left looking for a builder token that does not
  exist.

---

## [1.9.0] — 2026-09-02

Every word the libraries render themselves is now translatable, and every
rendered control has a name and an id of its own. Work since 1.8.1.

### Added

- **The libraries' own text is translatable.** Field labels, placeholders and options
  were `LocalizedText` and already followed `language`; the chrome _around_ them —
  Save, Reset, "No rows yet.", every tooltip and panel heading in the builder — was
  English literals in the templates. An application in German rendered German labels
  around English buttons, and there was no way to change that short of forking a
  component.

  The libraries do no translating. They publish the keys they render and resolve
  whatever the host hands back, per key: 49 keys in the renderer (`UI_TEXT`,
  `provideNgxDynamicEntity({ uiText })`) and 149 in the builder (`BUILDER_TEXT`, plus
  a `uiLanguage` input on `EntityBuilderComponent`). A value may be `LocalizedText` —
  the same shape a field label uses, resolved against the same `language` — a flat
  string, or a resolver `(key, defaultText, language) => string` for a host that
  already has ngx-translate, Transloco or `$localize`.

  `DEFAULT_UI_TEXT` and `DEFAULT_BUILDER_TEXT` are exported with their English source
  strings, so a translation file can be generated rather than transcribed. Anything
  left out keeps its English default, so an unconfigured install renders exactly what
  it rendered before.

  The vocabularies are deliberately separate: an app that ships only the renderer
  should not see the builder's keys in completion. What they share is `resolveUiText`.

  `uiLanguage` is **not** `languages`. `languages` is the vocabulary a label is
  authored in; `uiLanguage` is the language of the builder's own interface. Tying the
  chrome to the authoring language would flip the whole panel every time an author
  switched the label language they were editing.

- **The masked placeholder is configurable.** `MASKED_PLACEHOLDER` replaces the
  `XXXXXXXXX` literal that was repeated across twenty-one templates. Bullets read as a
  redaction, a word reads as a permission, and English reads as neither if the app is
  not in English. Defaults to `XXXXXXXXX`.

- **Date display is configurable.** `setDateFormatters({ date, datetime, time })` in
  `@dynamic-entity/core`. The default remains the browser's locale rather than the
  form's `language`: `language` selects which `LocalizedText` key to read, which is a
  different question from how to punctuate a date, and tying them would silently
  change the format on upgrade for every consumer whose browser is set to something
  else. A partial object overrides one kind; `setDateFormatters()` restores the
  defaults.

### Fixed

- **Five field types rendered a control with no accessible name.** `multiSelect`,
  `currency`, `email`, `password` and `monthYear` drew a `<label>` beside their
  control without pointing at it, so a screen reader announced an unlabelled combo
  box and clicking the label focused nothing. The accessibility scan never saw it:
  it ran over a demo config made of text and dropdowns, and none of the five are in
  it. `monthYear` additionally names each of its two selects, because one label in
  front of a pair does not say which half the reader has landed on.

  A per-component sweep now asserts that every rendered control has a name, so a
  field type added later is covered the day it is registered rather than the day
  someone points an axe run at a page that happens to contain it.

- **A field rendered twice put duplicate ids on the page.** A control's DOM id came
  straight from `field.id`, which is unique in a config and not in a document: an
  `array` renders the same child fields once per row, so a two-row Contacts array
  produced two `#name` inputs. `<label for>` resolves to the first match in document
  order, so the second row's label focused the first row's input and announced the
  same association twice — and duplicate ids on focusable elements are a WCAG failure
  in their own right.

  Ids now carry a per-instance token: `email-de7`. They were never a public contract
  — address a control through its `data-testid` or its label — and the e2e suite,
  which had been reaching for `#fullName`, now does what its own helper file says it
  should. `radio` also gained a `data-testid` per option, which it had no stable hook
  for at all.

- **A common module registered by selector took its tab down.** `CommonModuleEntry`
  typed `component` as a string, the token's own example showed one, and
  `COMMON_MODULES` — the catalogue the builder's picker offers — is made of them. The
  renderer passes that value to `ngComponentOutlet`, which mounts a component *type*
  and throws an assertion on a string. Following the documented shape broke the
  feature, which is worse than the feature not existing.

  `component` is now `string | ComponentClass`, a selector resolves to nothing
  renderable and warns once naming the fix, and the examples show a class.

- **`resolveUiText` could return something that was not text.** `map[key]` walks the
  prototype chain, so a key of `toString` answered with a function and `__proto__`
  with an object — both of which reached the template. A resolver that threw took
  the whole form down rather than one label, and a `{placeholder}` matching an
  inherited name substituted a function body into a sentence. Keys are typed, but
  these values arrive from a translation catalogue, a JSON file, or a host written in
  JavaScript, and none of that is checked at the boundary.

- **Configured validation messages now reach every field type.** They reached three of
  fifteen. The other twelve rendered a fixed "This field has an error", so a consumer
  who configured `validationMessages` saw it on text, number and dropdown and the
  generic string everywhere else — a documented feature working on a fifth of its
  surface. Four field types had no error UI at all. A sweep spec walks the real field
  registry, so a type added later is covered the day it is registered.

- **`core` reports a collection that is present but is not an array.** `tabs: {}` or
  `fields: 'x'` was silently ignored rather than reported, which read as an empty
  entity instead of a malformed one.

### Internal

**1,550 unit tests and 148 E2E**, up from 1,337 and 124 at 1.8.1. What is new is the
*kind*: two source sweeps that assert the published key lists and the templates agree
in both directions; two rendering sweeps that mount every field type and the whole
builder with every key overridden and assert no English default survives in the
markup; a per-component accessible-name sweep; property-based fuzzing of
`resolveUiText` over 1,500 seeded override shapes per property; and an E2E that
asserts German text does not push the page into a horizontal scroll at 412px. The
three fixes above were all found by one of them.

The demo's reference stylesheet also gained `flex-wrap` on the tab strip and
shrinkable header rows: a five-tab form was wider than a phone, and the narrow
Playwright project had been rendering that horizontal scroll on every run without
asserting on it.

### Notes

Only `noRows` and the field-list wording in the critical-field banner changed shape
internally; rendered text is identical. `<strong>Add field</strong>` in the builder's
canvas empty state lost its bold — an emphasis span embedded mid-sentence cannot
survive translation, so the sentence is now one key.

### Upgrading

Control DOM ids are no longer `field.id`. An `array` row repeats the same child
ids, so two `#name` inputs were on the page and the second row's label focused
the first. Ids now look like `email-de7`. Address a control through its
`data-testid` or its label; `#fullName` is not a contract.

`MASKED_PLACEHOLDER`, `setDateFormatters`, `UI_TEXT` /
`provideNgxDynamicEntity({ uiText })` and `BUILDER_TEXT` / `uiLanguage` are
additive. An unconfigured install renders what it rendered in 1.8.1, including
the English chrome.

---

## [1.8.1] — 2026-09-01

Hardening, almost all of it found by adding property-based fuzzing over `core` and
integration tests across the three packages.

### Fixed

- **`core` no longer throws on a malformed config.** Seven crashes, all the same
  shape: `?.` guards `undefined` and nothing else, so a config holding a string, a
  number or `null` where a collection belongs reached `.map` or `.forEach` and
  threw. `validateConfig`, `collectFieldScopes`, `normalizeConfig`,
  `normalizeConfigOptions`, `parseFieldRef` and `evaluateFormRules` were all
  affected — including the validator failing on the input it exists to describe,
  which took `dynamic-entity validate` down with it in CI.

  `normalizeConfig` also skipped its object-to-array conversion for every *falsy*
  non-array, because the guard was `x && !Array.isArray(x)`.

- **The builder no longer saves a config `validateConfig` rejects.** An entity
  with no tabs is an error to core — nothing can render — while the builder
  reported a warning and left Save enabled. The builder now defers to core, in
  core's wording.

- **Focus no longer scrolls the page.** `focusActivePanel` exists to tell a screen
  reader the panel changed; the default `focus()` also scrolls it into view, which
  jumps the layout on a short viewport. It now passes `preventScroll`.

### Upgrading

`BuilderStore.isValid()` returns `false` for an entity with no tabs, where it
returned `true`. Nothing is stuck: `addField` creates the first tab when there is
none, so one field is enough. If you drive the builder programmatically and
asserted on the old value, that assertion changes.

### Internal

1,337 unit tests and 124 e2e across two Playwright projects — the second is a
narrow viewport, which the responsive grid collapse never had. Core is fuzzed with
1500 seeded runs per property, and the seed is printed on failure so a red run is
reproducible.

---

## [1.8.0] — 2026-09-01

Work since 1.7.0: undo and redo in the builder, and three defects found by
covering the branches that had none.

### Added

- **Undo / redo in the builder.** Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z, plus toolbar
  buttons that disable at the ends of the history. `BuilderStore` gains `undo()`,
  `redo()`, `canUndo` and `canRedo`.

  History records the `{config, rules}` pair — they are two signals, and undoing
  one without the other could leave a rule pointing at a field that no longer
  exists. Consecutive edits coalesce inside 400ms *when the structure is
  unchanged*, so typing a label is one undo step while a fast double-click on the
  palette is still two.

  The shortcut ignores keystrokes aimed at an input, textarea or contenteditable:
  those have their own undo stack, and hijacking it would discard a structural
  edit when the author wanted one character back.

### Fixed

- **`validateConfig` crashed on a malformed config.** A `null` in `fields` or
  `tabs` threw "Cannot read properties of null" — it failed on exactly the input
  it exists to describe, and took `dynamic-entity validate` down with it in CI.
  The main pass guards; the *second* pass that re-walks the tree for references
  did not. It now reports the entry and carries on.

- **A `date` field showed "Invalid Date".** `new Date('nonsense')` does not throw
  and `toLocaleDateString()` returns that string, so the try/catch meant to fall
  back to the stored value was dead code. Records outlive schemas — a field
  retyped from text to date can hold anything — so an unparseable value is now
  shown as stored.

- **Radio options with no value shared one input id.** The `?? 'opt'` fallback
  could not fire, because option resolution returns `''` rather than null.
  Duplicate ids break the `for` that ties each label to its input.

- **The form returned to the wrong tab.** A form kept mounted while `initialData`
  was swapped opened the next record on the previous one's tab. Fixed in two
  steps: 1.7.0's reset was placed after an early return that a swap could skip,
  so it is now cleared before that guard. `activeTabConfig` already falls back to
  the first visible tab, which is what makes clearing safe on its own.

### Internal

Branch coverage rose to 90% in core, 88% in the renderer and 85% in the builder,
and the thresholds moved up to hold it. 1,317 unit tests, 102 e2e.

---

## [1.7.0] — 2026-08-31

Work since 1.6.0: a second long-form field type, and a builder that will open the
per-scope configs the rest of the stack has accepted since 1.4.0.

### Added

- **A `markdown` field.** `textarea` was the only long-form input. The important
  decision is what it stores: **markdown source, never HTML**, so the record stays
  plain text — diffable, portable, safe to log, and impossible to turn into stored
  XSS by writing it to a database.

  It works with nothing configured — the editor is a textarea, and a read-only
  view shows the source with its line breaks preserved and nothing interpreted.
  That default exists because these packages declare no runtime dependencies
  beyond `tslib`, and a markdown parser is a large thing to force on someone who
  wanted a form library. To render, provide `MARKDOWN_RENDERER`, in the same shape
  as `UPLOAD_HANDLER` and the lookup registries; a Preview tab appears only when
  one exists, since without it Preview could only echo the source back.

  Rendered HTML is bound through `[innerHTML]`, so Angular's sanitizer strips
  scripts, inline handlers and `javascript:` URLs — a backstop, not a licence, and
  one the specs assert rather than assume. A renderer that throws falls back to the
  source instead of taking the form down.

  Field types go from 20 to 21. `FIELD_TYPE_CATALOG`, the JSON Schema enum and both
  documented lists move together.

### Fixed

- **The builder can open a config with the same id in two scopes.** `people` ships
  `personal.address` and `work.address`; loading it raised "Duplicate field id" and,
  because an error disables Save, made the whole config a dead end where unrelated
  edits could not be saved either. Id uniqueness is now counted per scope, using
  core's `collectFieldScopes` rather than a second copy of the rule. Two ids in one
  scope remain an error — there they share a control and a record key.

  Relaxing only the check would have turned a safe failure into a corrupting one:
  every matcher in the store compared bare ids, so `mutateField` rewrote *both*
  `address` fields on a rename, `removeField` deleted both, and `moveField` moved
  whichever came first. Each now resolves the target once and matches on identity.

- **A `markdown` field re-renders when its value changes from outside.** Under
  OnPush the rendered output read `control.value`, which is neither an input nor a
  template event, so `patchValue`, a rule or an `autoPatch` mapping left the
  previous document on screen.

### Documentation

- **[How a field is addressed](EXTENDING.md#how-a-field-is-addressed).**
  `refererField` is the substance of 1.4.0 through 1.6.0 and had appeared in no
  documentation file at all. It now leads `EXTENDING.md`: what opens a scope, why
  `[work.address]` is the form to write, and the two errors the model prevents.

---

## [1.6.0] — 2026-08-31

Work since 1.5.0. The headline is that `permissions.edit` now means what it says:
it decides whether the fields are editable, not merely whether a Save button is
drawn.

### Fixed

- **`permissions.edit` is honoured by the fields, not just the actions block.**
  A role outside the edit list received a fully editable form — it could type
  into every field and only discovered the record was not its to change when no
  Save button appeared, which is after the typing rather than before.
  `DynamicFormComponent.isFieldReadonly` consulted the `readonly` input, the
  field's own flag, `readOnlyFields` and the critical-field lock, but never the
  permission. Unlocking a `criticalField` had the same hole, so a viewer could
  open the one control that exists to make an edit deliberate.
- **`DynamicRecordFormComponent` computes permissions at all.** It declared a
  `userRoles` input and read it from nowhere: no `RbacService`, no permissions,
  so the record view was editable for every role. It now resolves them on the
  same terms as the plain form, cached against `config` and `userRoles` and
  invalidated when either changes.

A config that declares no `permissions` is unaffected —
`hasPermission(roles, undefined)` is true, so the unrestricted case stays
editable. That is the common case, and a unit test pins it alongside the denied
case, the granted case, and re-evaluation after a role switch.

**Upgrading:** if you relied on RBAC-denied fields staying editable, they are
read-only now. Pass `readonly="false"` semantics through your own inputs, or
widen `permissions.edit`, whichever matches what you meant.

### Demo

The demo is published at
<https://berserker5619.github.io/Dynamic-Entity/> and now seeds records for
every entity rather than three of eight — `insuranceClaims`, the richest config
here, previously opened to an empty list. It also exposes all three record
presentations the renderer supports: the editable form, the record view with its
per-tab "Edit section" flow, and a data-only view (`isReadOnly`) that had no
route to it, since a role that could edit always saw the Edit section button.

---

## [1.5.0] — 2026-08-30

Work since 1.4.0: nothing in the builder names a field by typing any more, the
validator understands the paths the builder authors, and the rule editor stopped
locking the browser.

### Added

- **`validateConfig` understands field paths, and can check rules.** A `showWhen` keyed
  `[work.address]`, or a cascade parent written the same way, used to be reported as an
  unknown field — the form the builder authors after 1.4.0. Those paths now resolve to the
  one field they name. Pass `rules` (or `--rules rules.json` on `dynamic-entity validate`)
  to apply the same check to a rule's trigger, `compareToField` and field targets; without
  that option, rules remain an `@Input` the config file cannot see and the renderer still
  warns in development.

### Changed

- **The `people` entity in the reference dataset** has an `address` on Personal Details
  and another on Work Details, with `deskNumber` shown only when `[work.address]` is
  `HQ` — a config the validator used to refuse, now the fixture the path tests hold.
- **Every field reference in the builder is now chosen from a list.** 1.4.0 covered the
  rule form; `showWhen`, both ends of a `patchOnTrue` mapping and an `autoPatch` target
  were still text boxes, and the cascade parent was a list of bare ids. All of them offer
  the same field paths. Typing was the one way left to author a reference that names two
  fields at once.
- **A Tab picker on the field inspector.** `moveFieldToTab` shipped in 1.4.0 with nothing
  calling it. Moving a field rewrites its path and repoints the rules that named it.
- **`setActiveTab(tabId, { focusPanel: false })`.** Activating a tab moves focus into its
  panel, which is right for a keyboard user pressing a tab. A quick-jump also switches tabs
  and then focuses the field it was aiming at — and the panel focus runs on
  `requestAnimationFrame`, after `afterNextRender`, so it landed second and took the focus
  back. A caller that will focus something more specific can now say so.

### Fixed

- **The rule editor locked the browser.** `[ngModel]` on the targets multi-select was bound
  to a method returning a fresh array on every call, so `ngModel` saw a new value on each
  change-detection pass: it wrote, which scheduled another pass, which built another array.
  Clicking "Rule" froze the page outright. The array identity is now held stable while its
  contents are unchanged.
- **A new `showWhen` condition seeded the literal string `field`**, which is not a field id
  — so the condition referenced nothing and hid the field until someone noticed. It seeds a
  real field, falling back to the placeholder only when there is nothing else to watch.
- **The cascade parent offered the field as its own parent.**
- **Three capabilities the demo could not reach**, and so nothing tested: the builder always
  opened a blank entity and can now open any saved one; the record editor — the only host of
  the quick-jump links — was never rendered; and no entity marked a field `showOnMinimize`.

---

## [1.4.0] — 2026-08-29

Work since 1.3.0: a field is now addressed by its path rather than its id, so two
tabs may each have an `address`; the builder can relocate a field and show the ones
nested in sub-tabs; and rules are chosen from a list instead of typed.

### Added

- **`dynamic-entity validate`.** `validateConfig` was an API you had to wrap yourself.
  The core package now ships a bin that reads a JSON file, prints every problem, and
  exits 1 when any of them is an error — so a consumer can gate configs in CI with
  `npx dynamic-entity validate ./form-config.json`. `--additional-field-types` and
  `--fail-on-warnings` cover the two options the function already had. This is not a
  new check; it is the existing one on a command line.
- **A stated SSR position, and a job that exercises it.** The renderer is intended to
  work under Angular SSR; the builder is a Material visual editor and is not an SSR
  target. CI packs the published tarballs and calls `renderApplication` on Angular 20,
  so the claim is a passing job rather than the absence of `document` access.
- **Zoneless SSR.** The renderer does not use `NgZone`. CI now
  `renderApplication`s the same form under `provideZonelessChangeDetection()`
  with no `zone.js` on the machine. The demo still loads zone because it is an
  Angular 17 Material app; that is the demo, not the library.
- **A field is addressed by its path.** `refererField` now carries the scopes a
  field's value nests under, then its id — `work.address`. A rule or condition names
  a field by bracketing it, `[work.address]`, and the builder authors that form for
  every new rule. A bare id still resolves, so every config and rule written before
  this keeps working; the runtime emits both keys and `evaluateFormRules` needed no
  change at all. The path is maintained rather than derived: the builder restamps it
  after each structural edit and repoints the rules that named what moved. A
  `refererField` the config declares is never rewritten — it has always been a
  binding override, and taking one over as an identity would silently rebind data.
- **`moveFieldToTab`.** The builder could add, remove, duplicate and reorder a field
  but never relocate one, so a field authored on the wrong tab had to be deleted and
  rebuilt — losing its validators, options and every rule aimed at it.
- **Rule fields are chosen, not typed.** The rule form had a free-text trigger id and
  no targets UI at all, so a rule could only ever act on the field it triggered from.
  Both are now pickers over the config's fields, each option carrying its path, which
  closes the last route to authoring an ambiguous reference.

### Changed

- **Choice-field `any` is gone.** `dropdown` / `radio` / `multiSelect` already
  store a `DropdownOption` (`LocalizedText`) — the displayed text is the value —
  so a generic on the field config would have described a contract the library
  does not have. `getOptionStoredValue` and `resolveOptionValue` return `unknown`
  and `string | number | boolean` rather than `any`, and the three field
  components follow.
- **Field ids are unique per scope, not across the config.** A record nests by tab,
  the form builds a `FormGroup` per tab, and `getControl` already resolved a field in
  its own tab first — so Personal Details and Work Details could each hold an
  `address` all along, stored and submitted separately. Only `validateConfig` refused
  such a config. It now enforces uniqueness within a scope, computed exactly as
  `buildForm` computes it: a tab opens one, a `flatData` tab shares its parent's, a
  `group` field opens one for its children. Two fields sharing an id inside one scope
  is still an error. What cannot be duplicated is an id something *points at* by bare
  name: `showWhen` and cascade parents are reported as ambiguous, and the renderer
  warns in dev when a rule does the same, since rules arrive as an `@Input` the
  validator cannot see.
- **The workspace toolchain moved to Angular 21.** The published peer range was
  already 17–22; only the repo's own build and test stack was still on 17.

### Fixed

- **Fields on a sub-tab were invisible in the builder.** The canvas read a view that
  stopped at top-level tabs — nine of the demo's twenty-eight `insuranceClaims`
  fields never appeared, and could not be selected or restructured. The same view
  also fed the entity-reference picker, which could not offer a nested field as a
  cascade parent, and the drift check, which looked a nested field up, found nothing
  and returned without checking. Showing them exposed a second defect: drag-and-drop
  reorders by index and the canvas passed that index with no tab, so it reordered
  `tabs[0]` regardless of what was dragged. The canvas now renders one drop list per
  tab.

---

## [1.3.0] — 2026-08-29

Work since 1.2.0: `datetime` stopped discarding the time it advertised, `time`
joined the vocabulary, the quick-jump links started working for the fields they
could never reach, and two accessibility specs that had been skipping themselves
started running.

### Added

- **A `time` field type.** A bare time of day, with no date and no zone.
  `TimeFieldComponent` renders `<input type="time">` and stores `HH:mm` — the value
  the input already reads and writes, so the control binds straight through. This is
  deliberately not `datetime`: a 09:00 opening time is not a moment in time, and
  storing it as UTC would move it whenever the offset changed. Twenty field types
  now, one component each.

### Fixed

- **`datetime` rendered a date-only input, so editing truncated the time.** The
  type was in `RichFieldType`, in the published JSON Schema, accepted by
  `validateConfig`, and offered by the builder palette as "Date & Time — Date and
  time picker" — and it resolved to `DateFieldComponent`, whose input is
  `type="date"`. Saving a record whose `datetime` field held a time silently
  dropped it. The two display paths disagreed as well: `formatDisplayValue` showed
  the time, the field's own readonly branch did not. `DateTimeFieldComponent`
  renders `datetime-local`, stores ISO 8601 UTC, and displays with
  `toLocaleString()`. It reads a legacy date-only value as **local** midnight,
  because `new Date('2020-01-01')` is UTC midnight and renders as the previous day
  west of Greenwich — and every value written by the old input has that shape.
- **Quick-jump links did nothing for any field in a sub-tab, and never moved
  focus.** `jumpToField` searched top-level `fields` only, so a sub-tab field was
  never found; its target was a plain `div`, so `el.focus()` was a no-op; and it
  waited on a 50 ms `setTimeout` that touched an unguarded `document` and was never
  cancelled on destroy. It now walks sub-tabs and selects them, schedules with
  `afterNextRender`, and the field slot carries `tabindex="-1"`. There is no longer
  any raw `document` or `window` access in either library.

### Changed

- **Field slots carry `tabindex="-1"`** so a programmatic jump can focus them.
- **The builder's per-file coverage floor rose from 76/50/50/79 to 85/75/85/85**,
  matching the other two packages; global rose to 95/82/97/97. Reaching it meant
  first specs for the canvas and tree-node components, edge coverage for the
  inspector and rules editor, and deleting a dead
  `onDrop`/`fieldTypeLabel`/`fieldTypeIcon`/`fieldLabel` block that the canvas
  extraction had left on `EntityBuilderComponent`.
- **Two accessibility specs stopped skipping themselves.** Both guarded on what the
  fixture happened to contain: the tab-focus spec loaded an entity with exactly one
  tab, so it had never run, and the builder spec needed two rows from a builder that
  opens empty. The suite is 72 passed, 0 skipped.

---

## [1.2.0] — 2026-08-28

Work since 1.1.0: config can be checked before it is stored, a save can be
vetoed, referenced-field drift is visible on the form, and the field components
stopped re-rendering on every change-detection pass.

### Added

- **`validateConfig` and a JSON Schema.** A config is data, so TypeScript cannot
  police it — this repository's own dataset shipped field types that do not exist
  and nothing noticed. `validateConfig` reports every problem (unknown types,
  duplicate ids, `showWhen`/`parentField` pointing nowhere, `colSpan` outside the
  12-column grid). `entity-form-config.schema.json` ships as
  `@dynamic-entity/core/schema` for editor completion.
- **Async validators and an abortable `beforeSave`.** Name them with
  `validators.customAsync` and `provideNgxDynamicEntity({ asyncValidators })`.
  Pending checks block submit. The `${entity}:beforeSave` hook can now return
  `false` or throw to stop the save; `(saveRejected)` reports why.
- **Runtime drift.** `hasDrift` was written by the builder and ignored at
  runtime. A referenced field whose source has changed now shows a `role="status"`
  note naming that source.
- **A stylesheet, a typed field contract, and overridable validation messages.**
  `ngx-dynamic-entity/styles.css` is optional. Custom fields implement
  `DynamicFieldComponentContract`. Messages resolve through
  `ValidationMessagesService`, overridable per key via
  `provideNgxDynamicEntity({ validationMessages })`.
- **`insuranceClaims` in the demo dataset**, with Playwright coverage for the
  happy path, hostile edges, and composed multi-feature flows.

### Fixed

- **`autoPatch` actually appears.** Entity-ref selection publishes after the
  control updates, readonly text tracks the patched value, and hosted fields
  share the form's selection bus so a concurrent form cannot leak a pick.
- **The builder cache is dropped on save.** `ConfigSourceService.clearCache`
  existed and was never called, so a referenced-field lookup after an edit still
  saw the copy loaded before it.
- **`@Input() config` is no longer mutated.** Normalisation is an accessor over a
  copy. The builder's label setters copy only the path to the edited field
  instead of cloning the whole config per keystroke.
- **core no longer publishes its build toolchain.** A derived `dist` manifest
  ships; scripts and `devDependencies` do not.
- Icon-only builder actions have accessible names; builder rows are keyboard
  operable; tab switches move focus into a `tabpanel`; three contrast failures
  below WCAG AA are corrected.

### Changed

- Field components are **OnPush**. External mutations (`markAllAsTouched`,
  `patchForm`, `autoPatch`, `patchOnTrue`) refresh the hosted component so an
  OnPush field does not keep showing a stale value.

### Documentation

- CONTRIBUTING, SECURITY.md, issue and PR templates. `mongodb-memory-server`
  removed from the root (unused, ~200MB).

---

## [1.1.0] — 2026-08-28

The headline of this release is that **1.0.0 could not be installed**. Its peer ranges
admitted Angular 17 only, its `main` field pointed at a path absent from the tarball, and the
builder shipped a wildcard runtime dependency that installed a second copy of the renderer.
Everything below follows from fixing that and then verifying the rest of the claims the
packages were making.

### Upgrading

Behaviour changes that can affect an existing app are listed under **Changed** — most
notably `permissions.view` is now honoured. Everything else is additive or a bug fix.
No config or record migration is required to move from 1.0.0.

### Fixed — packaging

- **Angular 17 through 22 are supported.** Peer ranges were pinned to `^17.0.0`, so
  `npm install` failed with `ERESOLVE` on any newer Angular. Each major is now verified in
  CI by installing the packed tarballs and AOT-compiling a consumer component.
- **`main` no longer points outside the tarball.** A hand-written `main` was copied verbatim
  into the published manifest, where it resolved to `dist/dist/…`. Anything falling back to
  `main` — Jest's resolver, CJS `require`, SSR tooling — could not load the package.
- **The builder no longer installs a second copy of the renderer.** `ngx-dynamic-entity` was
  declared as both a wildcard `dependency` and a `peerDependency`. Because Angular resolves
  `InjectionToken` by object reference, a duplicate copy meant registries provided by the
  host application were invisible to the builder and fields rendered blank.
- `@angular/material` and `@angular/cdk` are no longer peers of `ngx-dynamic-entity`, which
  imports neither. The builder still requires both.
- `sideEffects: false` added to `@dynamic-entity/core`.
- `repository`, `homepage`, `bugs` and `author` added to all three manifests.

### Fixed — correctness

- **Submission is blocked while a `validation` rule is failing.** `submit()` checked only
  Angular form validity, while the record editor's `saveSection()` also honoured rule
  errors — so the same rule blocked one save path and merely showed a banner on the other,
  and anything wired to `(formSubmit)` persisted records the rules engine had rejected.
- **A hidden required field no longer deadlocks the form.** Fields hidden by a rule or a
  `showWhen` condition kept their validators, holding `form.invalid` true forever with the
  Save button disabled and nothing on screen to explain it. Hidden controls are now disabled,
  which excludes them from validity while preserving their values and validators.
- **`permissions.view` is enforced.** It was computed and discarded: a user whose roles
  failed it still received the complete form with every value in the DOM.
- **The record editor's summary reads through the tab nesting.** It read values flat while
  the form patched by tab path, so a flat record rendered real values in the summary over a
  form whose controls were all empty — data loss disguised as a successful load.
- **Dot-paths cannot reach an object's prototype.** `setValueByPath` walked config-supplied
  paths with no guard, so a `refererField` of `__proto__.isAdmin` polluted
  `Object.prototype`. `__proto__`, `constructor` and `prototype` are now refused on both the
  read and write paths.
- **Drift detection is key-order independent.** It compared with `JSON.stringify`, so a
  config round-tripped through a backend that orders keys differently reported drift on every
  referenced field.
- **`SYSTEM_DEFAULT_CAN_EDIT` receives real roles.** It was invoked with a hardcoded empty
  array, so any predicate that inspected roles answered `false` for everyone. The token was
  also declared twice under the same name in two packages; since token identity is by
  reference, providing the documented one did nothing. There is now a single token.
- **The email validator no longer collides with `pattern`.** The builder expressed "email" by
  writing a regex into `validators.pattern`, so a field could not have both, a custom pattern
  made the Email box appear ticked, and un-ticking Email deleted the pattern.
- **Referenced-field drift is checked against the edited field**, not whichever field happened
  to be selected.
- The builder's remove, duplicate, move and reorder now reach fields on sub-tabs, and id
  uniqueness is validated across the whole tree rather than top-level tabs only.

### Added

- **Schema migration.** `EntityFormConfig.version` and `VersionedRecord._configVersion` were
  declarations nothing read. `@dynamic-entity/core` now exports `migrateRecord`,
  `needsMigration`, `stampRecord`, `validateMigrations` and the `RecordMigration` type — pure,
  so the same steps run in a browser and on a server. Register them with
  `provideNgxDynamicEntity({ migrations })` and they are applied where a record enters the
  form. An unstamped record is deliberately left alone, and a gap in the chain throws rather
  than half-upgrading. See the README's **Schema versioning** section.
- **A dev-mode warning when `initialData` is silently dropped.** A record is nested by tab id
  unless the tab sets `flatData: true`; passing a flat record to a nested tab populated
  nothing and reported nothing. The renderer now names the keys that went unused.
- **`registerFieldType`** opens the field-type catalog. The lookup index was frozen at module
  evaluation, so a custom type pushed onto `FIELD_TYPE_CATALOG` was invisible to the builder's
  palette and to `createFieldConfig`.
- **All 18 field components are exported.** Only 8 were, which defeated the
  `provideFieldTypes({ … })` tree-shaking seam the package documents: wanting eleven of them
  meant bundling all of them.
- `FieldValidators.email` and `FieldValidators.custom`. Custom validators registered through
  `provideNgxDynamicEntity({ validators })` were reachable only from the untyped `string[]`
  form, so naming one from a typed schema required casting to `any`.
- `DynamicFormComponent.canDelete`, `canView`, `ruleValidationErrors` and `submitBlocked`.
- `EntityBuilderComponent.userRoles`, distinct from `availableRoles` — who is editing, rather
  than the role vocabulary a schema may reference.
- `HookFn` type, replacing `Function` in the hook registry.

### Changed

- `permissions.view` now hides the form. Previously it was ignored, so a config that set it
  rendered as though it had not. **This is presentational only** — masking and permissions
  stop the browser drawing data, they do not stop it reaching the browser. Authorize on the
  server.
- The builder writes `validators.email` instead of a regex in `validators.pattern`. Configs
  authored by the previous builder are still recognised, and are migrated as they are edited.
- `ConnectionSourceConfigComponent` has been **removed** from
  `ngx-dynamic-entity-builder`'s public API. It wrote a `connectionSource` property that is
  not part of `NestedFieldConfig` and that nothing read.

### Documentation

The READMEs described an API the packages did not have, and the Quick Start did not compile.
Removed: the `SHOW_WHEN` / `ENABLE_WHEN` / `REQUIRE_WHEN` / `CALCULATE` rule types (the real
action types are `visibility`, `validation` and `info`), the `READ_WRITE` / `READ_ONLY` /
`MASKED` / `HIDDEN` permission levels (the model is `view`/`edit`/`delete` role lists plus
`maskData`), and "dynamic table rendering" — the package ships no table. Corrected the field
type list (19 types, `entity-ref` not `entityRef`), the Quick Start bindings (`initialData`
and `userRoles`, not `initialValue` and `role`), and `FIELD_CATALOG` → `FIELD_TYPE_CATALOG`.
Added sections on record shape, security, styling and schema versioning.

Every fenced code block in every README is now extracted and compiled in CI.

### Internal

- CI was an empty directory. There are now three workflows: verification (lint, build, test,
  coverage) plus an Angular 17–22 consumer matrix and a README-snippet compile; a Playwright
  job; and a tag-driven release that verifies before it publishes and authenticates through
  npm trusted publishing rather than a long-lived token.
- eslint could not load a TypeScript file — `@typescript-eslint/parser` was declared but never
  installed — so every rule had been dormant and `lint` had quietly become `tsc --noEmit`.
- `npm run test:coverage` had never passed in any package. It does now, in all three.
- Deleted `src/lib/stores/`, an abandoned extraction of 162 unreferenced lines.
- `test_data.json` used three field types that do not exist; the spec that "rendered" it
  watched only for uncaught exceptions and passed green over them.

---

## [1.0.0]

Initial public release.

[1.2.0]: https://github.com/berserker5619/Dynamic-Entity/releases/tag/v1.2.0
[1.1.0]: https://github.com/berserker5619/Dynamic-Entity/releases/tag/v1.1.0
[1.0.0]: https://github.com/berserker5619/Dynamic-Entity/releases/tag/v1.0.0
