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
    const districts = await pool(places, 4, async (d) => districtOverview(d.code, await fetchTrades(d.code, months)));
    return Response.json({ months, districts }, { headers: { 'cache-control': 'public, max-age=1800' } });
  } catch (e) {
    return errorResponse(e);
  }
}
