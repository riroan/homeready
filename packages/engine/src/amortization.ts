export type RepaymentMethod = 'equalPayment' | 'equalPrincipal';

export interface AmortizationYear {
  year: number;
  principal: number;
  interest: number;
  /** 연말 잔액 */
  balance: number;
  /** 그해 첫 달 상환액 */
  firstMonthly: number;
}

export interface Amortization {
  method: RepaymentMethod;
  years: AmortizationYear[];
  totalInterest: number;
  firstMonthly: number;
  lastMonthly: number;
}

/** 월 단위로 계산해 연 단위로 묶은 상환 계획 */
export function amortize(loan: number, ratePct: number, termYears: number, method: RepaymentMethod): Amortization {
  const n = Math.max(1, Math.round(termYears * 12));
  const r = ratePct / 1200;
  const fixedPay = loan <= 0 ? 0 : r === 0 ? loan / n : (loan * r) / (1 - Math.pow(1 + r, -n));
  const principalPart = loan / n;
  let bal = Math.max(0, loan);
  const years: AmortizationYear[] = [];
  let totalInterest = 0;
  let firstMonthly = 0;
  let lastMonthly = 0;

  for (let m = 0; m < n; m++) {
    const interest = bal * r;
    const principal = method === 'equalPayment' ? Math.min(bal, fixedPay - interest) : Math.min(bal, principalPart);
    const pay = principal + interest;
    bal = Math.max(0, bal - principal);
    totalInterest += interest;
    if (m === 0) firstMonthly = pay;
    lastMonthly = pay;
    const yi = Math.floor(m / 12);
    let y = years[yi];
    if (!y) {
      y = { year: yi + 1, principal: 0, interest: 0, balance: 0, firstMonthly: pay };
      years.push(y);
    }
    y.principal += principal;
    y.interest += interest;
    y.balance = bal;
  }
  return { method, years, totalInterest, firstMonthly, lastMonthly };
}
