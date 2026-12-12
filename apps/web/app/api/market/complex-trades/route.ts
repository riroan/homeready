import { recentDealMonths, type Trade } from '@terrahoming/engine';
import { dbEnabled } from '@/lib/db';
import { MAP_AREAS } from '@/lib/ingest';
import { readMonthFromDb } from '@/lib/molit';
import { json } from '@/lib/json';

export const dynamic = 'force-dynamic';

/** 시세 지도 단지 카드용: 그 단지의 최근 12개월 매매 (DB에 쌓인 자료만 읽는다). 최근 순 8건 */
export async function GET(req: Request) {
  if (!dbEnabled()) return Response.json({ error: 'no_db' }, { status: 503 });
  const p = new URL(req.url).searchParams;
  const [lawd, dong, jibun, name] = ['lawd', 'dong', 'jibun', 'name'].map((k) => p.get(k) ?? '');
  if (!MAP_AREAS.some((a) => a.code === lawd) || !dong || !jibun || !name) return Response.json({ error: 'bad_request' }, { status: 400 });
  try {
    const months = await Promise.all(recentDealMonths(12).map((ymd) => readMonthFromDb('trade', lawd!, ymd)));
    const trades = months
      .flatMap((m) => (m?.rows ?? []) as Trade[])
      .filter((t) => t.dong === dong && t.jibun === jibun && t.aptName.slice(0, 100) === name)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8)
      .map((t) => ({ date: t.date, price: t.price, areaM2: t.areaM2, floor: t.floor }));
    return json(req, { trades }, { headers: { 'cache-control': 'public, max-age=600' } });
  } catch (err) {
    console.warn('[market] 단지 거래 조회 실패', err instanceof Error ? err.message : err);
    return Response.json({ error: 'db' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
