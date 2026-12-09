import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test('내 데이터: 내보낸 파일을 가져오면 조건이 돌아온다', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('homeready.calculator.v2')) localStorage.setItem('homeready.calculator.v2', '{}');
  });
  await page.goto('/');
  await page.locator('#cash').fill('41000');
  await page.locator('#cash').blur();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '내보내기' }).click()]);
  const path = await download.path();
  const json = JSON.parse(readFileSync(path!, 'utf8'));
  expect(json.app).toBe('homeready');
  expect(json.data['homeready.calculator.v2'].input.cash).toBe(41000);

  // 다른 값으로 바꾼 뒤 가져오기
  await page.locator('#cash').fill('1000');
  await page.locator('#cash').blur();
  page.on('dialog', (d) => d.accept());
  await page.locator('input[type=file]').setInputFiles(path!);
  await page.waitForLoadState('load');
  await expect(page.locator('#cash')).toHaveValue('41000');
});

test('내 데이터: 다른 파일은 거절', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('homeready.calculator.v2', '{}'));
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(page.getByText('홈레디에서 내보낸 파일이 아니에요.')).toBeVisible();
});
