import { getRuleSetById, priceCliffs, type PurchaseInput } from '../src';

const rules = getRuleSetById('2026H2');
const rich: PurchaseInput = {
  region: 'regulated',
  owner: 'noHome',
  price: 155_000,
  cash: 120_000,
  annualIncome: 40_000,
  ratePct: 4.0,
  termYears: 30,
  rateType: 'mixed',
  lender: 'bank',
  creditBalance: 0,
  creditRatePct: 5,
  otherAnnualDebt: 0,
  over85: false,
};

describe('매매가 경계 (priceCliffs)', () => {
  test('수도권·규제지역 15억 초과는 총액 한도가 줄어, 15억으로 맞추면 대출이 계단식으로 는다', () => {
    const c = priceCliffs(rich, rules);
    const at15 = c.find((x) => x.price === 150_000);
    expect(at15).toBeDefined();
    const [, capLow] = rules.capTiers[0]!;
    const [, capHigh] = rules.capTiers[1]!;
    expect(at15!.loanJump).toBeCloseTo(capLow - capHigh, 0);
    expect(at15!.drop).toBe(5_000);
    // 깎은 돈보다 필요한 현금이 더 많이 준다
    expect(at15!.cashSaved).toBeGreaterThan(at15!.drop);
  });
  test('지방은 총액 한도가 없어 15억 경계가 없다', () => {
    expect(priceCliffs({ ...rich, region: 'local' }, rules).some((x) => x.price === 150_000 && x.loanJump > 1)).toBe(false);
  });
  test('경계에서 멀면 아무것도 없다', () => {
    expect(priceCliffs({ ...rich, price: 135_000 }, rules, 3)).toEqual([]);
  });
  test('9억 정확히면 중개보수 구간이 바뀌어 1만원만 낮춰도 부대비용이 계단식으로 준다', () => {
    const c = priceCliffs({ ...rich, price: 90_000, owner: 'firstTime' }, rules);
    expect(c[0]?.price).toBe(89_999);
    expect(c[0]!.costJump).toBeGreaterThan(50);
  });
  test('매매가가 정확히 경계면 깎을 필요가 없다', () => {
    expect(priceCliffs({ ...rich, price: 150_000 }, rules).some((x) => x.price === 150_000)).toBe(false);
  });
});
