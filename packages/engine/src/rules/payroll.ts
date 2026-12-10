import type { Bracket } from './tax';

/**
 * 근로소득 실수령액 어림 규칙 (2026년 기준). 금액 단위 만원, 비율 %.
 * 연말정산 전 대략값: 비과세 수당·각종 특별공제·부양가족 공제(본인 외)는 넣지 않는다.
 * 출처: 2026년 4대보험 요율(국민연금 9.5%, 건강보험 7.19%, 장기요양 건강보험료의 13.14%, 고용보험 근로자 0.9%),
 * 소득세법 근로소득공제·종합소득세율·근로소득세액공제. 2026년 12월 확인.
 */
export const PAYROLL_2026 = {
  label: '2026년 4대보험·근로소득세 기준',
  /** 근로자 부담 요율 */
  pensionPct: 4.75,
  /** 국민연금 기준소득월액 상한 (2025.7~2026.6, 만원) */
  pensionMonthlyCap: 637,
  healthPct: 3.595,
  /** 장기요양보험: 건강보험료의 % */
  longTermCareOfHealthPct: 13.14,
  employmentPct: 0.9,
  /** 근로소득공제: 총급여 구간별 [이 금액까지, 공제율 %] (누적), 상한 */
  earnedIncomeDeduction: [
    { upTo: 500, ratePct: 70 },
    { upTo: 1_500, ratePct: 40 },
    { upTo: 4_500, ratePct: 15 },
    { upTo: 10_000, ratePct: 5 },
    { upTo: null, ratePct: 2 },
  ] as Bracket[],
  earnedIncomeDeductionCap: 2_000,
  /** 본인 기본공제 */
  personalDeduction: 150,
  /** 종합소득세율 (양도세 기본세율과 같다) */
  brackets: [
    { upTo: 1_400, ratePct: 6 },
    { upTo: 5_000, ratePct: 15 },
    { upTo: 8_800, ratePct: 24 },
    { upTo: 15_000, ratePct: 35 },
    { upTo: 30_000, ratePct: 38 },
    { upTo: 50_000, ratePct: 40 },
    { upTo: 100_000, ratePct: 42 },
    { upTo: null, ratePct: 45 },
  ] as Bracket[],
  /** 근로소득세액공제: 산출세액 130만까지 55%, 넘는 부분 30% */
  earnedTaxCredit: { threshold: 130, lowPct: 55, highPct: 30 },
  /**
   * 근로소득세액공제 한도 (소득세법 제59조): 총급여 3,300만 이하 74만,
   * 7,000만 이하 74만 − (총급여 − 3,300만) × 0.008 (최소 66만),
   * 1.2억 이하 66만 − (총급여 − 7,000만) × 1/2 (최소 50만), 넘으면 50만 − (총급여 − 1.2억) × 1/2 (최소 20만)
   */
  earnedTaxCreditCap: [
    { from: 0, base: 74, slope: 0, min: 74 },
    { from: 3_300, base: 74, slope: 0.008, min: 66 },
    { from: 7_000, base: 66, slope: 0.5, min: 50 },
    { from: 12_000, base: 50, slope: 0.5, min: 20 },
  ],
  /** 표준세액공제 */
  standardCredit: 13,
  /** 지방소득세 (소득세의 %) */
  localTaxPct: 10,
} as const;

export type PayrollRules = typeof PAYROLL_2026;
