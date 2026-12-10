/**
 * 주택임대차보호법 (2020.12.10 시행분 기준).
 * - 제6조 제1항: 임차인이 기간 끝나기 2개월 전까지 갱신 거절(나간다는) 통지를 하지 않으면 같은 조건으로 다시 계약된 것으로 본다(묵시적 갱신).
 * - 제6조의2: 묵시적 갱신 뒤에는 임차인이 언제든 해지를 통지할 수 있고, 임대인이 통지를 받은 날부터 3개월이 지나면 효력이 생긴다.
 */
export const LEASE_RULES = {
  /** 임차인 통지 기한: 만기 몇 개월 전까지 */
  noticeByMonths: 2,
  /** 묵시적 갱신 뒤 해지 통지 효력까지 개월 */
  implicitTerminationMonths: 3,
  /** 전세대출(보증) 한도: 보증금의 몇 %까지 (HUG·HF 일반 상품 기준 80%, 상품별 금액 상한은 따로 있어 원문 대조 전) */
  jeonseLoanMaxRatioPct: 80,
};
export type LeaseRules = typeof LEASE_RULES;
