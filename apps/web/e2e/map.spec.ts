import { expect, test, type Page } from '@playwright/test';

// 카카오 SDK 대신 쓰는 가짜. 실제처럼 핀을 폭 0인 층 안의 position:absolute 자리에 붙이고, setLevel 하면 idle을 다시 부른다
const FAKE_SDK = `
window.kakao = { maps: {
  load(cb) { cb(); },
  LatLng: function (lat, lng) { this.getLat = () => lat; this.getLng = () => lng; },
  Map: function (el, o) {
    let lv = o.level; const ls = []; const layer = document.createElement('div');
    layer.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;';
    el.style.position = 'relative'; el.appendChild(layer); this._layer = layer; this._ls = ls;
    this.getLevel = () => lv;
    this.getBounds = () => ({ getSouthWest: () => new window.kakao.maps.LatLng(37.4, 126.8), getNorthEast: () => new window.kakao.maps.LatLng(37.7, 127.2) });
    this.setLevel = (l) => { lv = l; ls.forEach((f) => setTimeout(f)); };
    this.setCenter = () => {}; this.relayout = () => {}; this.addControl = () => {};
    this.getCenter = () => o.center;
  },
  CustomOverlay: function (o) {
    const w = document.createElement('div'); w.style.cssText = 'position:absolute;left:80px;top:140px;'; w.appendChild(o.content);
    this.setMap = (m) => { if (m) m._layer.appendChild(w); else w.remove(); };
  },
  event: { addListener(m, e, cb) { m._ls.push(cb); } },
  ZoomControl: function () {}, ControlPosition: { RIGHT: 0 },
} };`;

async function mockMap(page: Page, { villa = false } = {}) {
  await page.route('https://dapi.kakao.com/**', (r) => r.fulfill({ contentType: 'application/javascript', body: FAKE_SDK }));
  await page.route('**/api/market/status', (r) => r.fulfill({ json: { available: true, kakaoJsKey: 'test' } }));
  await page.route('**/api/market/map?**', (r) => {
    const u = new URL(r.request().url());
    const level = u.searchParams.get('level');
    // 기본은 빌라 자료가 아직 하나도 없다. 있으면 구·동까지만 (빌라는 단지 좌표가 없다)
    if (u.searchParams.get('type') === 'villa' && (!villa || level === 'complex')) return r.fulfill({ json: { level, items: [] } });
    const items =
      level === 'gu' ? [{ id: '11680', name: '강남구', lat: 37.5, lng: 127.05, deals: 300, medianPrice: 250000, perPyeong: 8000 }]
      : level === 'dong' ? [{ id: '11680:역삼동', name: '역삼동', lat: 37.5, lng: 127.04, deals: 50, medianPrice: 200000, perPyeong: 7000 }]
      : [{ id: 'c1', lawd: '11680', jibun: '1', name: '가단지', lat: 37.5, lng: 127.04, deals: 12, lastPrice: 95000, lastArea: 84.9, lastDate: '2026-11-07', perPyeong: 3700, dong: '역삼동', buildYear: 2015 }];
    return r.fulfill({ json: { level, items, ...(level === 'gu' ? { updatedAt: '2026-12-09T19:30:00Z' } : {}) } });
  });
  await page.route('**/api/market/complex-trades?**', (r) =>
    r.fulfill({ json: { trades: [{ date: '2026-11-07', price: 95000, areaM2: 84.9, floor: 12 }, { date: '2026-09-20', price: 91000, areaM2: 59.9, floor: 3 }] } }));
  await page.route('**/api/market/complexes?**', (r) => {
    const q = new URL(r.request().url()).searchParams.get('q') ?? '';
    const all = [{ id: 'c1', lawd: '11680', jibun: '1', name: '가단지', gu: '강남구', dong: '역삼동', lat: 37.5, lng: 127.04, deals: 12, lastPrice: 95000, lastArea: 84.9, lastDate: '2026-11-07', perPyeong: 3700 }];
    return r.fulfill({ json: { items: all.filter((x) => x.name.includes(q)) } });
  });
}

