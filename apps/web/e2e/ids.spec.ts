import { expect, test } from '@playwright/test';
import { mockMarket } from './fixtures/market';

// 같은 id가 두 번 나오면 label·aria 연결이 엉뚱한 요소로 간다
test('모든 탭에서 id가 겹치지 않는다', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  test.setTimeout(90_000);
  await mockMarket(page);
  await page.addInitScript(() => localStorage.setItem('homeready.calculator.v2', '{}'));
  await page.goto('/');
  await page.locator('[data-ready]').waitFor({ state: 'attached' });
  const groups = page.getByLabel('도구 묶음').getByRole('button');
  const problems: string[] = [];
  for (let g = 0; g < (await groups.count()); g++) {
    await groups.nth(g).click();
    const tabs = page.getByRole('tab');
    for (let t = 0; t < (await tabs.count()); t++) {
      await tabs.nth(t).click();
      if ((await tabs.nth(t).innerText()).includes('실거래가')) await page.getByRole('heading', { name: /최근 6개월/ }).waitFor();
      const dup = await page.evaluate(() => {
        const seen = new Map<string, number>();
        for (const e of document.querySelectorAll('[id]')) seen.set(e.id, (seen.get(e.id) ?? 0) + 1);
        return [...seen].filter(([, n]) => n > 1).map(([id]) => id);
      });
      if (dup.length) problems.push(`${await tabs.nth(t).innerText()}: ${dup.join(', ')}`);
    }
  }
  expect(problems).toEqual([]);
});
