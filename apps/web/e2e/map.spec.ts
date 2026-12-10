import { expect, test, type Page } from '@playwright/test';

// 카카오 SDK 대신 쓰는 가짜: 지도 칸 안에 핀(버튼)을 그대로 붙이고, setLevel 하면 idle을 다시 부른다
const FAKE_SDK = `
window.kakao = { maps: {
  load(cb) { cb(); },
  LatLng: function (lat, lng) { this.getLat = () => lat; this.getLng = () => lng; },
  Map: function (el, o) {
    let lv = o.level; const ls = []; const layer = document.createElement('div');
    el.appendChild(layer); this._layer = layer; this._ls = ls;
    this.getLevel = () => lv;
    this.getBounds = () => ({ getSouthWest: () => new window.kakao.maps.LatLng(37.4, 126.8), getNorthEast: () => new window.kakao.maps.LatLng(37.7, 127.2) });
    this.setLevel = (l) => { lv = l; ls.forEach((f) => setTimeout(f)); };
    this.setCenter = () => {}; this.relayout = () => {};
  },
  CustomOverlay: function (o) { this.setMap = (m) => { if (m) m._layer.appendChild(o.content); else o.content.remove(); }; },
  event: { addListener(m, e, cb) { m._ls.push(cb); } },
} };`;

async function mockMap(page: Page) {
  await page.route('https://dapi.kakao.com/**', (r) => r.fulfill({ contentType: 'application/javascript', body: FAKE_SDK }));
  await page.route('**/api/market/status', (r) => r.fulfill({ json: { available: true, kakaoJsKey: 'test' } }));
  await page.route('**/api/market/map?**', (r) => {
    const u = new URL(r.request().url());
    const level = u.searchParams.get('level');
    // 빌라 자료는 아직 하나도 없다
    if (u.searchParams.get('type') === 'villa') return r.fulfill({ json: { level, items: [] } });
    const items =
      level === 'gu' ? [{ id: '11680', name: '강남구', lat: 37.5, lng: 127.05, deals: 300, medianPrice: 250000, perPyeong: 8000 }]
      : level === 'dong' ? [{ id: '11680:역삼동', name: '역삼동', lat: 37.5, lng: 127.04, deals: 50, medianPrice: 200000, perPyeong: 7000 }]
      : [{ id: 'c1', name: '가단지', lat: 37.5, lng: 127.04, deals: 12, lastPrice: 95000, lastArea: 84.9, lastDate: '2026-11-07', perPyeong: 3700, dong: '역삼동' }];
    return r.fulfill({ json: { level, items } });
  });
}

test('시세 지도: 단지를 누르면 카드가 지도 위에 보이고, 자료가 없는 종류는 지도 위에 알린다', async ({ page }) => {
  await mockMap(page);
  await page.goto('/map');
  await page.getByRole('button', { name: /^강남구/ }).click();
  await page.getByRole('button', { name: /^역삼동/ }).click();
  await page.getByRole('button', { name: /^가단지 최근 거래/ }).click();
  // 지도가 화면만큼 커도 카드는 지도 위에 떠서 스크롤 없이 보인다
  const card = page.getByRole('dialog', { name: '가단지 최근 거래' });
  await expect(card).toBeInViewport();
  await expect(card.getByRole('button', { name: '이 값으로 살 수 있나 보기' })).toBeInViewport();
  await card.getByRole('button', { name: '닫기' }).click();
  await expect(card).toBeHidden();

  await page.getByRole('button', { name: '빌라' }).click();
  await expect(page.getByRole('status').filter({ hasText: '아직 모은 빌라 실거래가 없어요.' })).toBeInViewport();
});