test('시세 지도: 단지를 누르면 카드가 지도 위에 보이고, 자료가 없는 종류는 지도 위에 알린다', async ({ page }) => {
  await mockMap(page);
  // 키가 작은 휴대폰(iPhone SE): 지도 아래쪽이 첫 화면 밖으로 나간다
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/map');
  // 핀이 세로로 눌리지 않고 글자 폭만큼 넓다 (iOS에서 '강남구'가 핀 밖으로 삐져나왔다)
  const pin = page.getByRole('button', { name: /^강남구/ });
  await expect(pin).toHaveText('강남8,000만');
  expect((await pin.boundingBox())!.width).toBeGreaterThan(50);
  await pin.click();
  await page.getByRole('button', { name: /^역삼동/ }).click();
  await page.getByRole('button', { name: /^가단지 최근 거래/ }).click();
  // 카드는 지도 위에 뜨고, 지도 아래쪽이 화면 밖이면 화면 안으로 당겨진다
  const card = page.getByRole('dialog', { name: '가단지 최근 거래' });
  await expect(card).toBeInViewport();
  await expect(card.getByRole('button', { name: '이 값으로 살 수 있나 보기' })).toBeInViewport({ ratio: 1 });
  await card.getByRole('button', { name: '닫기' }).click();
  await expect(card).toBeHidden();

  await page.getByRole('button', { name: '빌라' }).click();
  await expect(page.getByRole('status').filter({ hasText: '아직 모은 빌라 실거래가 없어요.' })).toBeInViewport();
});

test('시세 지도: 빌라는 단지 단계에서 동까지만 보인다고 알린다', async ({ page }) => {
  await mockMap(page, { villa: true });
  await page.goto('/map');
  await page.getByRole('button', { name: /^강남구/ }).click();
  await page.getByRole('button', { name: /^역삼동/ }).click();
  await page.getByRole('button', { name: '빌라' }).click();
  await expect(page.getByRole('status').filter({ hasText: '빌라는 단지별 위치가 없어 동까지만 보여요.' })).toBeVisible();
});

test('시세 지도: 계산기 조건이 있으면 초록색 기준 금액을 보여 준다', async ({ page }) => {
  await mockMap(page);
  await page.goto('/');
  await page.locator('[data-ready]').waitFor({ state: 'attached' });
  await page.locator('#qs-cash').fill('30000');
  await page.locator('#qs-income').fill('8000');
  await page.getByRole('button', { name: '얼마까지 되는지 보기' }).click();
  await expect(page.getByText('살 수 있는 최대 매매가', { exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: '화면' }).getByRole('link', { name: '시세 지도' }).click();
  // 단지 카드는 최근 거래가를 내 최대 매매가와 바로 비교해 준다 (가단지 9.5억)
  await page.getByRole('button', { name: /^강남구/ }).click();
  await page.getByRole('button', { name: /^역삼동/ }).click();
  await page.getByRole('button', { name: /^가단지 최근 거래/ }).click();
  await expect(page.getByRole('dialog', { name: '가단지 최근 거래' }).getByText(/내 최대 매매가(보다 .+ 비싸요| 안이에요)/)).toBeVisible();
  // 살 수 있는 곳만: 가단지(9.5억)는 최대 매매가를 넘어 숨는다
  await page.getByRole('dialog', { name: '가단지 최근 거래' }).getByRole('button', { name: '닫기' }).click();
  await page.getByRole('checkbox', { name: '살 수 있는 곳만' }).check();
  await expect(page.getByRole('button', { name: /^가단지 최근 거래/ })).toBeHidden();
  await expect(page.getByText(/최대 매매가 안의 단지가 없어요/)).toBeVisible();
  // 다시 들어와도 켜진 채로
  await page.reload();
  await expect(page.getByRole('checkbox', { name: '살 수 있는 곳만' })).toBeChecked();
  await page.getByRole('checkbox', { name: '살 수 있는 곳만' }).uncheck();
  await expect(page.getByRole('button', { name: /^가단지 최근 거래/ })).toBeVisible();
});

test('시세 지도: 계산기에 다녀와도 보던 확대 단계로 돌아온다', async ({ page }) => {
  await mockMap(page);
  await page.goto('/map');
  await page.getByRole('button', { name: /^강남구/ }).click();
  await page.getByRole('button', { name: /^역삼동/ }).click();
  await page.getByRole('button', { name: /^가단지 최근 거래/ }).click();
  await page.getByRole('button', { name: '이 값으로 살 수 있나 보기' }).click();
  await page.locator('[data-ready]').waitFor({ state: 'attached' });
  await page.goBack();
  await expect(page.getByRole('button', { name: /^가단지 최근 거래/ })).toBeVisible();
});

test('시세 지도: 단지 이름으로 찾으면 그 단지로 가서 카드를 연다', async ({ page }) => {
  await mockMap(page);
  await page.goto('/map');
  const box = page.getByRole('searchbox', { name: '단지 이름으로 찾기' });
  await box.fill('없는단지');
  await expect(page.getByText(/찾는 단지가 없어요/)).toBeVisible();
  await box.fill('가단');
  await page.getByRole('list', { name: '찾은 단지' }).getByRole('button', { name: /가단지 강남구 역삼동/ }).click();
  await expect(page.getByRole('dialog', { name: '가단지 최근 거래' })).toBeVisible();
  await page.getByText('최근 거래 2건').click();
  await expect(page.getByRole('list', { name: '최근 거래' }).getByText('26-09-20 · 59.9㎡ · 3층')).toBeVisible();
  await expect(page.getByRole('link', { name: '카카오맵에서 주변 보기' })).toHaveAttribute('href', 'https://map.kakao.com/link/map/%EA%B0%80%EB%8B%A8%EC%A7%80,37.5,127.04');
  await expect(box).toHaveValue('');
  // 빌라에서는 단지 검색을 숨긴다 (빌라는 단지 좌표가 없다)
  await page.getByRole('button', { name: '빌라' }).click();
  await expect(box).toBeHidden();
});

test('시세 지도: 내 위치를 누르면 그 주변 단지로 간다', async ({ page, context }) => {
  await mockMap(page);
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 37.5, longitude: 127.04 });
  await page.goto('/map');
  await page.getByRole('button', { name: '내 위치' }).click();
  await expect(page.getByRole('button', { name: /^가단지 최근 거래/ })).toBeVisible();
});

