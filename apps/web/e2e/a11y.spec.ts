import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { mockMarket } from './fixtures/market';

// 모든 도구 탭을 돌며 접근성 위반(WCAG 2.1 AA)을 검사한다
test('접근성: 첫 화면과 모든 도구 탭', async ({ page }) => {
  await mockMarket(page);
  await page.addInitScript(() => localStorage.setItem('homeready.calculator.v2', '{}'));
  await page.goto('/');
  await page.locator('[data-ready]').waitFor({ state: 'attached' });
  const found: string[] = [];
  const scan = async (where: string) => {
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    for (const v of r.violations) found.push(`${where}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target.join(' ')}`);
  };
  await scan('첫 화면');
  const groups = page.getByLabel('도구 묶음').getByRole('button');
  for (let g = 0; g < (await groups.count()); g++) {
    await groups.nth(g).click();
    const tabs = page.getByRole('tab');
    for (let i = 0; i < (await tabs.count()); i++) {
      await tabs.nth(i).click();
      await scan(await tabs.nth(i).innerText());
    }
  }
  expect([...new Set(found)]).toEqual([]);
});

test('접근성: 첫 방문 빠른 시작', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-ready]').waitFor({ state: 'attached' });
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id} ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
});

test('접근성: 다크 모드', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() => localStorage.setItem('homeready.calculator.v2', '{}'));
  await page.goto('/');
  await page.locator('[data-ready]').waitFor({ state: 'attached' });
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id} ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
});

test('접근성: 다크 모드 빠른 시작, 빈 필수 칸, 현금 부족 상태', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  const scan = async () => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations.map((v) => `${v.id} ${v.nodes[0]?.target.join(' ')}`);
  await page.goto('/');
  await page.locator('[data-ready]').waitFor({ state: 'attached' });
  // 첫 방문 빠른 시작 (빈 칸으로 제출해 필수 안내까지 띄운다)
  await page.getByRole('button', { name: '얼마까지 되는지 보기' }).click();
  expect(await scan()).toEqual([]);
  await page.evaluate(() => localStorage.setItem('homeready.calculator.v2', '{}'));
  await page.reload();
  await page.locator('[data-ready]').waitFor({ state: 'attached' });
  // 필수 칸을 비워 결과가 멈춘 상태
  await page.locator('#income').fill('');
  await page.locator('#rate').focus();
  expect(await scan()).toEqual([]);
  // 얼마짜리까지 모드에서 현금이 모자란 상태
  await page.locator('#income').fill('6000');
  await page.getByRole('button', { name: '얼마짜리까지 되나' }).click();
  await page.locator('#cash').fill('0');
  await page.locator('#rate').focus();
  await expect(page.getByText('현금 부족', { exact: true }).first()).toBeVisible();
  expect(await scan()).toEqual([]);
});
