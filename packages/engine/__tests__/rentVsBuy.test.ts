import { calcPurchase, getRuleSetById, leaseBrokerageFee, rentVsBuy, rentFromConversion, type PurchaseInput, type RentVsBuyInput } from '../src';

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

  test('집값이 내리면(음수 상승률) 사는 쪽 순비용이 커진다', () => {
    const flat = rentVsBuy(r, { ...base, priceGrowthPct: 0 });
    const down = rentVsBuy(r, { ...base, priceGrowthPct: -3 });
    expect(down.buy.net).toBeGreaterThan(flat.buy.net);
    expect(down.rent.net).toBeCloseTo(flat.rent.net, 6);
  });
  test('전세: 내 돈 3.5억 + 전세대출 1.5억', () => {
    const x = rentVsBuy(r, base);
    expect(x.rent.ownDeposit).toBe(35_000);
    expect(x.rent.jeonseLoan).toBe(15_000);
    expect(x.rent.loanInterest).toBeCloseTo(15_000 * 0.04 * 5, 6);
    expect(x.buyAdvantage).toBeCloseTo(x.rent.net - x.buy.net, 6);
  });

  test('전세 5억 중개보수는 0.3% (부가세 포함), 4년 넘게 살면 한 번 더', () => {
    expect(leaseBrokerageFee(50_000)).toBeCloseTo(150 * 1.1, 6);
    expect(leaseBrokerageFee(3_000, 0, false)).toBe(15); // 0.5%=15만, 상한 20만 아래
    expect(rentVsBuy(r, { ...base, years: 4 }).rent.brokerage).toBeCloseTo(165, 6);
    expect(rentVsBuy(r, { ...base, years: 5 }).rent.brokerage).toBeCloseTo(330, 6);
  });

  test('월세는 보증금 + 월세×100으로 환산 (5천만 미만이면 ×70)', () => {
    expect(leaseBrokerageFee(10_000, 100, false)).toBeCloseTo(20_000 * 0.003, 6);
    expect(leaseBrokerageFee(1_000, 30, false)).toBeCloseTo(Math.min((1_000 + 2_100) * 0.005, 20), 6);
  });

  test('이사 비용은 전세로 살아도 드니 비교에서 뺀다', () => {
    const withMove = calcPurchase({ ...seoul, movingCost: 800 }, rules);
    expect(rentVsBuy(withMove, base).buy.net).toBeCloseTo(rentVsBuy(r, base).buy.net, 6);
  });

  test('전세보증보험 보증료는 보증금 × 요율 × 기간', () => {
    const x = rentVsBuy(r, base);
    const y = rentVsBuy(r, { ...base, depositInsurancePct: 0.12 });
    expect(x.rent.insurance).toBe(0);
    expect(y.rent.insurance).toBeCloseTo(50_000 * 0.0012 * 5, 6);
    expect(y.rent.net - x.rent.net).toBeCloseTo(300, 6);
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

describe('월세', () => {
  const r = calcPurchase(seoul, rules);
  test('월세 합계가 비용에 더해지고 보증금이 줄면 기회비용이 준다', () => {
    const j = rentVsBuy(r, base);
    const w = rentVsBuy(r, { ...base, deposit: 10_000, monthlyRent: 150 });
    expect(w.rent.rentPaid).toBe(150 * 12 * 5);
    expect(w.rent.jeonseLoan).toBe(0);
    expect(w.rent.net).toBeCloseTo(w.rent.opportunity + w.rent.rentPaid + w.rent.brokerage, 6);
    expect(w.rent.opportunity).toBeLessThan(j.rent.opportunity);
    expect(j.rent.rentPaid).toBe(0);
  });
  test('전환율로 월세 계산', () => {
    // 전세 5억, 보증금 1억, 연 5% → 4억 × 5% ÷ 12 ≈ 166.7만
    expect(rentFromConversion(50_000, 10_000, 5)).toBeCloseTo(40_000 * 0.05 / 12, 6);
    expect(rentFromConversion(50_000, 60_000, 5)).toBe(0);
  });
});
