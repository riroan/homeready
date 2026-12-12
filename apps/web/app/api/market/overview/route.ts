import { districtOverview } from '@terrahoming/engine';
import { SEOUL_DISTRICTS } from '@/lib/seoulMap';
import { GYEONGGI_DISTRICTS } from '@/lib/capitalMap';
import { clampMonths, errorResponse, fetchRentsOrNull, fetchTrades, hasKey, parseHouseType, pool } from '@/lib/molit';
import { json } from '@/lib/json';

export const dynamic = 'force-dynamic';

/** 서울 25개 구(지도 색칠용) 또는 경기 규제지역 요약 */
export async function GET(req: Request) {
  if (!hasKey()) return Response.json({ error: 'no_key' }, { status: 503 });
  const params = new URL(req.url).searchParams;
  const months = clampMonths(params.get('months'), 3);
  const type = parseHouseType(params.get('type'));
  const places = params.get('region') === 'gyeonggi' ? GYEONGGI_DISTRICTS : SEOUL_DISTRICTS;
  try {
    // 한 곳이 실패해도 나머지는 보여 준다 (실패한 곳은 빼고, 모두 실패하면 오류)
    let failed = 0;
    let rentFailed = 0;
    let firstError: unknown;
    const all = await pool(places, 4, async (d) => {
      try {
        // 전월세는 실패해도 매매 개요는 보여 준다 (전세 색칠만 빠진다)
        const [trades, rents] = await Promise.all([fetchTrades(d.code, months, type), fetchRentsOrNull(d.code, months, type)]);
        if (!rents) rentFailed++;
        return districtOverview(d.code, trades, rents);
      } catch (e) {
        failed++;
        firstError ??= e;
        return null;
      }
    });
    const districts = all.filter((d) => d !== null);
    if (districts.length === 0) throw firstError;
    if (failed) console.warn(`[market] 개요 ${failed}곳 실패`, firstError instanceof Error ? firstError.message : firstError);
    return json(
      req,
      // rentPartial: 전월세를 못 받은 곳이 있다 (전세 색칠만 빠짐). 브라우저가 붙잡고 있지 않게 한다
      { months, type, districts, partial: failed > 0, rentPartial: rentFailed > 0 },
      { headers: { 'cache-control': failed || rentFailed ? 'no-store' : 'public, max-age=1800' } },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
