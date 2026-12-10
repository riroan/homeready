import { DEAL_RULES, PAYROLL_2026, postPurchaseBudget, takeHomePay } from '../src';

describe('월 실수령액 어림 (2026)', () => {
  test('연봉 5,000만: 4대보험 요율대로 빼고, 실수령은 350만 안팎', () => {
    const t = takeHomePay(5_000);
    expect(t.grossMonthly).toBeCloseTo(416.67, 1);
    expect(t.pension).toBeCloseTo((416.67 * PAYROLL_2026.pensionPct) / 100, 1);
    expect(t.longTermCare).toBeCloseTo((t.health * 13.14) / 100, 6);
    expect(t.net).toBeGreaterThan(345);
    expect(t.net).toBeLessThan(360);
  });
  test('국민연금은 기준소득월액 상한까지만', () => {
    const t = takeHomePay(15_000);
    expect(t.pension).toBeCloseTo((PAYROLL_2026.pensionMonthlyCap * PAYROLL_2026.pensionPct) / 100, 6);
  });
  test('소득이 늘면 실수령도 늘고, 0이면 0', () => {
    expect(takeHomePay(6_000).net).toBeGreaterThan(takeHomePay(5_000).net);
    expect(takeHomePay(0).net).toBe(0);
    expect(takeHomePay(-100).net).toBe(0);
  });
  test('낮은 소득은 근로소득세액공제로 소득세가 거의 없다', () => {
    expect(takeHomePay(2_000).incomeTax).toBeLessThan(1);
  });
});

describe('집을 산 뒤 한 달 살림', () => {
  test('상환 + 보유세/12 + 관리비 + 다른 대출 + 생활비를 빼고 남는 돈', () => {
    const b = postPurchaseBudget({ takeHome: 400, mortgage: 150, otherDebt: 20, holdingTaxYear: 120, maintenance: 25, living: 150 });
    expect(b.spend).toBe(150 + 10 + 25 + 20 + 150);
    expect(b.left).toBe(400 - 355);
    expect(b.housingSharePct).toBeCloseTo((185 / 400) * 100, 6);
  });
  test('모자라면 음수', () => {
    expect(postPurchaseBudget({ takeHome: 200, mortgage: 180, otherDebt: 0, holdingTaxYear: 0, maintenance: 20, living: 100 }).left).toBe(-100);
  });
});

describe('거래 절차 기준', () => {
  test('거래 신고 30일, 비규제 자금조달계획서 6억 이상', () => {
    expect(DEAL_RULES.reportDays).toBe(30);
    expect(DEAL_RULES.fundingPlanMinPriceNonRegulated).toBe(60_000);
  });
});
