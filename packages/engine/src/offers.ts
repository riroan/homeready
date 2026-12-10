import { amortize } from './amortization';
import { DEAL_RULES } from './rules/deal';

export interface LoanOffer {
  name: string;
  /** 대출 금액 (만원) */
  amount: number;
  ratePct: number;
  termYears: number;
  /** 중도상환수수료율 (%) */
  prepayFeePct: number;
  /** 인지세·보증료 등 처음에 드는 돈 (만원) */
  upfront: number;
}

export interface OfferResult {
  offer: LoanOffer;
  firstMonthly: number;
  /** 계획한 기간 동안 낸 이자 */
  interest: number;
  /** 그때 남은 대출 */
  balance: number;
  /** 그때 다 갚으면 내는 중도상환수수료 */
  prepayFee: number;
  /** 이자 + 처음 비용 + 중도상환수수료 */
  cost: number;
}

/** 은행 견적을 같은 기간(years년 뒤 팔거나 갚는다고 보고)으로 비교한다. 원리금균등 기준 */
export function compareLoanOffers(offers: LoanOffer[], years: number, feeYears: number = DEAL_RULES.prepayFeeYears): OfferResult[] {
  return offers.map((o) => {
    const a = amortize(o.amount, o.ratePct, o.termYears, 'equalPayment');
    const h = Math.max(0, Math.min(years, o.termYears));
    const done = a.years.slice(0, Math.floor(h));
    const interest = done.reduce((n, y) => n + y.interest, 0);
    const balance = h <= 0 ? o.amount : (done.at(-1)?.balance ?? o.amount);
    // 수수료는 남은 면제 기간에 비례해 줄어든다
    const prepayFee = h < feeYears ? (balance * o.prepayFeePct) / 100 * ((feeYears - h) / feeYears) : 0;
    return { offer: o, firstMonthly: a.firstMonthly, interest, balance, prepayFee, cost: interest + o.upfront + prepayFee };
  });
}
