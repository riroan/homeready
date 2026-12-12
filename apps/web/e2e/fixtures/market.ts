import type { Page } from '@playwright/test';
import { LAWD_CODES } from '@terrahoming/engine';
import { SEOUL_DISTRICTS } from '../../lib/seoulMap';

/**
 * 테스트용 가짜 실거래가. 실제 시세가 아니다.
 * 구마다 정해진 수준에서 분위수를 만든다 (구 코드 순서로 비싸지거나 싸지지 않게 섞는다).
 */
const LEVEL: Record<string, number> = {
  '11680': 3.0, '11650': 2.8, '11710': 2.2, '11170': 2.3, '11200': 1.8, '11440': 1.6, '11740': 1.5, '11590': 1.5, '11560': 1.4,
  '11470': 1.4, '11215': 1.5, '11110': 1.3, '11140': 1.3, '11410': 1.2, '11500': 1.1, '11230': 1.0, '11380': 0.95, '11290': 1.0,
  '11620': 0.95, '11530': 0.9, '11260': 0.8, '11350': 0.85, '11545': 0.8, '11305': 0.75, '11320': 0.7,
};

const GYEONGGI = Object.values(LAWD_CODES).filter((c) => c.startsWith('41'));

export function overview(region = 'seoul') {
  const codes = region === 'gyeonggi' ? GYEONGGI : SEOUL_DISTRICTS.map((d) => d.code);
  return {
    months: 3,
    districts: codes.map((code, i) => {
      const d = { code };
      LEVEL[code] ??= 0.6 + (i % 7) * 0.15;
      const lv = LEVEL[d.code] ?? 1;
      const base = 80_000 * lv;
      return {
        code: d.code,
        count: Math.round(150 + lv * 40),
        medianPerPyeong: Math.round(4_000 * lv),
        medianMid: Math.round(base * 1.1),
        q: Array.from({ length: 21 }, (_, i) => Math.round(base * (0.45 + i * 0.06))),
        bands: Object.fromEntries(
          (['small', 'mid', 'large'] as const).map((b, k) => [
            b,
            { count: 60, medianPerPyeong: Math.round(4_000 * lv * (1 + k * 0.05)), q: Array.from({ length: 21 }, (_, i) => Math.round(base * (0.35 + k * 0.35 + i * 0.04))) },
          ]),
        ),
        // 가격 변화 −4%~+4%, 첫 곳은 비교한 짝이 적어 비워 둔다
        change: { pct: ((i % 9) - 4) / 100, pairs: i === 0 ? 2 : 12 },
        // 서울만 전세 자료가 있다 (경기는 전월세 API 실패 상황)
        ...(region === 'seoul'
          ? {
              jeonse: {
                count: 100,
                median: Math.round(base * 0.55),
                bands: { small: { count: 40, median: Math.round(base * 0.4) }, mid: { count: 50, median: Math.round(base * 0.6) }, large: { count: 10, median: Math.round(base * 0.8) } },
                ratio: 0.5 + (i % 5) * 0.03,
                pairs: 20,
              },
            }
          : {}),
      };
    }),
  };
}

