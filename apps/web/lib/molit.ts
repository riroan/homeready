import { parseRentsXml, parseTradesXml, recentDealMonths, withLotInName, type Rent, type Trade } from '@homeready/engine';

/**
 * 국토교통부 아파트 매매 실거래가 (공공데이터포털).
 * 키는 MOLIT_SERVICE_KEY 환경 변수로 받는다 (인코딩/디코딩 키 모두 가능).
 * 같은 구·월 조회는 메모리에 12시간 둔다. 지난달 이전 자료는 거의 안 바뀌므로 더 오래 둔다.
 */
const ENDPOINTS = {
  trade: 'https://apis.data.go.kr/1613000/RTMSDataSvcAptTrade/getRTMSDataSvcAptTrade',
  rent: 'https://apis.data.go.kr/1613000/RTMSDataSvcAptRent/getRTMSDataSvcAptRent',
  // 연립다세대(빌라). 응답 모양은 아파트와 같고 단지명이 mhouseNm이다
  villaTrade: 'https://apis.data.go.kr/1613000/RTMSDataSvcRHTrade/getRTMSDataSvcRHTrade',
  villaRent: 'https://apis.data.go.kr/1613000/RTMSDataSvcRHRent/getRTMSDataSvcRHRent',
} as const;
type Kind = keyof typeof ENDPOINTS;
type Row<K extends Kind> = K extends 'trade' | 'villaTrade' ? Trade : Rent;
export type HouseType = 'apt' | 'villa';
export const parseHouseType = (v: string | null): HouseType => (v === 'villa' ? 'villa' : 'apt');
export const tradeKind = (t: HouseType) => (t === 'villa' ? 'villaTrade' : 'trade');
const rentKind = (t: HouseType) => (t === 'villa' ? 'villaRent' : 'rent');
const isTradeKind = (k: Kind) => k === 'trade' || k === 'villaTrade';
const ROWS = 1000;
const MAX_PAGES = 5;
const TTL_CURRENT = 12 * 3600_000;
const TTL_PAST = 3 * 24 * 3600_000;
const FAIL_TTL = 60_000;
/** 키 미등록·권한 없음·호출 한도 초과는 금방 안 풀리므로 30분 기억한다 */
const FAIL_TTL_AUTH = 30 * 60_000;
export const isAuthError = (msg: string) => /NOT[ _]REGISTERED|ACCESS[ _]DENIED|LIMITED[ _]NUMBER|EXCEEDS|API (401|403|429)\b|오류: (20|22|30|31) /.test(msg);

export class MarketError extends Error {
  constructor(public code: 'no_key' | 'upstream', message: string) {
    super(message);
  }
}

export const hasKey = () => Boolean(process.env.MOLIT_SERVICE_KEY?.trim());

function keyParam(): string {
  const key = process.env.MOLIT_SERVICE_KEY?.trim();
  if (!key) throw new MarketError('no_key', 'MOLIT_SERVICE_KEY가 없습니다.');
  // 인코딩 키(%가 들어 있음)는 그대로, 디코딩 키는 인코딩해서 보낸다
  return key.includes('%') ? key : encodeURIComponent(key);
}

/** ok: 마지막으로 성공한 값 (새로 받다 실패하면 이걸 대신 준다) */
const cache = new Map<string, { at: number; ttl: number; value: Promise<unknown[]>; ok?: unknown[]; okAt?: number }>();

async function fetchMonthUncached<K extends Kind>(kind: K, lawd: string, ymd: string): Promise<Row<K>[]> {
  const out: Row<K>[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = `${ENDPOINTS[kind]}?serviceKey=${keyParam()}&LAWD_CD=${lawd}&DEAL_YMD=${ymd}&numOfRows=${ROWS}&pageNo=${page}`;
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new MarketError('upstream', `${kind} API ${res.status}`);
    const text = await res.text();
    const parsed = isTradeKind(kind) ? parseTradesXml(text) : parseRentsXml(text);
    if (!parsed.ok) throw new MarketError('upstream', `${kind} API 오류: ${parsed.error}`);
    out.push(...((isTradeKind(kind) ? (parsed as ReturnType<typeof parseTradesXml>).trades : (parsed as ReturnType<typeof parseRentsXml>).rents) as Row<K>[]));
    if (page * ROWS >= parsed.totalCount) break;
  }
  return out;
}

