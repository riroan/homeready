import { calcPurchase } from './purchase';
import type { PurchaseInput, PurchaseResult, RuleSet } from './types';

export interface SavingsPlanInput {
  /** 매달 모으는 금액 (만원) */
  monthlySaving: number;
  /** 모은 돈의 연 수익률 (%) */
  annualReturnPct: number;
  /** 목표 집값의 연 상승률 (%) */
  priceGrowthPct: number;
  /** 연소득 상승률 (%). 월 저축액도 같은 비율로 늘어난다고 본다 */
  incomeGrowthPct: number;
  /** 최대 탐색 기간 (개월) */
  maxMonths?: number;
}

export interface SavingsPoint {
  month: number;
  cash: number;
  cashNeeded: number;
  price: number;
}

export interface SavingsPlan {
  /** 목표 달성까지 걸리는 개월 수. 기간 안에 안 되면 null */
  months: number | null;
  /** 달성 시점의 계산 결과 */
  atGoal: PurchaseResult | null;
  /** 연 단위 추이 (0개월 포함) */
  points: SavingsPoint[];
}

/**
 * 지금 현금에서 매달 저축하면 언제 목표 집을 살 수 있는지.
 * 매달 집값·소득을 올리고 대출 한도와 필요 현금을 다시 계산한다.
 */
export function savingsPlan(input: PurchaseInput, plan: SavingsPlanInput, rules: RuleSet): SavingsPlan {
  const maxMonths = plan.maxMonths ?? 360;
  const mr = Math.pow(1 + plan.annualReturnPct / 100, 1 / 12) - 1;
  let cash = input.cash;
  const points: SavingsPoint[] = [];

  for (let m = 0; m <= maxMonths; m++) {
    const t = m / 12;
    const price = input.price * Math.pow(1 + plan.priceGrowthPct / 100, t);
    const growth = Math.pow(1 + plan.incomeGrowthPct / 100, Math.floor(t));
    const r = calcPurchase({ ...input, price, cash, annualIncome: input.annualIncome * growth }, rules);
    if (m % 12 === 0) points.push({ month: m, cash, cashNeeded: r.cashNeeded, price });
    if (r.cashGap >= 0) {
      if (m % 12 !== 0) points.push({ month: m, cash, cashNeeded: r.cashNeeded, price });
      return { months: m, atGoal: r, points };
    }
    cash = cash * (1 + mr) + plan.monthlySaving * growth;
  }
  return { months: null, atGoal: null, points };
}
