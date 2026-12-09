import { LAWD_CODES, groupByComplex, summarizeJeonse, summarizeTrades } from '@homeready/engine';
import { VALID_LAWD, clampMonths, dataAsOf, errorResponse, fetchRentsOrNull, fetchTrades, parseHouseType, tradeKind } from '@/lib/molit';

export const dynamic = 'force-dynamic';

const KNOWN = new Set(Object.values(LAWD_CODES));

/** 한 시군구의 최근 실거래 요약 */
export async function GET(req: Request, ctx: { params: Promise<{ lawd: string }> }) {
  const { lawd } = await ctx.params;
  if (!VALID_LAWD.test(lawd) || !KNOWN.has(lawd)) return Response.json({ error: 'bad_lawd' }, { status: 400 });
  const params = new URL(req.url).searchParams;
  const months = clampMonths(params.get('months'), 6);
  const type = parseHouseType(params.get('type'));
  try {
    const [trades, rents] = await Promise.all([fetchTrades(lawd, months, type), fetchRentsOrNull(lawd, months, type)]);
    return Response.json(
      {
        lawd,
        months,
        type,
        asOf: dataAsOf(tradeKind(type), lawd, months),
        summary: summarizeTrades(trades, 30),
        jeonse: rents ? summarizeJeonse(rents, trades) : null,
        // 단지 찾기용. 단지마다 최근 40건까지만
        complexes: groupByComplex(trades).map((c) => ({ ...c, trades: c.trades.slice(0, 40) })),
      },
      // 전월세만 실패했으면 브라우저에 오래 두지 않는다 (서버는 1분 뒤 다시 시도)
      { headers: { 'cache-control': rents ? 'public, max-age=1800' : 'public, max-age=60' } },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