export function fetchMonth<K extends Kind>(kind: K, lawd: string, ymd: string, now = Date.now()): Promise<Row<K>[]> {
  const k = `${kind}:${lawd}:${ymd}`;
  const hit = cache.get(k);
  if (hit && now - hit.at < hit.ttl) {
    cache.delete(k); // 최근에 쓴 것을 뒤로
    cache.set(k, hit);
    return hit.value as Promise<Row<K>[]>;
  }
  const stale = hit?.ok;
  const staleAt = hit?.okAt;
  const current = ymd >= recentDealMonths(2)[0]!; // 이번 달·지난달은 신고가 계속 들어온다
  const entry: { at: number; ttl: number; value: Promise<unknown[]>; ok?: unknown[]; okAt?: number } = {
    at: now,
    ttl: current ? TTL_CURRENT : TTL_PAST,
    ok: stale,
    okAt: staleAt,
    value: Promise.resolve([]),
  };
  entry.value = fetchMonthUncached(kind, lawd, ymd).then(
    (rows) => {
      entry.ok = rows;
      entry.okAt = Date.now();
      return rows;
    },
    (e: unknown) => {
      // 실패는 1분만 기억한다 (호출 한도 초과 때 계속 두드리지 않게). 예전 값이 있으면 그걸 준다
      entry.ttl = e instanceof Error && isAuthError(e.message) ? FAIL_TTL_AUTH : FAIL_TTL;
      if (stale) {
        console.warn(`[market] ${k} 새로 받기 실패, 예전 자료 사용:`, e instanceof Error ? e.message : e);
        return stale;
      }
      throw e;
    },
  );
  cache.delete(k); // 최근에 쓴 것을 뒤로 (오래된 것부터 지운다)
  cache.set(k, entry);
  if (cache.size > 2000) cache.delete(cache.keys().next().value!);
  return entry.value as Promise<Row<K>[]>;
}

/** 최근 n개월 자료 중 가장 오래전에 받은 시각 (받은 적 없으면 null) */
export function dataAsOf(kind: Kind, lawd: string, months: number): string | null {
  let min = Infinity;
  for (const ymd of recentDealMonths(months)) {
    const at = cache.get(`${kind}:${lawd}:${ymd}`)?.okAt;
    if (at === undefined) return null;
    min = Math.min(min, at);
  }
  return Number.isFinite(min) ? new Date(min).toISOString() : null;
}

/** 동시에 n개까지만 실행 */
export async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]!);
      }
    }),
  );
  return out;
}

export async function fetchTrades(lawd: string, months: number, type: HouseType = 'apt'): Promise<Trade[]> {
  const list = await pool(recentDealMonths(months), 3, (ymd) => fetchMonth(tradeKind(type), lawd, ymd));
  return type === 'villa' ? withLotInName(list.flat()) : list.flat();
}

let lastRentWarn = 0;
/** 전월세. 활용 신청을 따로 해야 하는 API라 실패하면 null (매매 시세는 그대로 보여 준다) */
export async function fetchRentsOrNull(lawd: string, months: number, type: HouseType = 'apt'): Promise<Rent[] | null> {
  try {
    const list = await pool(recentDealMonths(months), 3, (ymd) => fetchMonth(rentKind(type), lawd, ymd));
    return type === 'villa' ? withLotInName(list.flat()) : list.flat();
  } catch (e) {
    // 전월세 API를 신청하지 않았으면 모든 구가 실패하므로 10분에 한 번만 남긴다
    if (Date.now() - lastRentWarn > 600_000) {
      lastRentWarn = Date.now();
      console.warn(`[market] ${type === 'villa' ? '빌라 ' : ''}전월세 조회 실패 (전세 정보 없이 보여 줌)`, e instanceof Error ? e.message : e);
    }
    return null;
  }
}

export const VALID_LAWD = /^\d{5}$/;
export const clampMonths = (v: string | null, def: number) => Math.min(12, Math.max(1, Number(v) || def));

export function errorResponse(e: unknown) {
  if (e instanceof MarketError && e.code === 'no_key') return Response.json({ error: 'no_key' }, { status: 503 });
  console.error('[market]', e);
  return Response.json({ error: 'upstream' }, { status: 502 });
}

/** 지도 첫 화면(서울 25개 구와 경기 규제지역, 최근 3개월 매매·전월세)을 미리 받는다 */
export async function warmOverview() {
  const { SEOUL_DISTRICTS } = await import('./seoulMap');
  const { GYEONGGI_DISTRICTS } = await import('./capitalMap');
  const t0 = Date.now();
  const all = [...SEOUL_DISTRICTS, ...GYEONGGI_DISTRICTS];
  const results = await pool(all, 4, (d) =>
    Promise.all([fetchTrades(d.code, 3), fetchRentsOrNull(d.code, 3)]).then(() => true, () => false),
  );
  const failed = results.filter((ok) => !ok).length;
  if (failed) console.warn(`[market] 미리 받기 ${failed}곳 실패`);
  console.log(`[market] 실거래가 미리 받기 ${all.length}곳 ${((Date.now() - t0) / 1000).toFixed(1)}초`);
}