test('분양 지도: 진행 중인 공고만 핀으로, 누르면 일정과 주택형별 분양가, 분양가를 계산기로', async ({ page }) => {
  await mockMap(page);
  const kst = (d: number) => new Date(Date.now() + 9 * 3600_000 + d * 86_400_000).toISOString().slice(0, 10);
  const base = { kind: 'apt', region: '서울', units: 500, url: 'https://www.applyhome.co.kr/x', moveIn: '202906', lat: 37.5, lng: 127.04 };
  await page.route('**/api/market/presales', (r) =>
    r.fulfill({
      json: {
        items: [
          { ...base, id: 'p1', name: '새단지', address: '서울특별시 강남구 역삼동 1', noticeDate: kst(-3), receiptBegin: kst(5), receiptEnd: kst(7), winnerDate: kst(14), contractBegin: kst(30), contractEnd: kst(32),
            models: [{ type: '084.9800A', areaM2: 84.98, units: 120, price: 98000 }, { type: '059.9900A', areaM2: 59.99, units: 80, price: 72000 }], minPrice: 72000, maxPrice: 98000 },
          { ...base, id: 'p2', name: '끝난단지', address: '서울특별시 강남구 역삼동 2', noticeDate: kst(-80), receiptBegin: kst(-70), receiptEnd: kst(-68), winnerDate: kst(-60), contractBegin: kst(-50), contractEnd: kst(-48), models: [], minPrice: null, maxPrice: null },
        ],
      },
    }));
  await page.goto('/map');
  await page.getByRole('group', { name: '주택 종류' }).getByRole('button', { name: '분양' }).click();
  await expect(page.getByRole('region', { name: '분양 공고 지도' })).toBeVisible();
  const pin = page.getByRole('button', { name: /^새단지 분양 접수 D-5/ });
  await expect(pin).toBeVisible();
  await expect(page.getByRole('button', { name: /^끝난단지/ })).toHaveCount(0);
  await page.getByLabel('마감한 공고도').check();
  await expect(page.getByRole('button', { name: /^끝난단지 분양 마감/ })).toBeVisible();
  // 가짜 지도는 핀을 한 자리에 겹쳐 놓는다
  await page.getByLabel('마감한 공고도').uncheck();
  await pin.click();
  const card = page.getByRole('dialog', { name: '새단지 분양 공고' });
  await expect(card).toContainText('청약 접수');
  await expect(card).toContainText('2029년 6월');
  await expect(card.getByRole('link', { name: '청약홈 공고 보기' })).toHaveAttribute('href', 'https://www.applyhome.co.kr/x');
  await card.getByRole('button', { name: /059\.9900A .*살 수 있나 보기/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#price')).toHaveValue('72000');
});

test('시세 지도: 건축연도 필터는 단지 단계에서 서버에 넘기고, 다시 열어도 기억한다', async ({ page }) => {
  await mockMap(page);
  const urls: string[] = [];
  page.on('request', (r) => r.url().includes('/api/market/map?') && urls.push(r.url()));
  await page.goto('/map');
  await page.getByText('필터', { exact: true }).click();
  await page.locator('#map-built').click();
  await page.getByRole('option', { name: '10년 이내' }).click();
  await expect(page.getByRole('status')).toContainText('단지가 보일 만큼 확대하면');
  await page.getByRole('button', { name: /^강남구/ }).click();
  await page.getByRole('button', { name: /^역삼동/ }).click();
  await page.getByRole('button', { name: /^가단지 최근 거래/ }).click();
  await expect(page.getByRole('dialog', { name: '가단지 최근 거래' })).toContainText('2015년 준공');
  expect(urls.filter((u) => u.includes('level=complex')).every((u) => u.includes('built=10'))).toBe(true);
  expect(urls.some((u) => u.includes('level=gu') && u.includes('built'))).toBe(false);
  await page.reload();
  await expect(page.getByText('필터 · 10년 이내')).toBeVisible();
  await page.getByText('필터 · 10년 이내').click();
  await expect(page.locator('#map-built')).toContainText('10년 이내');
});

test('분양 지도: 평형·분양가·세대수·입주 시기로 거르고, 다음 접속에도 기억한다', async ({ page }) => {
  await mockMap(page);
  const kst = (d: number) => new Date(Date.now() + 9 * 3600_000 + d * 86_400_000).toISOString().slice(0, 10);
  const base = { kind: 'apt', region: '서울', url: 'https://www.applyhome.co.kr/x', lat: 37.5, lng: 127.04, address: '서울특별시 강남구 역삼동 1', noticeDate: kst(-3), receiptBegin: kst(5), receiptEnd: kst(7), winnerDate: kst(14), contractBegin: kst(30), contractEnd: kst(32) };
  const y = Number(kst(0).slice(0, 4));
  await page.route('**/api/market/presales', (r) =>
    r.fulfill({
      json: {
        items: [
          { ...base, id: 'p1', name: '새단지', units: 500, moveIn: `${y + 1}06`, models: [{ type: '084.9800A', areaM2: 84.98, units: 120, price: 98000 }, { type: '059.9900A', areaM2: 59.99, units: 80, price: 72000 }], minPrice: 72000, maxPrice: 98000 },
          { ...base, id: 'p3', name: '큰단지', units: 1200, moveIn: `${y + 5}06`, models: [{ type: '114.0000A', areaM2: 114, units: 1200, price: 150000 }], minPrice: 150000, maxPrice: 150000 },
        ],
      },
    }));
  await page.goto('/map');
  await page.getByRole('group', { name: '주택 종류' }).getByRole('button', { name: '분양' }).click();
  await expect(page.getByRole('button', { name: /^큰단지 분양/ })).toBeVisible();
  await page.getByText('필터', { exact: true }).click();
  // 85㎡ 초과: 새단지는 85㎡ 넘는 주택형이 없다
  await page.locator('#presale-band').click();
  await page.getByRole('option', { name: '85㎡ 초과' }).click();
  await expect(page.getByRole('button', { name: /^새단지 분양/ })).toHaveCount(0);
  // 평형을 되돌리고 분양가 6~9억: 새단지는 7.2억 주택형만 맞고(9.8억은 빠짐), 큰단지(15억)는 숨는다
  await page.locator('#presale-band').click();
  await page.getByRole('option', { name: '전체' }).click();
  await page.locator('#presale-price').click();
  await page.getByRole('option', { name: '6~9억' }).click();
  await expect(page.getByRole('button', { name: /^새단지 분양 .*최저 분양가 7억 2,000만/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^큰단지 분양/ })).toHaveCount(0);
  // 1000세대 이상까지 걸면 맞는 공고가 없다
  await page.locator('#presale-units').click();
  await page.getByRole('option', { name: '1000세대 이상' }).click();
  await expect(page.getByRole('status')).toContainText('필터에 맞는 분양 공고가 없어요');
  await page.reload();
  await page.getByRole('group', { name: '주택 종류' }).getByRole('button', { name: '분양' }).click();
  await expect(page.getByText('필터 · 2개 적용')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('필터에 맞는 분양 공고가 없어요');
  await page.getByText('필터 · 2개 적용').click();
  await page.getByRole('button', { name: '필터 지우기' }).click();
  // 입주 시기 4년 넘게: 큰단지만
  await page.locator('#presale-movein').click();
  await page.getByRole('option', { name: '4년 넘게' }).click();
  await expect(page.getByRole('button', { name: /^큰단지 분양/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^새단지 분양/ })).toHaveCount(0);
});
