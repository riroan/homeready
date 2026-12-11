'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AREA_BANDS, bandOf, formatManwon as won, type AreaBand, type Trade } from '@homeready/engine';
import { loadSdk, savedView, short, useStored, VIEW_KEY, type KMap, type KOverlay } from './KakaoMarketMap';
import { Select } from './ui';

/**
 * 카카오 지도 위 청약 분양 공고.
 * 공고는 우리 서버 DB(/api/market/presales)에서 한 번에 받는다 (전국 수백 건, 청약홈 API는 새벽 배치만 부른다).
 * 멀리서는 시·도별 공고 수, 가까이 가면 공고마다 최저 분양가와 일정.
 */

export interface PresaleModel { type: string; areaM2: number; units: number; price: number | null }
export interface PresaleItem {
  id: string;
  kind: string;
  name: string;
  address: string;
  region: string;
  units: number;
  noticeDate: string | null;
  receiptBegin: string | null;
  receiptEnd: string | null;
  winnerDate: string | null;
  contractBegin: string | null;
  contractEnd: string | null;
  moveIn: string | null;
  url: string | null;
  models: PresaleModel[];
  minPrice: number | null;
  maxPrice: number | null;
  lat: number;
  lng: number;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
/** 오늘(YYYY-MM-DD) 기준 진행 단계 */
export function presaleStage(p: Pick<PresaleItem, 'receiptBegin' | 'receiptEnd' | 'winnerDate' | 'contractEnd'>, today: string): { label: string; done: boolean } {
  if (p.receiptBegin && today < p.receiptBegin) {
    const d = daysBetween(today, p.receiptBegin);
    return { label: `접수 D-${d}`, done: false };
  }
  if (p.receiptEnd && today <= p.receiptEnd) return { label: '접수 중', done: false };
  if (p.winnerDate && today <= p.winnerDate) return { label: '발표 대기', done: false };
  if (p.contractEnd && today <= p.contractEnd) return { label: '계약 중', done: false };
  return { label: '마감', done: true };
}
const todayKst = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const md = (d: string | null) => (d ? `${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}` : '');
const range = (a: string | null, b: string | null) => (a && b && a !== b ? `${md(a)}~${md(b)}` : md(a ?? b));
/** '서울특별시 …' → '서울' (시·도 묶음 핀) */
const sido = (p: PresaleItem) => p.region || p.address.split(' ')[0]!.replace(/(특별자치|특별|광역)?(시|도)$/, '').slice(0, 4);

/** 필터 (다음 접속에도 기억) */
export interface PresaleFilter { band: AreaBand | 'all'; price: string; units: string; moveIn: string }
const NO_FILTER: PresaleFilter = { band: 'all', price: 'all', units: '0', moveIn: 'all' };
const PRICES: Record<string, [number, number]> = { u3: [0, 30000], '3to6': [30000, 60000], '6to9': [60000, 90000], o9: [90000, Infinity] };
/**
 * 필터에 맞는지와 핀에 쓸 최저 분양가. 평형·가격대는 주택형 하나라도 둘 다 맞으면 통과하고, 최저가도 맞는 주택형 중에서.
 * 무순위·잔여세대는 남은 세대 수라 세대수 필터에 거의 걸린다.
 */
export function matchPresale(p: PresaleItem, f: PresaleFilter, today: string, maxPrice: number): { ok: boolean; minPrice: number | null } {
  const no = { ok: false, minPrice: null };
  if (p.units < (Number(f.units) || 0)) return no;
  if (f.moveIn !== 'all') {
    if (!p.moveIn) return no;
    const m = (Number(p.moveIn.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(p.moveIn.slice(4, 6)) - Number(today.slice(5, 7));
    if (f.moveIn === '2' ? m > 24 : f.moveIn === '4' ? m <= 24 || m > 48 : f.moveIn === 'later' ? m <= 48 : false) return no;
  }
  const range = f.price === 'fits' ? (maxPrice > 0 ? [0, maxPrice] : null) : (PRICES[f.price] ?? null);
  const band = f.band in AREA_BANDS ? f.band : null;
  if (!range && !band) return { ok: true, minPrice: p.minPrice };
  const prices = p.models.filter((m) => (!band || bandOf(m.areaM2) === band) && (!range || (m.price != null && m.price > range[0] && m.price <= range[1])));
  if (prices.length === 0) return no;
  const known = prices.flatMap((m) => (m.price != null ? [m.price] : []));
  return { ok: true, minPrice: known.length ? Math.min(...known) : null };
}

let cache: Promise<{ items: PresaleItem[]; updatedAt?: string | null }> | null = null;
function getPresales() {
  cache ??= fetch('/api/market/presales').then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
  cache.catch(() => (cache = null));
  return cache;
}

export function KakaoPresaleMap({ jsKey, maxPrice, onUsePrice, leading }: { jsKey: string; maxPrice: number; onUsePrice: (t: Trade) => void; leading?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<KMap | null>(null);
  const overlays = useRef<KOverlay[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [items, setItems] = useState<PresaleItem[]>([]);
  const [picked, setPicked] = useState<PresaleItem | null>(null);
  /** 마감한 공고도 보기 */
  const [showDone, setShowDone] = useStored('homeready.presale.showDone.v1', false);
  const [filter, setFilter] = useStored('homeready.presale.filter.v1', NO_FILTER);
  const draw = useRef<() => void>(() => {});
  const latest = useRef({ items, maxPrice, showDone, filter });
  latest.current = { items, maxPrice, showDone, filter };
  const today = useMemo(todayKst, []);

  useEffect(() => {
    let alive = true;
    Promise.all([loadSdk(jsKey), getPresales()]).then(
      ([k, d]) => {
        if (!alive || !box.current) return;
        const start = savedView();
        const map = new k.maps.Map(box.current, { center: new k.maps.LatLng(start.lat, start.lng), level: start.level });
        map.addControl(new k.maps.ZoomControl(), k.maps.ControlPosition.RIGHT);
        mapRef.current = map;
        latest.current.items = d.items;
        setItems(d.items);
        draw.current = () => {
          const zoom = map.getLevel();
          const c = map.getCenter();
          try {
            sessionStorage.setItem(VIEW_KEY, JSON.stringify({ lat: c.getLat(), lng: c.getLng(), level: zoom }));
          } catch {}
          const { items: all, maxPrice: max, showDone: done, filter: f } = latest.current;
          const shown = all.flatMap((p) => {
            const m = matchPresale(p, f, today, max);
            return m.ok && (done || !presaleStage(p, today).done) ? [{ ...p, minPrice: m.minPrice }] : [];
          });
          for (const o of overlays.current) o.setMap(null);
          // 멀리서는 시·도별로 묶는다 (전국 공고가 한곳에 겹치지 않게)
          if (zoom >= 10) {
            const groups = new Map<string, PresaleItem[]>();
            for (const p of shown) groups.set(sido(p), [...(groups.get(sido(p)) ?? []), p]);
            overlays.current = [...groups].map(([name, ps]) => {
              const lat = ps.reduce((s, p) => s + p.lat, 0) / ps.length;
              const lng = ps.reduce((s, p) => s + p.lng, 0) / ps.length;
              const el = pin(name, `${ps.length}곳`, 'gu');
              el.setAttribute('aria-label', `${name} 분양 공고 ${ps.length}곳`);
              el.onclick = () => map.setLevel(8, { anchor: new k.maps.LatLng(lat, lng) });
              const o = new k.maps.CustomOverlay({ position: new k.maps.LatLng(lat, lng), content: el, yAnchor: 1, clickable: true });
              o.setMap(map);
              return o;
            });
            return;
          }
          overlays.current = shown.map((p) => {
            const st = presaleStage(p, today);
            const fits = max > 0 && p.minPrice != null && p.minPrice <= max;
            const el = pin(p.name, p.minPrice != null ? `${short(p.minPrice)}~` : '분양가 —', `complex presale ${st.done ? 'over' : fits ? 'fits' : max > 0 ? 'over' : ''}`);
            const s = document.createElement('span');
            s.className = 's';
            s.textContent = st.label;
            el.append(s);
            el.setAttribute('aria-label', `${p.name} 분양 ${st.label}, 최저 분양가 ${p.minPrice != null ? won(p.minPrice) : '없음'}`);
            el.onclick = () => setPicked(p);
            // 마감한 공고는 진행 중인 공고 밑으로
            const o = new k.maps.CustomOverlay({ position: new k.maps.LatLng(p.lat, p.lng), content: el, yAnchor: 1, clickable: true, zIndex: st.done ? 0 : 1 });
            o.setMap(map);
            return o;
          });
        };
        k.maps.event.addListener(map, 'idle', () => draw.current());
        draw.current();
        setState('ok');
      },
      () => alive && setState('error'),
    );
    return () => {
      alive = false;
      for (const o of overlays.current) o.setMap(null);
      overlays.current = [];
    };
  }, [jsKey, today]);
  useEffect(() => draw.current(), [maxPrice, showDone, filter]);

  const open = items.filter((p) => showDone || !presaleStage(p, today).done);
  const visible = open.filter((p) => matchPresale(p, filter, today, maxPrice).ok).length;
  const set = (k: keyof PresaleFilter) => (v: string) => setFilter({ ...filter, [k]: v });
  const applied = (Object.keys(NO_FILTER) as Array<keyof PresaleFilter>).filter((k) => filter[k] !== NO_FILTER[k] && !(k === 'price' && filter.price === 'fits' && maxPrice <= 0)).length;
  const st = picked && presaleStage(picked, today);
  return (
    <div>
      <div className="flex flex-wrap items-start gap-x-3">{leading}</div>
      {state === 'ok' && (
        <details className="mb-2 rounded-lg border border-line bg-panel px-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold">필터{applied > 0 ? ` · ${applied}개 적용` : ''}</summary>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
            <Select id="presale-band" label="평형" value={filter.band} onChange={set('band')} options={[['all', '전체'], ...(Object.entries(AREA_BANDS) as Array<[AreaBand, { short: string }]>).map(([k, b]) => [k, b.short] as const)]} />
            <Select id="presale-price" label="분양가" value={filter.price} onChange={set('price')} options={[['all', '전체'], ...(maxPrice > 0 ? [['fits', '살 수 있는 값'] as const] : []), ['u3', '3억 이하'], ['3to6', '3~6억'], ['6to9', '6~9억'], ['o9', '9억 초과']]} />
            <Select id="presale-units" label="세대수" value={filter.units} onChange={set('units')} options={[['0', '전체'], ['100', '100세대 이상'], ['300', '300세대 이상'], ['1000', '1000세대 이상']]} />
            <Select id="presale-movein" label="입주 시기" value={filter.moveIn} onChange={set('moveIn')} options={[['all', '전체'], ['2', '2년 안'], ['4', '2~4년'], ['later', '4년 넘게']]} />
          </div>
          <p className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 pb-2 text-[12px] text-mute">
            무순위·잔여세대는 남은 세대 수라 세대수 필터에 대부분 빠져요.
            {applied > 0 && <button type="button" onClick={() => setFilter(NO_FILTER)} className="min-h-9 text-sm text-ink underline">필터 지우기</button>}
          </p>
        </details>
      )}
      <div className="relative -mx-4 sm:mx-0">
        <div ref={box} className="h-[max(480px,calc(100dvh-180px))] w-full overflow-hidden border-y border-line sm:rounded-xl sm:border" aria-label="분양 공고 지도" role="region" />
        {state === 'loading' && <p className="absolute inset-0 grid place-items-center text-sm text-mute">지도를 불러오는 중…</p>}
        {state === 'error' && <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-mute">분양 지도를 불러오지 못했어요. 잠시 뒤 다시 열어 보세요.</p>}
        {state === 'ok' && (
          <label className="absolute left-2 top-2 z-10 flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-line bg-panel px-2.5 text-sm font-bold shadow-md">
            <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} className="h-5 w-5" />
            마감한 공고도
          </label>
        )}
        {state === 'ok' && visible === 0 && (
          <p className="pointer-events-none absolute inset-x-3 top-14 z-10 mx-auto w-fit rounded-lg bg-panel px-3 py-2 text-center text-[13px] shadow-md" role="status">
            {items.length === 0 ? '아직 모은 분양 공고가 없어요.' : open.length > 0 ? '필터에 맞는 분양 공고가 없어요.' : '진행 중인 분양 공고가 없어요.'}
          </p>
        )}
        {picked && st && (
          <div className="absolute inset-x-2 bottom-2 z-10 max-h-[70%] overflow-y-auto rounded-xl border border-line bg-panel p-3 shadow-lg sm:right-auto sm:w-96" role="dialog" aria-label={`${picked.name} 분양 공고`}>
            <p className="flex items-baseline justify-between gap-3">
              <b>{picked.name}</b>
              <button type="button" onClick={() => setPicked(null)} className="min-h-9 flex-none text-sm text-mute underline">닫기</button>
            </p>
            <p className="mt-0.5 text-[13px] text-mute">
              {picked.kind === 'remndr' ? '무순위·잔여세대 · ' : ''}
              {picked.address} · {picked.units.toLocaleString('ko-KR')}세대
            </p>
            <dl className="num mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
              <dt className="text-mute">단계</dt>
              <dd className="font-bold">{st.label}</dd>
              {(picked.receiptBegin || picked.receiptEnd) && (<><dt className="text-mute">청약 접수</dt><dd>{range(picked.receiptBegin, picked.receiptEnd)}</dd></>)}
              {picked.winnerDate && (<><dt className="text-mute">당첨 발표</dt><dd>{md(picked.winnerDate)}</dd></>)}
              {(picked.contractBegin || picked.contractEnd) && (<><dt className="text-mute">계약</dt><dd>{range(picked.contractBegin, picked.contractEnd)}</dd></>)}
              {picked.moveIn && (<><dt className="text-mute">입주 예정</dt><dd>{picked.moveIn.slice(0, 4)}년 {Number(picked.moveIn.slice(4, 6))}월</dd></>)}
            </dl>
            {picked.models.length > 0 && (
              <>
                <ul className="num mt-2 grid gap-0.5 text-sm" aria-label="주택형별 분양가">
                  {picked.models.map((m) => (
                    <li key={m.type}>
                      <button
                        type="button"
                        disabled={m.price == null}
                        onClick={() => m.price != null && onUsePrice({ aptName: picked.name, dong: '', jibun: '', areaM2: m.areaM2, floor: 0, price: m.price, date: picked.noticeDate ?? '', buildYear: 0 })}
                        className="flex min-h-10 w-full items-center justify-between gap-3 rounded-md px-1.5 text-left hover:bg-stone disabled:hover:bg-transparent"
                        aria-label={`${m.type} 전용 ${m.areaM2}㎡ ${m.price != null ? `${won(m.price)}로 살 수 있나 보기` : '분양가 없음'}`}
                      >
                        <span className="text-mute">{m.type} · {m.units}세대</span>
                        <b className={maxPrice > 0 && m.price != null ? (m.price <= maxPrice ? 'text-ok' : '') : ''}>{m.price != null ? `${won(m.price)} ›` : '—'}</b>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-[12px] text-mute">주택형별 최고 분양가예요. 누르면 그 값으로 계산기에서 살 수 있는지 봐요.</p>
              </>
            )}
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              {picked.url && /^https?:\/\//.test(picked.url) && (
                <a href={picked.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-lg bg-ink px-4 text-sm font-bold text-panel">청약홈 공고 보기 ↗</a>
              )}
              <a href={`https://map.kakao.com/link/map/${encodeURIComponent(picked.name)},${picked.lat},${picked.lng}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm text-mute underline underline-offset-2">
                카카오맵에서 주변 보기
              </a>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function pin(name: string, price: string, cls: string) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `hr-pin ${cls}`;
  const n = document.createElement('span');
  n.className = 'n';
  n.textContent = name;
  const p = document.createElement('span');
  p.className = 'p';
  p.textContent = price;
  el.append(n, p);
  return el;
}
