/**
 * 매매 부대비용 기준 (2026년 12월). 금액 단위 만원, 비율 %.
 * 출처: 지방세법 제11조(주택 유상취득 세율), 공인중개사법 시행규칙 별표(중개보수 상한, 2021.10 개정), 인지세법 제3조·제6조
 */
export interface FeeTier {
  /** 이 금액 미만까지 (null이면 끝까지) */
  below: number | null;
  ratePct: number;
  /** 한도 (만원) */
  cap?: number;
}

export const COST_RULES = {
  acquisition: {
    /** 1주택: 이 금액 이하면 flatPct */
    flatUpTo: 60_000,
    flatPct: 1,
    /** 1주택: 이 금액 초과면 topPct, 그 사이는 (가액(억) × 2/3 − 3)% */
    topOver: 90_000,
    topPct: 3,
    /** 다주택 중과 (매수 후 2주택 규제지역, 3주택 비규제) */
    heavyPct: 8,
    /** 매수 후 3주택 규제지역 */
    heaviestPct: 12,
  },
  /** 매매 중개보수 상한 요율 */
  saleBrokerage: [
    { below: 5_000, ratePct: 0.6, cap: 25 },
    { below: 20_000, ratePct: 0.5, cap: 80 },
    { below: 90_000, ratePct: 0.4 },
    { below: 120_000, ratePct: 0.5 },
    { below: 150_000, ratePct: 0.6 },
    { below: null, ratePct: 0.7 },
  ] as FeeTier[],
  /** 임대차 중개보수 상한 요율 */
  leaseBrokerage: [
    { below: 5_000, ratePct: 0.5, cap: 20 },
    { below: 10_000, ratePct: 0.4, cap: 30 },
    { below: 60_000, ratePct: 0.3 },
    { below: 120_000, ratePct: 0.4 },
    { below: 150_000, ratePct: 0.5 },
    { below: null, ratePct: 0.6 },
  ] as FeeTier[],
  vatPct: 10,
  /** 인테리어 평당 비용 (만원, 전용면적 기준 시장 관행 어림값. 1평 = 3.3058㎡) */
  interiorPerPyeong: { partial: 300, full: 700 },
  /** 매매계약서 인지세: [이 금액 이하까지, 세액] */
  stampDuty: [
    [10_000, 0],
    [100_000, 15],
    [null, 35],
  ] as Array<[number | null, number]>,
} as const;

export function feeFromTiers(amount: number, tiers: readonly FeeTier[]): number {
  const t = tiers.find((x) => x.below === null || amount < x.below)!;
  return Math.min((amount * t.ratePct) / 100, t.cap ?? Infinity);
}
