export interface PrepayInput {
  loan: number;
  ratePct: number;
  termYears: number;
  /** 매달 더 갚는 돈 */
  extraMonthly: number;
  /** 한 번에 갚는 돈 */
  lumpSum: number;
  /** 한 번에 갚는 시점 (대출 후 몇 년째 말) */
  lumpYear: number;
  /** 중도상환수수료율 (%) */
  feePct: number;
  /** 수수료가 붙는 기간 (년, 보통 3) */
  feeYears: number;
  /** 수수료 없이 갚을 수 있는 해마다의 비율 (원금 대비 %, 보통 0 또는 10) */
  freePctPerYear: number;
}

export interface PrepayResult {
  /** 다 갚는 데 걸리는 개월 */
  months: number;
  baseMonths: number;
  totalInterest: number;
  baseTotalInterest: number;
  /** 아낀 이자 − 수수료 */
  netSaving: number;
  fees: number;
  /** 연말 잔액 (0년 포함) */
  balances: number[];
  baseBalances: number[];
}

/**
 * 원리금균등 대출을 매달 또는 한 번에 더 갚을 때 (기간 단축 방식: 월 상환액은 그대로, 만기가 줄어듦).
 * 수수료 = 갚은 원금 × 수수료율 × 남은 수수료 기간 / 수수료 기간
 */
export function prepay(i: PrepayInput): PrepayResult {
  const n = Math.max(1, Math.round(i.termYears * 12));
  const r = i.ratePct / 1200;
  const pay = i.loan <= 0 ? 0 : r === 0 ? i.loan / n : (i.loan * r) / (1 - Math.pow(1 + r, -n));
  const feeMonths = Math.round(i.feeYears * 12);

  const run = (withExtra: boolean) => {
    let bal = Math.max(0, i.loan);
    let interest = 0;
    let fees = 0;
    let freeLeft = 0;
    const balances = [bal];
    let m = 0;
    while (bal > 0.0001 && m < n) {
      if (m % 12 === 0) freeLeft = (i.loan * i.freePctPerYear) / 100;
      const it = bal * r;
      interest += it;
      bal -= Math.min(bal, pay - it);
      let extra = 0;
      if (withExtra) {
        extra = Math.min(bal, i.extraMonthly);
        if (i.lumpSum > 0 && m === Math.round(i.lumpYear * 12) - 1) extra = Math.min(bal, extra + i.lumpSum);
        bal -= extra;
        if (m < feeMonths && extra > 0) {
          const charged = Math.max(0, extra - freeLeft);
          freeLeft = Math.max(0, freeLeft - extra);
          fees += (charged * i.feePct * (feeMonths - m - 1)) / feeMonths / 100;
        }
      }
      m++;
      if (m % 12 === 0 || bal <= 0.0001) balances.push(Math.max(0, bal));
    }
    return { months: m, interest, fees, balances };
  };
  const base = run(false);
  const w = run(true);
  return {
    months: w.months,
    baseMonths: base.months,
    totalInterest: w.interest,
    baseTotalInterest: base.interest,
    netSaving: base.interest - w.interest - w.fees,
    fees: w.fees,
    balances: w.balances,
    baseBalances: base.balances,
  };
}
