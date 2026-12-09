import { parseTradesXml, recentDealMonths, type Trade } from '@homeready/engine';

/**
 * 국토교통부 아파트 매매 실거래가 (공공데이터포털).
 * 키는 MOLIT_SERVICE_KEY 환경 변수로 받는다 (인코딩/디코딩 키 모두 가능).
 * 같은 구·월 조회는 메모리에 12시간 둔다. 지난달 이전 자료는 거의 안 바뀌므로 더 오래 둔다.
 */
const ENDPOINT = 'https://apis.data.go.kr/1613000/RTMSDataSvcAptTrade/getRTMSDataSvcAptTrade';
const ROWS = 1000;
const MAX_PAGES = 5;
const TTL_CURRENT = 12 * 3600_000;
const TTL_PAST = 3 * 24 * 3600_000;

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

const cache = new Map<string, { at: number; ttl: number; value: Promise<Trade[]> }>();

async function fetchMonthUncached(lawd: string, ymd: string): Promise<Trade[]> {
  const out: Trade[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = `${ENDPOINT}?serviceKey=${keyParam()}&LAWD_CD=${lawd}&DEAL_YMD=${ymd}&numOfRows=${ROWS}&pageNo=${page}`;
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new MarketError('upstream', `실거래가 API ${res.status}`);
    const parsed = parseTradesXml(await res.text());
    if (!parsed.ok) throw new MarketError('upstream', `실거래가 API 오류: ${parsed.error}`);
    out.push(...parsed.trades);
    if (page * ROWS >= parsed.totalCount) break;
  }
  return out;
}

export function fetchMonth(lawd: string, ymd: string, now = Date.now()): Promise<Trade[]> {
  const k = `${lawd}:${ymd}`;
  const hit = cache.get(k);
  if (hit && now - hit.at < hit.ttl) return hit.value;
  const current = ymd >= recentDealMonths(2)[0]!; // 이번 달·지난달은 신고가 계속 들어온다
  const value = fetchMonthUncached(lawd, ymd);
  cache.set(k, { at: now, ttl: current ? TTL_CURRENT : TTL_PAST, value });
  // 실패한 조회는 캐시에 남기지 않는다
  value.catch(() => cache.delete(k));
  if (cache.size > 2000) cache.delete(cache.keys().next().value!);
  return value;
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

export async function fetchTrades(lawd: string, months: number): Promise<Trade[]> {
  const list = await pool(recentDealMonths(months), 3, (ymd) => fetchMonth(lawd, ymd));
  return list.flat();
}

export const VALID_LAWD = /^\d{5}$/;
export const clampMonths = (v: string | null, def: number) => Math.min(12, Math.max(1, Number(v) || def));

export function errorResponse(e: unknown) {
  if (e instanceof MarketError && e.code === 'no_key') return Response.json({ error: 'no_key' }, { status: 503 });
  console.error('[market]', e);
  return Response.json({ error: 'upstream' }, { status: 502 });
}
