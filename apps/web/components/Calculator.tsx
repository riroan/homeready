'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  calcPurchase,
  formatManwon as won,
  getRuleSetById,
  maxAffordablePrice,
  type LimitKind,
  type Lender,
  type OwnerStatus,
  type PurchaseInput,
  type RateType,
  type Region,
} from '@homeready/engine';

type Mode = 'forward' | 'reverse';

const DEFAULTS: PurchaseInput = {
  region: 'regulated',
  owner: 'firstTime',
  price: 90_000,
  cash: 35_000,
  annualIncome: 9_000,
  ratePct: 4.0,
  termYears: 30,
  rateType: 'mixed',
  lender: 'bank',
  creditBalance: 3_000,
  creditRatePct: 5.5,
  otherAnnualDebt: 0,
  over85: false,
};

const REGIONS: Array<[Region, string]> = [
  ['regulated', '규제지역 (서울 전역, 과천·분당·광명 등 경기 15곳)'],
  ['metro', '수도권 비규제 (인천, 그 외 경기)'],
  ['local', '지방 (비수도권)'],
];
const OWNERS: Array<[OwnerStatus, string]> = [
  ['firstTime', '무주택, 생애최초 구입'],
  ['noHome', '무주택 (일반)'],
  ['oneHomeDispose', '1주택, 기존 집 처분 조건'],
  ['oneHomeKeep', '1주택, 기존 집 유지'],
  ['multiHome', '2주택 이상'],
];
const RATE_TYPES: Array<[RateType, string]> = [
  ['variable', '변동형'],
  ['mixed', '혼합형 (5년 고정 후 변동)'],
  ['periodic', '주기형 (5년 주기)'],
  ['fixed', '전 기간 고정'],
];
const LIMIT_NAME: Record<LimitKind, string> = { ltv: 'LTV', cap: '총액 한도', dsr: 'DSR' };
const STORAGE_KEY = 'homeready.calculator.v1';

