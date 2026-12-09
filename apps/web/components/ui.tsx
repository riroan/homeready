'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { formatManwon } from '@homeready/engine';

export const field =
  'w-full min-h-11 rounded-lg border border-line bg-stone px-3 py-2 text-ink outline-none focus:ring-2 focus:ring-brick';
export const labelCls = 'mb-1 flex items-center gap-1 text-sm text-mute';
export const panel = 'rounded-2xl border border-line bg-panel p-5';

/** 용어 옆의 ? 버튼. 누르면 아래에 설명이 펼쳐진다. */
export function Help({ term, children }: { term: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${term} 설명`}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-line text-xs font-bold text-mute hover:border-ink hover:text-ink"
      >
        ?
      </button>
      {open && (
        <span id={id} role="note" className="mt-1 block max-w-[34ch] rounded-lg bg-ink px-3 py-2 text-[13px] leading-relaxed text-stone">
          {children}
        </span>
      )}
    </span>
  );
}

/** 만원 단위 금액 입력. 아래에 억 단위로 읽어 주고 빠른 증감 버튼을 둔다. */
export function MoneyInput(props: {
  id: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
  steps?: number[];
  help?: React.ReactNode;
}) {
  const steps = props.steps ?? [1_000, 10_000];
  return (
    <div>
      <div className={labelCls}>
        <label htmlFor={props.id}>{props.label}</label>
        {props.help}
        <span className="num ml-auto text-[13px] font-bold text-ink" aria-live="polite">{formatManwon(props.value)}원</span>
      </div>
      <div className="relative">
        <input
          id={props.id}
          type="number"
          inputMode="numeric"
          min={0}
          step={steps[0]}
          value={props.value}
          onChange={(e) => props.onChange(Math.max(0, parseFloat(e.target.value) || 0))}
          className={`${field} pr-12`}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-mute">만원</span>
      </div>
      <div className="mt-1 flex flex-wrap justify-end gap-1">
        {[
          { d: -steps[0]!, t: `−${formatManwon(steps[0]!)}` },
          { d: steps[0]!, t: `+${formatManwon(steps[0]!)}` },
          ...(steps[1] ? [{ d: steps[1], t: `+${formatManwon(steps[1])}` }] : []),
        ].map((b) => (
          <button
            key={b.t}
            type="button"
            onClick={() => props.onChange(Math.max(0, props.value + b.d))}
            className="min-h-8 rounded-md border border-line px-2 text-xs text-mute hover:text-ink"
            aria-label={`${props.label} ${b.t}`}
          >
            {b.t}
          </button>
        ))}
      </div>
    </div>
  );
}

export function NumberInput(props: {
  id: string;
  label: string;
  unit: string;
  value: number;
  step: number;
  onChange: (v: number) => void;
  help?: React.ReactNode;
}) {
  return (
    <div>
      <div className={labelCls}>
        <label htmlFor={props.id}>{props.label}</label>
        {props.help}
      </div>
      <div className="relative">
        <input
          id={props.id}
          type="number"
          inputMode="decimal"
          min={0}
          step={props.step}
          value={props.value}
          onChange={(e) => props.onChange(Math.max(0, parseFloat(e.target.value) || 0))}
          className={`${field} pr-12`}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-mute">{props.unit}</span>
      </div>
    </div>
  );
}

export function Select<T extends string>(props: {
  id: string;
  label: string;
  value: T;
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (v: T) => void;
  className?: string;
  help?: React.ReactNode;
}) {
  return (
    <div className={props.className}>
      <div className={labelCls}>
        <label htmlFor={props.id}>{props.label}</label>
        {props.help}
      </div>
      <select id={props.id} value={props.value} onChange={(e) => props.onChange(e.target.value as T)} className={field}>
        {props.options.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </div>
  );
}

export interface Series {
  label: string;
  values: number[];
  /** CSS 색 (var() 가능) */
  color: string;
  area?: boolean;
  dashed?: boolean;
}

/**
 * 가벼운 선 그래프. 실제 픽셀 크기로 그리고 크기가 바뀌면 다시 그린다.
 * x축은 xLabels 개수만큼 균등 간격.
 */
export function LineChart({ series, xLabels, format, height = 260, marker }: {
  series: Series[];
  xLabels: string[];
  format: (v: number) => string;
  height?: number;
  /** 세로 표시선 위치 (인덱스, 소수 가능)와 글자 */
  marker?: { at: number; label: string };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const pad = { l: 8, r: 8, t: 16, b: 26 };
  const H = height;
  const all = series.flatMap((s) => s.values).filter(Number.isFinite);
  const max = Math.max(1, ...all) * 1.08;
  const n = Math.max(2, xLabels.length);
  const x = (i: number) => pad.l + (i / (n - 1)) * (w - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const every = Math.ceil(xLabels.length / (w < 520 ? 4 : 8));
  const gridVals = [0.25, 0.5, 0.75, 1].map((f) => (max / 1.08) * f);

  return (
    <div ref={ref} className="relative w-full min-w-0 overflow-hidden">
      <svg width={w} height={H} role="img" aria-label={series.map((s) => s.label).join(', ')} className="block">
        {gridVals.map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={w - pad.r} y1={y(g)} y2={y(g)} stroke="var(--color-line)" strokeWidth={1} />
            <text x={w - pad.r} y={y(g) - 4} textAnchor="end" fontSize={12} fill="var(--color-mute)" style={{ paintOrder: 'stroke', stroke: 'var(--color-panel)', strokeWidth: 4 }}>
              {format(g)}
            </text>
          </g>
        ))}
        {series.map((s) => {
          const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
          return (
            <g key={s.label}>
              {s.area && s.values.length > 1 && (
                <polygon points={`${x(0)},${y(0)} ${pts} ${x(s.values.length - 1)},${y(0)}`} fill={s.color} opacity={0.14} />
              )}
              <polyline points={pts} fill="none" stroke={s.color} strokeWidth={2.5} strokeDasharray={s.dashed ? '6 5' : undefined} strokeLinejoin="round" />
            </g>
          );
        })}
        {marker && (
          <g>
            <line x1={x(marker.at)} x2={x(marker.at)} y1={pad.t} y2={H - pad.b} stroke="var(--color-brick)" strokeWidth={1.5} />
            <text
              x={x(marker.at) > w / 2 ? x(marker.at) - 6 : x(marker.at) + 6}
              y={H - pad.b - 10}
              textAnchor={x(marker.at) > w / 2 ? 'end' : 'start'}
              fontSize={13}
              fontWeight={700}
              fill="var(--color-brick)"
              style={{ paintOrder: 'stroke', stroke: 'var(--color-panel)', strokeWidth: 4 }}
            >
              {marker.label}
            </text>
          </g>
        )}
        {xLabels.map((l, i) =>
          i % every === 0 || i === xLabels.length - 1 ? (
            <text key={i} x={x(i)} y={H - 6} fontSize={12} fill="var(--color-mute)" textAnchor={i === 0 ? 'start' : i === xLabels.length - 1 ? 'end' : 'middle'}>
              {l}
            </text>
          ) : null,
        )}
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-mute">
        {series.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <i className="inline-block h-0.5 w-4" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}
