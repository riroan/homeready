'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatManwon, getRuleSet, maxAffordablePrice, type PurchaseInput } from '@homeready/engine';
import { KakaoMarketMap } from './KakaoMarketMap';

/** 계산기에 저장된 조건이 있으면 그 조건으로 살 수 있는 최대 매매가 (없으면 0: 색칠 안 함) */
function savedMaxPrice(): number {
  try {
    const s = JSON.parse(localStorage.getItem('homeready.calculator.v2') ?? 'null') as { input?: PurchaseInput } | null;
    const blank = JSON.parse(localStorage.getItem('homeready.blank.v1') ?? '[]') as unknown;
    const inp = s?.input;
    if (!inp || !(inp.cash > 0) || !(inp.annualIncome > 0)) return 0;
    if (Array.isArray(blank) && (blank.includes('cash') || blank.includes('annualIncome'))) return 0;
    const { price: _p, ...rest } = inp;
    return Math.max(0, maxAffordablePrice(rest, getRuleSet(new Date())).price);
  } catch {
    return 0;
  }
}

export function MapView() {
  const [status, setStatus] = useState<{ kakaoJsKey?: string | null } | 'loading' | 'error'>('loading');
  const [type, setType] = useState<'apt' | 'villa'>('apt');
  const [maxPrice, setMaxPrice] = useState(0);
  useEffect(() => {
    setMaxPrice(savedMaxPrice());
    fetch('/api/market/status')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { kakaoJsKey?: string | null }) => setStatus(d), () => setStatus('error'));
  }, []);
  const jsKey = typeof status === 'object' ? status.kakaoJsKey : null;
  return (
    <section aria-label="시세 지도" className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-lg bg-stone p-1" role="group" aria-label="주택 종류">
          {([['apt', '아파트'], ['villa', '빌라']] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={type === k}
              onClick={() => setType(k)}
              className={`min-h-10 rounded-md px-3 text-sm ${type === k ? 'bg-panel font-bold shadow-sm' : 'text-mute hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-[13px] text-mute">
          {maxPrice > 0 ? (
            <>계산기 조건으로 살 수 있는 최대 매매가 <b className="num text-ink">{formatManwon(maxPrice)}원</b> 안이면 초록색이에요.</>
          ) : (
            <>
              <Link href="/" className="underline">계산기</Link>에 현금·연소득을 넣으면 살 수 있는 단지를 초록색으로 보여 줘요.
            </>
          )}
        </p>
      </div>
      {status === 'loading' && <p className="py-20 text-center text-sm text-mute">불러오는 중…</p>}
      {status === 'error' && <p className="py-20 text-center text-sm text-mute">시세 지도를 불러오지 못했어요. 잠시 뒤 다시 열어 보세요.</p>}
      {typeof status === 'object' && !jsKey && (
        <p className="py-20 text-center text-sm text-mute">시세 지도는 아직 준비 중이에요. 계산기의 &lsquo;실거래가&rsquo; 탭에서 구별 시세를 볼 수 있어요.</p>
      )}
      {jsKey && (
        <KakaoMarketMap
          jsKey={jsKey}
          type={type}
          maxPrice={maxPrice}
          tall
          onUsePrice={(t) => {
            // 계산기로 넘어가 그 값으로 살 수 있는지 본다
            window.location.href = `/#price=${Math.round(t.price)}&area=${t.areaM2}&name=${encodeURIComponent(t.aptName)}`;
          }}
        />
      )}
    </section>
  );
}