export default function Calculator() {
  const [input, setInput] = useState<PurchaseInput>(DEFAULTS);
  const [mode, setMode] = useState<Mode>('forward');
  const [scenario2027, setScenario2027] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { input?: Partial<PurchaseInput>; mode?: Mode; scenario2027?: boolean };
        if (saved.input) setInput({ ...DEFAULTS, ...saved.input });
        if (saved.mode) setMode(saved.mode);
        if (typeof saved.scenario2027 === 'boolean') setScenario2027(saved.scenario2027);
      }
    } catch {
      /* 저장소를 쓸 수 없으면 기본값으로 */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ input, mode, scenario2027 }));
    } catch {
      /* 무시 */
    }
  }, [input, mode, scenario2027, loaded]);

  const rules = getRuleSetById(scenario2027 ? '2027H1-provisional' : '2026H2');
  const result = useMemo(() => {
    if (mode === 'reverse') {
      const { price: _ignored, ...rest } = input;
      return maxAffordablePrice(rest, rules);
    }
    return calcPurchase(input, rules);
  }, [input, mode, rules]);

  const set = <K extends keyof PurchaseInput>(key: K, value: PurchaseInput[K]) => setInput((p) => ({ ...p, [key]: value }));
  const num = (key: keyof PurchaseInput) => (e: React.ChangeEvent<HTMLInputElement>) => set(key, (parseFloat(e.target.value) || 0) as never);

  const finite = (Object.keys(result.limits) as LimitKind[]).map((k) => result.limits[k]).filter(Number.isFinite);
  const maxLimit = Math.max(1, ...finite);
  const monthlyIncome = input.annualIncome / 12;
  const burden = monthlyIncome > 0 ? (result.monthlyPayment / monthlyIncome) * 100 : 0;
  const ownCash = Math.max(0, result.price - result.loan);

  const why: Record<LimitKind, string> = {
    ltv:
      result.ltvPct === 0
        ? '이 지역에서 지금 보유 상태로는 주택구입 목적 주담대가 나오지 않습니다.'
        : '집값 대비 비율(LTV)이 막고 있어요. 현금을 더 모으거나 LTV가 높은 조건(생애최초, 비규제지역)을 검토해 보세요.',
    cap: '수도권·규제지역의 시가 구간별 총액 한도가 막고 있어요. 소득이 늘어도 한도는 더 늘지 않습니다.',
    dsr: '소득 대비 상환액(DSR)이 막고 있어요. 신용대출을 줄이거나, 고정금리 비중이 높은 상품을 고르거나, 만기를 늘리면 한도가 커집니다.',
  };

  const notes: Array<{ tone: 'ok' | 'bad'; text: string }> = [];
  if (mode === 'forward') {
    notes.push(
      result.cashGap >= 0
        ? { tone: 'ok', text: `현금으로 살 수 있어요. 잔금 후 ${won(result.cashGap)}이 남습니다. 월 상환액 6개월치(${won(result.monthlyPayment * 6)}) 이상은 비상금으로 남겨 두세요.` }
        : { tone: 'bad', text: `현금이 ${won(-result.cashGap)} 부족합니다. 매달 300만원씩 모으면 약 ${Math.ceil(-result.cashGap / 300)}개월이 걸려요.` },
    );
  }
  if (burden > 40) notes.push({ tone: 'bad', text: '월 상환액이 월소득의 40%를 넘습니다. 금리가 오르면 부담이 커져요.' });
  if (result.termYears < input.termYears) notes.push({ tone: 'bad', text: `이 지역 주담대는 만기를 ${result.termYears}년까지만 인정해서 ${result.termYears}년으로 계산했어요.` });
  if (input.owner === 'firstTime' && input.region !== 'local') notes.push({ tone: 'ok', text: '생애최초 우대 LTV 70%를 적용했어요. 수도권·규제지역은 6개월 안에 전입해야 합니다.' });
  if (input.owner === 'oneHomeDispose') notes.push({ tone: 'ok', text: '기존 주택을 정해진 기한(보통 6개월) 안에 판다는 조건으로 계산했어요.' });
  if (result.creditStressApplied) notes.push({ tone: 'bad', text: '신용대출이 1억을 넘어 신용대출에도 스트레스 금리 1.5%를 더했어요.' });
  if (input.region === 'local' && !scenario2027) notes.push({ tone: 'ok', text: '지방 주담대는 12월 31일까지 스트레스 금리를 절반만 반영해요. 아래 2027년 가정을 켜서 차이를 확인해 보세요.' });

  const field = 'w-full min-h-11 rounded-lg border border-line bg-stone px-3 py-2 text-ink outline-none focus:ring-2 focus:ring-brick';
  const labelCls = 'mb-1 block text-sm text-mute';

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* 결과: 모바일에서는 위로 */}
      <section aria-live="polite" className="order-first rounded-2xl border border-line bg-panel p-5 lg:order-last">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
          <div>
            <p className="text-sm text-mute">{mode === 'reverse' ? '살 수 있는 최대 매매가' : '받을 수 있는 최대 주담대'}</p>
            <p className="num text-[clamp(40px,6vw,64px)] font-extrabold leading-none tracking-tight">
              {won(mode === 'reverse' ? result.price : result.loan)}
              <span className="ml-1 text-[0.42em] font-bold">원</span>
            </p>
            {mode === 'reverse' && <p className="mt-2 text-sm text-mute">이때 대출 {won(result.loan)}</p>}
          </div>
          <span className="rounded-full bg-brick-soft px-3 py-1 text-sm font-bold text-brick">
            {result.loan <= 0 ? '대출 불가' : `${LIMIT_NAME[result.binding]}이 결정`}
          </span>
        </div>

        <div className="mt-4 grid gap-2.5">
          {(Object.keys(result.limits) as LimitKind[]).map((k) => {
            const v = result.limits[k];
            const bind = k === result.binding;
            const label = k === 'ltv' ? `LTV ${result.ltvPct}%` : k === 'dsr' ? `DSR ${result.dsrLimitPct}%` : '총액 한도';
            return (
              <div key={k} className="grid grid-cols-[5.5em_minmax(0,1fr)_6.5em] items-center gap-3 text-sm sm:grid-cols-[7em_minmax(0,1fr)_7em]">
                <span className={bind ? 'font-extrabold text-brick' : ''}>{label}</span>
                <div className="h-5 overflow-hidden rounded bg-line/60">
                  <div
                    className={`h-full rounded transition-[width] duration-300 ${bind ? 'bg-brick' : 'bg-ink/30'}`}
                    style={{ width: `${Number.isFinite(v) ? (v / maxLimit) * 100 : 0}%` }}
                  />
                </div>
                <span className="num text-right">{Number.isFinite(v) ? won(v) : '해당 없음'}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-sm text-mute">{why[result.binding]}</p>

        <h2 className="mt-5 text-base font-bold">집값을 치르는 돈</h2>
        <div className="my-2 flex h-7 overflow-hidden rounded-md">
          <div className="bg-brick" style={{ flexGrow: result.loan }} />
          <div className="bg-ink" style={{ flexGrow: ownCash }} />
          <div className="bg-ink/35" style={{ flexGrow: result.costs.total }} />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-mute">
          <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-brick" />주담대 {won(result.loan)}</span>
          <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-ink" />내 현금 {won(ownCash)}</span>
          <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-ink/35" />세금·중개·법무 {won(result.costs.total)}</span>
        </div>

        <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(8.5em,1fr))] gap-3">
          {[
            ['필요한 총 현금', won(result.cashNeeded)],
            [result.cashGap >= 0 ? '현금 여유' : '현금 부족', won(Math.abs(result.cashGap))],
            ['월 상환액', won(result.monthlyPayment)],
            ['금리 2%p 오르면', won(result.monthlyPaymentPlus2)],
            ['월 상환 ÷ 월소득', `${burden.toFixed(0)}%`],
            ['스트레스 가산', `+${result.stressAddPct.toFixed(2)}%p`],
          ].map(([k, v]) => (
            <div key={k} className="border-t-2 border-ink pt-1.5">
              <b className="num block text-xl">{v}</b>
              <span className="text-[13px] text-mute">{k}</span>
            </div>
          ))}
        </div>

        <div className="mt-3 grid gap-2">
          {notes.map((n) => (
            <p key={n.text} className={`border-l-[3px] px-3 py-1.5 text-sm ${n.tone === 'ok' ? 'border-ok bg-ok/10' : 'border-brick bg-brick-soft'}`}>
              {n.text}
            </p>
          ))}
        </div>

        <details className="mt-3 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-bold">계산 과정 보기</summary>
          <div className="space-y-2 text-mute">
            <p>① LTV: {won(result.price)} × {result.ltvPct}% = <b className="text-ink">{won(result.limits.ltv)}</b></p>
            <p>② 총액 한도: {Number.isFinite(result.limits.cap) ? <b className="text-ink">{won(result.limits.cap)}</b> : '지방은 없음'}</p>
            <p>
              ③ DSR: 연소득 {won(input.annualIncome)} × {result.dsrLimitPct}% − 기존 대출 연 원리금 {won(result.existingAnnualDebt)} = 상환 여력 {won(result.annualRoom)}.
              심사 금리 {result.dsrRatePct.toFixed(2)}%(대출금리 + 스트레스 {result.stressAddPct.toFixed(2)}%p), {result.termYears}년 원리금균등 →{' '}
              <b className="text-ink">{won(result.limits.dsr)}</b>
            </p>
            <p>④ 최종: 셋 중 가장 낮은 값 <b className="text-ink">{won(result.loan)}</b>, 대출 후 DSR {result.dsrAfterPct.toFixed(1)}%</p>
            <p>
              취득세 {result.costs.acquisitionTax.ratePct}% 기준 {won(result.costs.acquisitionTax.total)}
              {result.costs.acquisitionTax.relief > 0 && ` (생애최초 감면 ${won(result.costs.acquisitionTax.relief)} 반영)`} · 중개보수(부가세 포함){' '}
              {won(result.costs.brokerage)} · 법무·기타 추정 {won(result.costs.misc)}
            </p>
          </div>
        </details>
      </section>

      {/* 입력 */}
      <section className="grid grid-cols-1 content-start gap-x-3.5 gap-y-3 rounded-2xl border border-line bg-panel p-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <span className={labelCls}>계산 방식</span>
          <div className="flex gap-1.5">
            {(
              [
                ['forward', '이 집 살 수 있나'],
                ['reverse', '얼마짜리까지 되나'],
              ] as const
            ).map(([m, t]) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={`min-h-11 flex-1 rounded-lg border px-3 text-[15px] ${mode === m ? 'border-ink bg-ink text-stone' : 'border-line bg-stone'}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <Select id="region" label="주택 소재지" value={input.region} options={REGIONS} onChange={(v) => set('region', v)} full className={field} labelCls={labelCls} />
        <Select id="owner" label="주택 보유 상태" value={input.owner} options={OWNERS} onChange={(v) => set('owner', v)} full className={field} labelCls={labelCls} />
        {mode === 'forward' && <Num id="price" label="매매가" unit="만원" value={input.price} step={1000} onChange={num('price')} className={field} labelCls={labelCls} />}
        <Num id="cash" label="보유 현금" unit="만원" value={input.cash} step={1000} onChange={num('cash')} className={field} labelCls={labelCls} />
        <Num id="income" label="연소득 (세전)" unit="만원" value={input.annualIncome} step={100} onChange={num('annualIncome')} className={field} labelCls={labelCls} />
        <Num id="rate" label="주담대 금리" unit="%" value={input.ratePct} step={0.05} onChange={num('ratePct')} className={field} labelCls={labelCls} />
        <Select
          id="term"
          label="만기"
          value={String(input.termYears)}
          options={[['40', '40년'], ['30', '30년'], ['20', '20년'], ['10', '10년']]}
          onChange={(v) => set('termYears', Number(v))}
          className={field}
          labelCls={labelCls}
        />
        <Select id="rateType" label="금리 유형" value={input.rateType} options={RATE_TYPES} onChange={(v) => set('rateType', v)} className={field} labelCls={labelCls} />
        <Num id="credit" label="기존 신용대출 잔액" unit="만원" value={input.creditBalance} step={100} onChange={num('creditBalance')} className={field} labelCls={labelCls} />
        <Num id="creditRate" label="신용대출 금리" unit="%" value={input.creditRatePct} step={0.1} onChange={num('creditRatePct')} className={field} labelCls={labelCls} />
        <Num id="other" label="기타 대출 연 원리금" unit="만원" value={input.otherAnnualDebt} step={50} onChange={num('otherAnnualDebt')} className={field} labelCls={labelCls} />
        <Select<Lender>
          id="lender"
          label="금융권"
          value={input.lender}
          options={[['bank', '은행 (DSR 40%)'], ['nonBank', '2금융권 (DSR 50%)']]}
          onChange={(v) => set('lender', v)}
          className={field}
          labelCls={labelCls}
        />
        <label className="flex min-h-11 items-center gap-2 text-[15px] sm:col-span-2">
          <input type="checkbox" className="h-5 w-5 accent-brick" checked={input.over85} onChange={(e) => set('over85', e.target.checked)} />
          전용 85㎡ 초과 (농어촌특별세 추가)
        </label>
        <label className="flex min-h-11 items-center gap-2 text-[15px] sm:col-span-2">
          <input type="checkbox" className="h-5 w-5 accent-brick" checked={scenario2027} onChange={(e) => setScenario2027(e.target.checked)} />
          2027년 가정: 지방 주담대 유예 종료 (스트레스 0.75% → 1.5%)
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button
            type="button"
            onClick={() => {
              setInput(DEFAULTS);
              setMode('forward');
              setScenario2027(false);
            }}
            className="min-h-11 rounded-lg border border-line px-4"
          >
            예시값으로 되돌리기
          </button>
          <span className="text-[13px] text-mute">예시: 연봉 9천, 현금 3.5억, 서울 9억 아파트</span>
        </div>
        <p className="text-[13px] text-mute sm:col-span-2">
          {rules.label} 기준{rules.provisional ? ' (발표 전 가정)' : ''}. 참고용 추정치이며 실제 한도는 은행 심사(소득 인정 방식, 담보 평가액, 신용점수)에 따라 달라집니다.
          {rules.verify.length > 0 && ' 일부 수치(금리 유형별 적용비율 등)는 금융위 원문 대조 전입니다.'}
        </p>
      </section>
    </div>
  );
}

function Num(props: {
  id: string;
  label: string;
  unit: string;
  value: number;
  step: number;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  className: string;
  labelCls: string;
}) {
  return (
    <div>
      <label htmlFor={props.id} className={props.labelCls}>{props.label}</label>
      <div className="relative">
        <input id={props.id} type="number" inputMode="decimal" min={0} step={props.step} value={props.value} onChange={props.onChange} className={`${props.className} pr-12`} />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-mute">{props.unit}</span>
      </div>
    </div>
  );
}

function Select<T extends string>(props: {
  id: string;
  label: string;
  value: T;
  options: Array<[T, string]> | Array<[string, string]>;
  onChange: (v: T) => void;
  full?: boolean;
  className: string;
  labelCls: string;
}) {
  return (
    <div className={props.full ? 'sm:col-span-2' : ''}>
      <label htmlFor={props.id} className={props.labelCls}>{props.label}</label>
      <select id={props.id} value={props.value} onChange={(e) => props.onChange(e.target.value as T)} className={props.className}>
        {(props.options as Array<[string, string]>).map(([v, t]) => (
          <option key={v} value={v}>{t}</option>
        ))}
      </select>
    </div>
  );
}
