import { expect, type Page } from '@playwright/test';

/** Exercise the real power-on and Windows user login for legacy application regressions. */
export async function enterDesktop(page: Page) {
  const user = page.locator('.xp-logon-account');
  await expect(user).toBeVisible({ timeout: 15_000 });
  await user.click();
  await expect(page.locator('.xp-startup')).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator('.vfs-loading')).toBeHidden({ timeout: 10_000 });
  await expect(page.locator('.start-button')).toBeEnabled();
  // Legacy document regressions deliberately prepare their old dirty/minimized
  // application fixture through real UI. The full computer spec tests a clean boot.
  await page.locator('.start-button').click();
  await page.locator('.start-menu').getByRole('button', { name: /记事本/ }).click();
  const note = page.locator('.xp-window[data-app="notepad"]');
  const editor = note.locator('textarea');
  await editor.press('End');
  await editor.press('Space');
  await editor.press('Backspace');
  await note.getByRole('button', { name: '最小化', exact: true }).click();
}

export async function connectAndLoginOo(page: Page) {
  await page.locator('.desktop-icon').filter({ hasText: /^宽带连接$/ }).dblclick();
  const broadband = page.locator('.xp-window[data-app="broadband"]');
  await broadband.getByRole('button', { name: '连接(C)', exact: true }).click();
  await expect(broadband).toHaveCount(0, { timeout: 5000 });
  await page.locator('.desktop-icon').filter({ hasText: /^QQ$/ }).dblclick();
  const login = page.locator('.xp-window[data-app="oo-login"]');
  await login.getByLabel('QQ密码', { exact: true }).fill('xiaomo08');
  await login.getByRole('button', { name: '登录(L)', exact: true }).click();
  const panel = page.locator('.xp-window[data-app="oo-main"]');
  await expect(panel).toBeVisible({ timeout: 5000 });
  await panel.locator('[data-oo-conversation="akai"]').dblclick();
  await expect(page.locator('.xp-window[data-app="oo"] [data-conversation-id="akai"]')).toBeVisible();
}
