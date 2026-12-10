/**
 * 매매 거래 절차 기준 (2026년 12월). 금액 단위 만원.
 * 출처: 부동산 거래신고 등에 관한 법률 시행령 (자금조달계획서 제출 대상)
 */
export const DEAL_RULES = {
  /** 거래 신고 기한 (계약일부터, 일) */
  reportDays: 30,
  /** 취득세 신고·납부 기한 (잔금일부터, 일) */
  acquisitionTaxDays: 60,
  /** 비규제지역에서 자금조달계획서를 내야 하는 매매가 (이상). 규제지역은 금액과 관계없이 낸다 */
  fundingPlanMinPriceNonRegulated: 60_000,
} as const;
