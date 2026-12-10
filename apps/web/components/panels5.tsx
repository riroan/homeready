'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  annualPayment,
  existingAnnualDebt,
  formatManwon as won,
  holdingTax,
  PAYROLL_2026,
  postPurchaseBudget,
  takeHomePay,
  type PurchaseInput,
  type PurchaseResult,
  type RuleSet,
} from '@homeready/engine';
import { HOLDING_KEY } from './panels2';
import { Help, MoneyInput } from './ui';

/* ───────── 한 달 살림 (산 뒤 매달 남는 돈) ───────── */
const BUDGET_KEY = 'homeready.budget.v1';

interface BudgetSaved {
  /** 직접 넣은 월 실수령액 (없으면 연소득으로 어림) */
  takeHome?: number | null;
  /** 월 생활비 (비워 두면 생활비 빼기 전까지만 보여 준다) */
  living?: number | null;
}

export function BudgetPanel({ input, result, rules }: { input: PurchaseInput; result: PurchaseResult; rules: RuleSet }) {
  const est = useMemo(() => takeHomePay(input.annualIncome), [input.annualIncome]);
  const [saved, setSaved] = useState<BudgetSaved>({});
  const [mgmt, setMgmtRaw] = useState(25);
  useEffect(() => {
    try {
      const b = JSON.parse(localStorage.getItem(BUDGET_KEY) ?? 'null') as BudgetSaved | null;
      if (b && typeof b === 'object') setSaved({ takeHome: typeof b.takeHome === 'number' && b.takeHome > 0 ? b.takeHome : null, living: typeof b.living === 'number' && b.living >= 0 ? b.living : null });
      const h = JSON.parse(localStorage.getItem(HOLDING_KEY) ?? 'null') as { mgmt?: number } | null;
      if (typeof h?.mgmt === 'number' && h.mgmt >= 0) setMgmtRaw(h.mgmt);
    } catch {
      /* 무시 */
    }
  }, []);
  const save = (patch: BudgetSaved) => {
    const next = { ...saved, ...patch };
    setSaved(next);
    try {
      localStorage.setItem(BUDGET_KEY, JSON.stringify(next));
    } catch {
      /* 무시 */
    }
  };
  const setMgmt = (v: number) => {
    setMgmtRaw(v);
    try {
      const prev = JSON.parse(localStorage.getItem(HOLDING_KEY) ?? '{}') as object;
      localStorage.setItem(HOLDING_KEY, JSON.stringify({ ...prev, mgmt: v }));
    } catch {
      /* 무시 */
    }
  };
  const takeHome = saved.takeHome ?? Math.round(est.net);
  const living = saved.living ?? null;
  const taxYear = useMemo(() => holdingTax(result.price).total, [result.price]);
  // 다른 대출은 DSR 심사와 같은 방식(신용대출은 정해진 기간에 나눠 갚는다고 봄)으로 월 상환을 어림한다
  const otherDebt = useMemo(() => existingAnnualDebt(input, rules).annual / 12, [input, rules]);
  const b = postPurchaseBudget({ takeHome, mortgage: result.monthlyPayment, otherDebt, holdingTaxYear: taxYear, maintenance: mgmt, living: living ?? 0 });
  const beforeLiving = b.left + (living ?? 0);
  const parts: Array<[string, number, string]> = [
    ['대출 원리금', result.monthlyPayment, 'bg-brick'],
    ['보유세', taxYear / 12, 'bg-ink'],
    ['관리비', mgmt, 'bg-ink/55'],
    ['다른 대출', otherDebt, 'bg-ink/35'],
    ...(living !== null ? [['생활비', living, 'bg-ink/15'] as [string, number, string]] : []),
    ...(b.left > 0 && living !== null ? [['남는 돈', b.left, 'bg-ok'] as [string, number, string]] : []),
  ];
  const shown = parts.filter(([, v]) => v > 0.5);
  // 위기 점검: 한 가지씩만 나빠질 때 매달 남는 돈 (생활비를 넣었을 때만 의미가 있다)
  const leftWith = (o: { mortgage?: number; takeHome?: number }) =>
    postPurchaseBudget({ takeHome: o.takeHome ?? takeHome, mortgage: o.mortgage ?? result.monthlyPayment, otherDebt, holdingTaxYear: taxYear, maintenance: mgmt, living: living ?? 0 }).left;
  const shocks: Array<[string, number, string]> = [
    ['금리가 2%p 오르면', leftWith({ mortgage: annualPayment(result.loan, input.ratePct + 2, result.termYears) / 12 }), '변동·혼합형이라 금리가 다시 정해질 때'],
    ['수입이 30% 줄면', leftWith({ takeHome: takeHome * 0.7 }), '이직·육아휴직·맞벌이 중 한 명 쉬기'],
    ['둘 다 겹치면', leftWith({ mortgage: annualPayment(result.loan, input.ratePct + 2, result.termYears) / 12, takeHome: takeHome * 0.7 }), ''],
  ];
  // 집값이 20% 내리면 내 몫(집값 − 대출)이 얼마나 줄어드나
  const equityNow = result.price - result.loan;
  const equityDrop = result.price * 0.8 - result.loan;
  const tight = b.housingSharePct >= 40;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="grid content-start gap-3">
        <div>
          <MoneyInput
            id="take-home"
            label="월 실수령액"
            value={takeHome}
            onChange={(v) => save({ takeHome: v })}
            onClear={() => save({ takeHome: null })}
            steps={[10, 50]}
            help={
              <Help term="실수령액 어림">
                세전 연소득 {won(input.annualIncome)}을 12로 나눈 월급에서 국민연금 {PAYROLL_2026.pensionPct}%, 건강보험 {PAYROLL_2026.healthPct}%(장기요양 포함), 고용보험 {PAYROLL_2026.employmentPct}%, 근로소득세·지방소득세를 뺀 대략값이에요. 식대 같은 비과세 수당과 부양가족 공제는 넣지 않아 실제 월급명세서보다 조금 적게 나올 수 있어요. 맞벌이면 두 사람 실수령액을 더해 넣으세요.
              </Help>
            }
          />
          <p className="mt-1 text-[13px] text-mute">
            {saved.takeHome ? (
              <>
                직접 넣은 값이에요.{' '}
                <button type="button" onClick={() => save({ takeHome: null })} className="underline">
                  연소득으로 어림한 {won(est.net)}으로 되돌리기
                </button>
              </>
            ) : (
              `세전 연소득 ${won(input.annualIncome)} 기준 어림이에요 (${PAYROLL_2026.label}).`
            )}
          </p>
        </div>
        <MoneyInput id="budget-mgmt" label="월 관리비" value={mgmt} onChange={setMgmt} steps={[5, 10]} help={<Help term="관리비">아파트 관리비는 전용 84㎡ 기준 월 20~35만 원 안팎이 많아요. 보유 비용 탭과 같은 값을 써요.</Help>} />
        <MoneyInput
          id="living"
          label="월 생활비 (식비·교통·통신·보험 등)"
          value={living}
          onChange={(v) => save({ living: v })}
          onClear={() => save({ living: null })}
          steps={[10, 50]}
          placeholder="비워 두면 생활비 빼기 전까지만"
        />
      </div>
      <div>
        <p className="text-sm text-mute">{living === null ? '집·대출에 쓰고 매달 남는 돈 (생활비 빼기 전)' : '생활비까지 쓰고 매달 남는 돈'}</p>
        <p className={`num text-[clamp(30px,4vw,44px)] font-extrabold leading-tight ${(living === null ? beforeLiving : b.left) < 0 ? 'text-brick' : ''}`}>
          {(living === null ? beforeLiving : b.left) < 0 ? '−' : ''}
          {won(Math.abs(living === null ? beforeLiving : b.left))}원
        </p>
        <p className={`mt-1 text-sm ${tight ? 'font-bold text-brick' : 'text-mute'}`}>
          실수령액의 {Math.round(b.housingSharePct)}%가 집(대출 원리금·보유세·관리비)에 나가요.
          {tight ? ' 40%를 넘으면 금리가 오르거나 수입이 줄 때 버티기 어려워요.' : ''}
        </p>
        {shown.length > 0 && (
          <>
            <div className="my-3 flex h-6 gap-0.5 overflow-hidden rounded-md" aria-hidden>
              {shown.map(([k, v, c]) => (
                <div key={k} className={c} style={{ flexGrow: v }} />
              ))}
            </div>
            <ul className="grid gap-1 text-sm">
              {shown.map(([k, v, c]) => (
                <li key={k} className="flex items-center justify-between gap-3 border-b border-line py-1">
                  <span>
                    <i className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-sm ${c}`} />
                    {k}
                  </span>
                  <span className="num">{won(v)}</span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 py-1 font-bold">
                <span>월 실수령액</span>
                <span className="num">{won(takeHome)}</span>
              </li>
            </ul>
          </>
        )}
        {living !== null && b.left < 0 && (
          <p className="mt-3 border-l-[3px] border-brick bg-brick-soft px-3 py-1.5 text-sm" role="note">
            매달 {won(-b.left)}이 모자라요. 매매가나 대출을 줄이거나, 만기를 늘려 월 상환을 낮춰 보세요.
          </p>
        )}
        {living !== null && b.left >= 0 && takeHome > 0 && (
          <p className="mt-3 text-sm text-mute">
            남는 돈은 실수령액의 {Math.round((b.left / takeHome) * 100)}%예요. 갑자기 쓸 일을 대비해 매달 나가는 돈의 3~6개월치({won(b.spend * 3)}~{won(b.spend * 6)}, 대출 상환 포함) 비상금을 따로 두세요.
          </p>
        )}
        {living !== null && (
          <div className="mt-5">
            <h3 className="text-base font-bold">나빠지면 버틸 수 있나</h3>
            <ul className="mt-2 grid gap-1 text-sm">
              {shocks.map(([k, v, why]) => (
                <li key={k} className="flex items-baseline justify-between gap-3 border-b border-line py-1.5">
                  <span>
                    {k}
                    {why && <span className="block text-[13px] text-mute">{why}</span>}
                  </span>
                  <span className={`num shrink-0 font-bold ${v < 0 ? 'text-brick' : ''}`}>{v < 0 ? `매달 ${won(-v)} 모자람` : `${won(v)} 남음`}</span>
                </li>
              ))}
              <li className="flex items-baseline justify-between gap-3 py-1.5">
                <span>
                  집값이 20% 내리면
                  <span className="block text-[13px] text-mute">팔지 않으면 손실이 아니지만, 갈아타거나 급히 팔 때 내 몫이 줄어요</span>
                </span>
                <span className={`num shrink-0 font-bold ${equityDrop < 0 ? 'text-brick' : ''}`}>
                  내 몫 {won(equityNow)} → {equityDrop < 0 ? `−${won(-equityDrop)}` : won(equityDrop)}
                </span>
              </li>
            </ul>
          </div>
        )}
        <p className="mt-3 text-[13px] text-mute">보유세는 1년치를 12로 나눴어요. 재산세는 7월·9월, 종부세는 12월에 한꺼번에 나가요.</p>
      </div>
    </div>
  );
}
