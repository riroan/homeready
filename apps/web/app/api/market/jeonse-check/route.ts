import { LAWD_CODES, jeonseBenchmark } from '@terrahoming/engine';
import { VALID_LAWD, errorResponse, fetchRentsOrNull } from '@/lib/molit';

export const dynamic = 'force-dynamic';

const KNOWN = new Set(Object.values(LAWD_CODES));

/** 역전세 점검: 지금 사는 집 근처 신규 전세 기준가 (단지 → 동 → 구 전체, 최근 3~12개월) */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const lawd = p.get('lawd') ?? '';
  const areaM2 = Number(p.get('area'));
  if (!VALID_LAWD.test(lawd) || !KNOWN.has(lawd) || !(areaM2 > 0 && areaM2 < 400)) return Response.json({ error: 'bad_request' }, { status: 400 });
  const aptName = (p.get('name') ?? '').trim().slice(0, 50) || undefined;
  try {
    const rents = await fetchRentsOrNull(lawd, 12);
    if (!rents) return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'cache-control': 'no-store' } });
    // 단지 이름이 맞으면 그 단지의 동으로 좁힌다
    const q = aptName?.replace(/\s/g, '');
    const dong = q ? rents.find((r) => r.aptName.replace(/\s/g, '').includes(q))?.dong : undefined;
    return Response.json({ bench: jeonseBenchmark(rents, { areaM2, aptName, dong }) }, { headers: { 'cache-control': 'public, max-age=1800' } });
  } catch (e) {
    return errorResponse(e);
  }
}
