import { expect, test } from '@playwright/test';
import {
  builderPaletteButton,
  fieldPart,
  gotoDemo,
  recordButton,
  safeClick,
  safeFill,
  safeSelect,
} from './test-helpers';

test.describe('Duration field — builder options and runtime round-trip', () => {
  test('configures units via builder options, saves a record, and renders read-only', async ({ page }) => {
    test.setTimeout(90000);

    // ─── 1. Open Form Builder and add a Duration field ─────────────────────
    await gotoDemo(page);
    await safeClick(page.getByRole('button', { name: 'Form Builder' }));
    await expect(page.locator('ngx-entity-builder')).toBeVisible();

    const entityInput = page.locator('mat-form-field').filter({ hasText: 'Entity name' }).first().locator('input');
    await safeFill(entityInput, 'duration_e2e_test');

    await safeClick(builderPaletteButton(page, 'Duration'));
    const preview = page.getByTestId('builder-preview');
    const previewField = preview.locator('[data-field-type="duration"]').first();
    await expect(previewField).toBeVisible();

    // With no options configured, the default units appear in the dropdown.
    const previewUnitSelect = previewField.locator('select');
    await expect(previewUnitSelect.locator('option')).toHaveCount(4);
    await expect(previewUnitSelect.locator('option')).toHaveText(['minutes', 'hours', 'days', 'weeks']);

    // ─── 2. Configure custom unit options in the inspector ─────────────────
    const addOptionBtn = page.getByTestId('add-option');
    await expect(addOptionBtn).toBeVisible();
    await safeClick(addOptionBtn);
    await safeFill(page.getByTestId('option-0'), 'Sprints');
    await safeClick(addOptionBtn);
    await safeFill(page.getByTestId('option-1'), 'Quarters');

    // Live preview switches immediately to the configured options.
    await expect(previewUnitSelect.locator('option')).toHaveCount(2);
    await expect(previewUnitSelect.locator('option')).toHaveText(['Sprints', 'Quarters']);

    // Set the label (the builder derives the field id from it), then save the entity.
    await safeFill(page.getByTestId('field-label'), 'Lead Time');
    const derivedId = await page.getByTestId('field-id').inputValue();

    const saveBuilderBtn = page.locator('mat-toolbar button').filter({ hasText: 'Save' });
    await expect(saveBuilderBtn).toBeEnabled();
    await safeClick(saveBuilderBtn);
    await expect(page.getByTestId('builder-toast')).toBeVisible();

    // ─── 3. Switch to the saved entity and create a record ─────────────────
    await safeClick(page.getByRole('button', { name: 'Clients Data' }));
    await expect(page.locator('#entitySelect option[value="duration_e2e_test"]')).toBeAttached();
    await safeSelect(page.locator('#entitySelect'), 'duration_e2e_test');

    await safeClick(page.getByRole('button', { name: '+ Add Record' }));
    await expect(page.getByTestId('form-panel')).toBeVisible();

    const amountInput = fieldPart(page, derivedId, 'input');
    const unitSelect = fieldPart(page, derivedId, 'unit');
    await expect(unitSelect.locator('option')).toHaveText(['Sprints', 'Quarters']);

    // Pick unit first, then type amount.
    await unitSelect.selectOption({ label: 'Quarters' });
    await safeFill(amountInput, '3');

    await safeClick(page.getByTestId('form-submit'));

    // Verify persisted value in localStorage.
    const saved = await page.evaluate(id => {
      const rows = JSON.parse(localStorage.getItem('de_demo_records_duration_e2e_test') ?? '[]') as Record<
        string,
        unknown
      >[];
      const row = rows[0] ?? null;
      if (!row) return null;
      for (const value of Object.values(row)) {
        if (value && typeof value === 'object' && id in (value as Record<string, unknown>)) {
          return (value as Record<string, unknown>)[id];
        }
      }
      return row[id] ?? null;
    }, derivedId);
    expect(saved).toMatchObject({ value: 3 });
    expect(typeof (saved as { unit: unknown }).unit).toBe('string');

    // ─── 4. Reopen record and verify edit + read-only display ──────────────
    await safeClick(recordButton(page, 'duration_e2e_test'));
    await expect(page.getByTestId('form-panel')).toBeVisible();
    await expect(fieldPart(page, derivedId, 'input')).toHaveValue('3');

    await safeClick(page.getByTestId('mode-data'));
    await expect(fieldPart(page, derivedId, 'value')).toContainText('3 Quarters');
  });

  test('entity loaded via Entity Manager supports default units and read-only formatting', async ({ page }) => {
    test.setTimeout(60000);

    await gotoDemo(page);
    await safeClick(page.getByRole('button', { name: 'Entity Manager' }));
    await safeClick(page.getByRole('button', { name: '+ Create New Entity' }));

    const CONFIG = {
      entity: 'sla_duration_test',
      version: 1,
      name: { en: 'SLA Duration Test' },
      tabs: [
        {
          id: 'main',
          label: { en: 'Main' },
          flatData: true,
          fields: [
            { id: 'title', type: 'text', label: { en: 'Title' }, validators: { required: true } },
            { id: 'responseSla', type: 'duration', label: { en: 'Response SLA' }, validators: { required: true } },
          ],
        },
      ],
    };

    await page.locator('textarea').first().fill(JSON.stringify(CONFIG, null, 2));
    await safeClick(page.getByRole('button', { name: 'Save Config' }));
    await expect(page.locator('#entitySelect option[value="sla_duration_test"]')).toBeAttached();
    await safeSelect(page.locator('#entitySelect'), 'sla_duration_test');

    await safeClick(page.getByRole('button', { name: '+ Add Record' }));
    await safeFill(fieldPart(page, 'title', 'input'), 'Priority 1');

    // Selecting a unit without an amount must still fail required validation on submit.
    await fieldPart(page, 'responseSla', 'unit').selectOption('hours');
    await safeClick(page.getByTestId('form-submit'));
    await expect(fieldPart(page, 'responseSla', 'error')).toBeVisible();

    // Filling the amount succeeds and stores { value: 5, unit: 'hours' }.
    await safeFill(fieldPart(page, 'responseSla', 'input'), '5');
    await safeClick(page.getByTestId('form-submit'));

    const saved = await page.evaluate(() => {
      const rows = JSON.parse(localStorage.getItem('de_demo_records_sla_duration_test') ?? '[]') as Record<
        string,
        unknown
      >[];
      return rows.find(r => r['title'] === 'Priority 1') ?? null;
    });
    expect(saved?.['responseSla']).toEqual({ value: 5, unit: 'hours' });

    await safeClick(recordButton(page, 'Priority 1'));
    await expect(page.getByTestId('form-panel')).toBeVisible();
    await safeClick(page.getByTestId('mode-data'));
    await expect(fieldPart(page, 'responseSla', 'value')).toContainText('5 hours');
  });
});
