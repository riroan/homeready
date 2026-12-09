import { expect, test, type Page } from '@playwright/test';

// 첫 방문이 아닌 상태(예시값)로 시작
async function openWithExample(page: Page) {
  await page.addInitScript(() => {
    if (!localStorage.getItem('homeready.calculator.v2')) localStorage.setItem('homeready.calculator.v2', '{}');
  });
  await page.goto('/');
}

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

test('첫 방문: 네 가지 입력 후 최대 매매가', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '처음이면 네 가지만 알려 주세요' })).toBeVisible();
  await page.locator('#qs-cash').fill('30000');
  await page.locator('#qs-income').fill('8000');
  await page.getByRole('button', { name: '얼마까지 되는지 보기' }).click();
  await expect(page.getByRole('heading', { name: '처음이면 네 가지만 알려 주세요' })).toBeHidden();
  await expect(page.getByText('살 수 있는 최대 매매가', { exact: true })).toBeVisible();
  await expect(page.locator('#cash')).toHaveValue('30000');
  expect(errors).toEqual([]);
});

test('예시값: 서울 9억, 한도 3억 7,700만, DSR이 결정', async ({ page }) => {
  const errors = collectErrors(page);
  await openWithExample(page);
  await expect(page.getByText('3억 7,700만').first()).toBeVisible();
  await expect(page.getByText('DSR이 결정').first()).toBeVisible();
  await expect(page.getByLabel('자산 준비 단계')).toContainText('3/5');
  expect(errors).toEqual([]);
});

test('모든 도구 탭이 오류 없이 열리고 가로로 넘치지 않는다', async ({ page }) => {
  const errors = collectErrors(page);
  await openWithExample(page);
  const groups = page.getByLabel('도구 묶음').getByRole('button');
  const n = await groups.count();
  expect(n).toBe(4);
  let opened = 0;
  for (let g = 0; g < n; g++) {
    await groups.nth(g).click();
    const tabs = page.getByRole('tab');
    const tn = await tabs.count();
    for (let i = 0; i < tn; i++) {
      await tabs.nth(i).click();
      await expect(page.getByRole('tabpanel')).toBeVisible();
      opened++;
    }
  }
  expect(opened).toBeGreaterThanOrEqual(11);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  expect(errors).toEqual([]);
});

test('입력을 바꾸면 결과가 바뀌고 새로고침해도 남는다', async ({ page }) => {
  await openWithExample(page);
  await page.locator('#income').fill('15000');
  // 소득이 늘면 DSR 대신 총액 한도(서울 15억 이하 6억)가 막는다
  await expect(page.getByText('총액 한도가 결정').first()).toBeVisible();
  await page.reload();
  await expect(page.locator('#income')).toHaveValue('15000');
});

test('헬스체크', async ({ request }) => {
  const r = await request.get('/healthz');
  expect(r.ok()).toBe(true);
  expect(await r.text()).toBe('ok');
});

test('키보드: 화살표로 탭 이동', async ({ page }) => {
  await openWithExample(page);
  await page.getByRole('tab', { name: '한도 늘리기' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: '정책대출' })).toBeFocused();
  await expect(page.getByRole('tab', { name: '정책대출' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: '상환 계획' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: '한도 늘리기' })).toBeFocused();
});