export function detail(lawd: string) {
  const lv = LEVEL[lawd] ?? 1;
  const recent = Array.from({ length: 14 }, (_, i) => {
    const area = [49.9, 59.9, 84.9, 114.8][i % 4]!;
    return {
      aptName: `테스트단지${(i % 5) + 1}`,
      dong: '시험동',
      jibun: String(100 + i),
      areaM2: area,
      floor: 3 + i,
      price: Math.round(lv * area * 1_150 + i * 500),
      date: `2026-11-${String(28 - i).padStart(2, '0')}`,
      buildYear: 2000 + i,
    };
  });
  // 두 번째 거래는 푸른숲마을 59㎡를 단지 중앙값보다 15% 싸게 (시세보다 싼 거래 표시용)
  recent[1] = { ...recent[1]!, aptName: '푸른숲마을', dong: '연습동', areaM2: 59.92, buildYear: 1995, price: Math.round(lv * 70_000 * 0.85) };
  // 세 번째 거래는 테스트단지1 59㎡의 기간 안 최고가
  recent[2] = { ...recent[2]!, aptName: '테스트단지1', dong: '시험동', areaM2: 59.92, buildYear: 1996, price: Math.round(lv * 70_000 * 1.2) };
  // 최근 6개월 (이번 달 포함, 한국 시간)
  const kst = new Date(Date.now() + 9 * 3600_000);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth() - 5 + i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
  return {
    lawd,
    months: 6,
    asOf: '2026-12-09T04:05:00.000Z',
    summary: {
      count: 180,
      // 4억부터 1억 칸 (노원구 기준 대략 4억 미만 ~ 11억 이상)
      hist: { start: 40_000, step: 10_000, counts: [10, 25, 40, 45, 30, 15, 10, 5], max: 150_000 },
      medianPerPyeong: Math.round(4_000 * lv),
      bands: {
        small: { count: 70, median: Math.round(lv * 62_000) },
        mid: { count: 90, median: Math.round(lv * 96_000) },
        large: { count: 20, median: Math.round(lv * 140_000) },
      },
      monthly: months.map((month, i) => ({ month, count: 30, medianPerPyeong: Math.round(4_000 * lv * (0.96 + i * 0.012)) })),
      recent,
    },
    jeonse: {
      count: 120,
      bands: {
        small: { count: 50, median: Math.round(lv * 36_000) },
        mid: { count: 60, median: Math.round(lv * 52_000) },
        large: { count: 10, median: Math.round(lv * 70_000) },
      },
      ratio: 0.55,
      pairs: 40,
      conversionPct: 5,
      conversionPairs: 20,
      wolse: {
        count: 30,
        bands: {
          small: { count: 12, deposit: Math.round(lv * 5_000), monthly: 90 },
          mid: { count: 15, deposit: Math.round(lv * 10_000), monthly: 150 },
          large: { count: 0, deposit: 0, monthly: 0 },
        },
        byComplexArea: { '연습동|푸른숲마을|59': { count: 3, deposit: Math.round(lv * 5_000), monthly: 110 } },
      },
      // 최근 전월세 8건: 짝수는 전세, 홀수는 월세
      recent: Array.from({ length: 8 }, (_, i) => ({
        aptName: `전세단지${i + 1}`,
        dong: '시험동',
        areaM2: 59.9,
        floor: 2 + i,
        deposit: i % 2 ? 10_000 : Math.round(lv * 38_000),
        monthlyRent: i % 2 ? 120 : 0,
        date: `2026-11-${String(20 - i).padStart(2, '0')}`,
        buildYear: 2005,
        // 네 번째는 매매 자료가 있는 푸른숲마을 59㎡
        ...(i === 3 ? { aptName: '푸른숲마을', dong: '연습동', areaM2: 59.92, buildYear: 1995 } : {}),
        // 세 번째(전세)는 갱신 계약
        ...(i === 2 ? { renewal: true } : {}),
      })),
      // 테스트단지2 59㎡는 전세가율 약 88% (깡통전세 주의 목록용)
      byComplexArea: { '연습동|푸른숲마을|59': Math.round(lv * 38_000), '연습동|푸른숲마을|84': Math.round(lv * 53_000), '연습동|테스트단지2|59': Math.round(lv * 62_000) },
    },
    complexes: Array.from({ length: 9 }, (_, k) => ({
      aptName: k === 0 ? '푸른숲마을' : `테스트단지${k}`,
      dong: k % 2 ? '시험동' : '연습동',
      buildYear: 1995 + k,
      count: 12 - k,
      trades: Array.from({ length: 12 - k }, (_, i) => [
        `2026-${String(11 - (i % 5)).padStart(2, '0')}-${String(10 + (i % 15)).padStart(2, '0')}`,
        i % 2 ? 84.97 : 59.92,
        2 + i,
        // 첫 단지의 가장 최근 59㎡ 거래는 10% 싸게 (관심 단지 알림용)
        Math.round((lv * (i % 2 ? 98_000 : 70_000) + i * 300) * (k === 0 && i === 0 ? 0.9 : 1)),
      ]),
    })),
  };
}

/** 브라우저의 /api/market 요청을 가짜 자료로 바꾼다. noKey면 키가 없는 서버처럼 답한다 */
export async function mockMarket(page: Page, opts: { noKey?: boolean } = {}) {
  await page.route('**/api/market/**', async (route) => {
    const url = new URL(route.request().url());
    const last = url.pathname.split('/').pop()!;
    if (last === 'status') return route.fulfill({ json: { available: !opts.noKey } });
    if (opts.noKey) return route.fulfill({ status: 503, json: { error: 'no_key' } });
    // 빌라는 같은 모양에 이름만 바꿔 준다 (푸른숲마을 → 햇살빌라)
    const villa = url.searchParams.get('type') === 'villa';
    const asVilla = <T,>(v: T): T => (villa ? JSON.parse(JSON.stringify(v).replaceAll('푸른숲마을', '햇살빌라')) : v);
    if (last === 'search') {
      // 노원구·강남구 단지에서 이름으로 찾는다
      const q = (url.searchParams.get('q') ?? '').replace(/\s+/g, '');
      const hits = ['11350', '11680'].flatMap((code) =>
        detail(code).complexes
          .filter((c) => c.aptName.includes(q))
          .map((c) => ({ code, aptName: c.aptName, dong: c.dong, buildYear: c.buildYear, count: c.count, areaM2: 59, median: c.trades[0]![3] as number })),
      );
      return route.fulfill({ json: asVilla({ q, hits, partial: false }) });
    }
    if (last === 'overview') return route.fulfill({ json: asVilla(overview(url.searchParams.get('region') ?? 'seoul')) });
    return route.fulfill({ json: asVilla({ ...detail(last), months: Number(url.searchParams.get('months') ?? 6) }) });
  });
}
