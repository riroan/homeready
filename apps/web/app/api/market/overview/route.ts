import { LAWD_CODES, districtOverview } from '@homeready/engine';
import { SEOUL_DISTRICTS } from '@/lib/seoulMap';
import { clampMonths, errorResponse, fetchTrades, hasKey, pool } from '@/lib/molit';

export const dynamic = 'force-dynamic';

const GYEONGGI = Object.values(LAWD_CODES).filter((c) => c.startsWith('41')).map((code) => ({ code }));

/** 서울 25개 구(지도 색칠용) 또는 경기 규제지역 요약 */
export async function GET(req: Request) {
  if (!hasKey()) return Response.json({ error: 'no_key' }, { status: 503 });
  const params = new URL(req.url).searchParams;
  const months = clampMonths(params.get('months'), 3);
  const places = params.get('region') === 'gyeonggi' ? GYEONGGI : SEOUL_DISTRICTS;
  try {
    // 한 곳이 실패해도 나머지는 보여 준다 (실패한 곳은 빼고, 모두 실패하면 오류)
    let failed = 0;
    let firstError: unknown;
    const all = await pool(places, 4, async (d) => {
      try {
        return districtOverview(d.code, await fetchTrades(d.code, months));
      } catch (e) {
        failed++;
        firstError ??= e;
        return null;
      }
    });
    const districts = all.filter((d) => d !== null);
    if (districts.length === 0) throw firstError;
    if (failed) console.warn(`[market] 개요 ${failed}곳 실패`, firstError instanceof Error ? firstError.message : firstError);
    return Response.json(
      { months, districts, partial: failed > 0 },
      { headers: { 'cache-control': failed ? 'no-store' : 'public, max-age=1800' } },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
