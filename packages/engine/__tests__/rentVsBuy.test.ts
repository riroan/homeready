import { calcPurchase, getRuleSetById, rentVsBuy, type PurchaseInput, type RentVsBuyInput } from '../src';

const rules = getRuleSetById('2026H2');
const seoul: PurchaseInput = {
  region: 'regulated', owner: 'firstTime', price: 90_000, cash: 35_000, annualIncome: 9_000, ratePct: 4.0,
  termYears: 30, rateType: 'mixed', lender: 'bank', creditBalance: 0, creditRatePct: 5.5, otherAnnualDebt: 0, over85: false,
};
const base: RentVsBuyInput = {
  years: 5, priceGrowthPct: 2, opportunityPct: 3, deposit: 50_000, jeonseLoanRatePct: 4,
  cash: 35_000, annualHoldingTax: 85, extraMonthlyCost: 0, ratePct: 4.0,
};

describe('전세 vs 매수', () => {
  const r = calcPurchase(seoul, rules);

  test('전세: 내 돈 3.5억 + 전세대출 1.5억', () => {
    const x = rentVsBuy(r, base);
    expect(x.rent.ownDeposit).toBe(35_000);
    expect(x.rent.jeonseLoan).toBe(15_000);
    expect(x.rent.loanInterest).toBeCloseTo(15_000 * 0.04 * 5, 6);
    expect(x.buyAdvantage).toBeCloseTo(x.rent.net - x.buy.net, 6);
  });

  test('손익분기 상승률에서 두 비용이 같다', () => {
    const x = rentVsBuy(r, base);
    const y = rentVsBuy(r, { ...base, priceGrowthPct: x.breakEvenGrowthPct });
    expect(Math.abs(y.buyAdvantage)).toBeLessThan(1);
  });

  test('집값 상승률이 높을수록 매수가 유리', () => {
    const lo = rentVsBuy(r, { ...base, priceGrowthPct: 0 });
    const hi = rentVsBuy(r, { ...base, priceGrowthPct: 5 });
    expect(hi.buyAdvantage).toBeGreaterThan(lo.buyAdvantage);
  });
});
