import { districtOverview } from '@homeready/engine';
import { SEOUL_DISTRICTS } from '@/lib/seoulMap';
import { clampMonths, errorResponse, fetchTrades, hasKey, pool } from '@/lib/molit';

export const dynamic = 'force-dynamic';

/** 서울 25개 구 요약 (지도 색칠용) */
export async function GET(req: Request) {
  if (!hasKey()) return Response.json({ error: 'no_key' }, { status: 503 });
  const months = clampMonths(new URL(req.url).searchParams.get('months'), 3);
  try {
    const districts = await pool(SEOUL_DISTRICTS, 4, async (d) => districtOverview(d.code, await fetchTrades(d.code, months)));
    return Response.json({ months, districts }, { headers: { 'cache-control': 'public, max-age=1800' } });
  } catch (e) {
    return errorResponse(e);
  }
}
