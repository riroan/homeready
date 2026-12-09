import { maxAffordablePrice } from './purchase';
import type { LimitKind, PurchaseInput, Region, RuleSet } from './types';
import type { Amortization } from './amortization';

export interface RegionAffordability {
  region: Region;
  price: number;
  loan: number;
  binding: LimitKind;
  ltvPct: number;
  termYears: number;
}

/** 같은 사람이 지역 유형만 바꿨을 때 살 수 있는 최대 매매가 */
export function affordableByRegion(input: Omit<PurchaseInput, 'price' | 'region'>, rules: RuleSet): RegionAffordability[] {
  return (['regulated', 'metro', 'local'] as Region[]).map((region) => {
    const r = maxAffordablePrice({ ...input, region }, rules);
    return { region, price: r.price, loan: r.loan, binding: r.binding, ltvPct: r.ltvPct, termYears: r.termYears };
  });
}

export interface EquityPoint {
  year: number;
  value: number;
  balance: number;
  equity: number;
}

/** 집값이 매년 growthPct% 오를 때 집값·대출 잔액·내 몫(순자산) 추이 */
export function equityPath(price: number, loan: number, a: Amortization, growthPct: number): EquityPoint[] {
  const pts: EquityPoint[] = [{ year: 0, value: price, balance: loan, equity: price - loan }];
  a.years.forEach((y) => {
    const value = price * Math.pow(1 + growthPct / 100, y.year);
    pts.push({ year: y.year, value, balance: y.balance, equity: value - y.balance });
  });
  return pts;
}
