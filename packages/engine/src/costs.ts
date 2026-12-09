import type { CostBreakdown, OwnerStatus, Region, RuleSet } from './types';

/** 매수 후 보유 주택 수. 처분조건부 1주택은 일시적 2주택으로 1주택 세율을 적용한다. */
export function homesAfterPurchase(owner: OwnerStatus): 1 | 2 | 3 {
  if (owner === 'oneHomeKeep') return 2;
  if (owner === 'multiHome') return 3;
  return 1;
}

/** 1주택 기본 취득세율 (%). 6억 이하 1%, 9억 초과 3%, 그 사이는 (가액(억) × 2/3 − 3)% */
export function basicAcquisitionRatePct(price: number): number {
  if (price <= 60_000) return 1;
  if (price > 90_000) return 3;
  const pct = ((price / 10_000) * 2) / 3 - 3;
  return Math.round(pct * 100) / 100;
}

/**
 * 주택 취득세 (지방교육세·농어촌특별세 포함).
 * 간이 계산: 매수 후 3주택은 규제지역 12%, 비규제 8%. 비규제 4주택 이상(12%)은 다루지 않는다.
 */
export function acquisitionTax(
  price: number,
  opts: { owner: OwnerStatus; region: Region; over85: boolean; depopulated?: boolean },
  rules: RuleSet,
): CostBreakdown['acquisitionTax'] {
  const homes = homesAfterPurchase(opts.owner);
  const regulated = opts.region === 'regulated';
  let ratePct: number;
  if (homes === 1 || (homes === 2 && !regulated)) ratePct = basicAcquisitionRatePct(price);
  else if (homes === 2) ratePct = 8;
  else ratePct = regulated ? 12 : 8;

  const heavy = ratePct >= 8;
  const base = (price * ratePct) / 100;
  const localEducation = (price * (heavy ? 0.4 : ratePct * 0.1)) / 100;
  const ruralPct = opts.over85 ? (heavy ? (ratePct === 8 ? 0.6 : 1.0) : 0.2) : 0;
  const ruralSpecial = (price * ruralPct) / 100;

  let relief = 0;
  const r = rules.firstTimeTaxRelief;
  // 규제지역(서울·경기 일부)에는 인구감소지역이 없다
  const maxRelief = opts.depopulated && opts.region !== 'regulated' && r.maxReliefDepopulated ? r.maxReliefDepopulated : r.maxRelief;
  if (opts.owner === 'firstTime' && price <= r.maxPrice) relief = Math.min(maxRelief, base);

  return { ratePct, base, localEducation, ruralSpecial, relief, total: base + localEducation + ruralSpecial - relief };
}

/** 주택 매매 중개보수 상한 (부가세 포함 여부 선택) */
export function brokerageFee(price: number, includeVat = true): number {
  let pct: number;
  let cap = Infinity;
  if (price < 5_000) { pct = 0.6; cap = 25; }
  else if (price < 20_000) { pct = 0.5; cap = 80; }
  else if (price < 90_000) pct = 0.4;
  else if (price < 120_000) pct = 0.5;
  else if (price < 150_000) pct = 0.6;
  else pct = 0.7;
  const fee = Math.min((price * pct) / 100, cap);
  return includeVat ? fee * 1.1 : fee;
}

/**
 * 주택 임대차(전세·월세) 중개보수 상한 (2021.10 개정, 부가세 포함 여부 선택).
 * 거래금액 = 보증금 + 월세 × 100, 그 값이 5천만 원 미만이면 보증금 + 월세 × 70.
 */
export function leaseBrokerageFee(deposit: number, monthlyRent = 0, includeVat = true): number {
  let amount = deposit + monthlyRent * 100;
  if (amount < 5_000) amount = deposit + monthlyRent * 70;
  if (amount <= 0) return 0;
  let pct: number;
  let cap = Infinity;
  if (amount < 5_000) { pct = 0.5; cap = 20; }
  else if (amount < 10_000) { pct = 0.4; cap = 30; }
  else if (amount < 60_000) pct = 0.3;
  else if (amount < 120_000) pct = 0.4;
  else if (amount < 150_000) pct = 0.5;
  else pct = 0.6;
  const fee = Math.min((amount * pct) / 100, cap);
  return includeVat ? fee * 1.1 : fee;
}

/**
 * 매매계약서 인지세 (인지세법 3조, 부동산 소유권 이전 증서). 주택은 1억 이하 비과세(6조).
 * 계약서마다 붙으며 매수인이 자기 몫 1부를 낸다고 본다.
 */
export function stampDuty(price: number): number {
  if (price <= 10_000) return 0;
  if (price <= 100_000) return 15;
  return 35;
}

/** 인지세 + 법무사 보수·등기 수수료·국민주택채권 할인 등 추정 (매매가의 0.2% + 35만원) */
export function miscCosts(price: number): number {
  return price > 0 ? stampDuty(price) + price * 0.002 + 35 : 0;
}

export function purchaseCosts(
  price: number,
  opts: { owner: OwnerStatus; region: Region; over85: boolean; depopulated?: boolean; movingCost?: number },
  rules: RuleSet,
): CostBreakdown {
  const tax = acquisitionTax(price, opts, rules);
  const brokerage = brokerageFee(price);
  const misc = miscCosts(price);
  const moving = Math.max(0, opts.movingCost ?? 0);
  return { acquisitionTax: tax, brokerage, misc, moving, total: tax.total + brokerage + misc + moving };
}
