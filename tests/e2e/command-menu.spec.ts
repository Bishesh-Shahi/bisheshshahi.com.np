import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  // Island hydrates on idle; Astro removes the `ssr` attribute once hydrated
  await page.waitForFunction(() => {
    const island = document.querySelector('dialog.cmdk')?.closest('astro-island');
    return !!island && !island.hasAttribute('ssr');
  });
});

test('Ctrl+K opens with focus in the input; Esc closes', async ({ page }) => {
  await page.keyboard.press('Control+k');
  const dialog = page.locator('dialog.cmdk');
  await expect(dialog).toHaveAttribute('open', '');
  await expect(page.getByRole('combobox')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toHaveAttribute('open', '');
});

test('focus returns to the trigger after closing', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const trigger = page.locator('[data-cmdk-trigger]');
  await trigger.click();
  await expect(page.getByRole('combobox')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('typing filters; arrows move the active option; Enter navigates', async ({ page }) => {
  await page.keyboard.press('Control+k');
  const input = page.getByRole('combobox');
  await input.fill('research');
  await expect(page.getByRole('option')).toHaveCount(1);
  await expect(page.getByRole('option').first()).toHaveText(/Research/);
  await input.fill('theme');
  const first = await input.getAttribute('aria-activedescendant');
  await page.keyboard.press('ArrowDown');
  expect(await input.getAttribute('aria-activedescendant')).not.toBe(first);
  await input.fill('research');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#research$/);
});

test('shortcut does not fire while typing in another field', async ({ page }) => {
  await page.evaluate(() => {
    const i = document.createElement('input');
    i.id = 'other';
    document.body.prepend(i);
  });
  await page.locator('#other').focus();
  await page.keyboard.press('Control+k');
  await expect(page.locator('dialog.cmdk')).not.toHaveAttribute('open', '');
});
