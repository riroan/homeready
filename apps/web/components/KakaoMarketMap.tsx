'use client';

import { useEffect, useRef, useState } from 'react';
import { formatManwon as won, type Trade } from '@homeready/engine';

/**
 * 카카오 지도 위 실거래 가격.
 * 멀리서는 구, 조금 가까이는 동, 더 가까이는 단지별 최근 거래가를 띄운다.
 * 가격은 우리 서버 DB(/api/market/map)에서만 읽는다. 같은 화면 요청은 브라우저에 담아 두고,
 * 지도를 움직이는 동안에는 부르지 않고 멈춘 뒤(idle) 한 번만 부른다.
 */

/* 카카오 SDK 중 쓰는 부분만 */
interface KLatLng { getLat(): number; getLng(): number }
interface KMap {
  getLevel(): number;
  getBounds(): { getSouthWest(): KLatLng; getNorthEast(): KLatLng };
  setLevel(l: number, o?: { anchor?: KLatLng }): void;
  setCenter(c: KLatLng): void;
  getCenter(): KLatLng;
  relayout(): void;
  addControl(c: object, pos: number): void;
}
interface KOverlay { setMap(m: KMap | null): void }
interface Kakao {
  maps: {
    load(cb: () => void): void;
    LatLng: new (lat: number, lng: number) => KLatLng;
    Map: new (el: HTMLElement, o: { center: KLatLng; level: number }) => KMap;
    CustomOverlay: new (o: { position: KLatLng; content: HTMLElement; yAnchor?: number; clickable?: boolean; zIndex?: number }) => KOverlay;
    event: { addListener(t: KMap, e: string, cb: () => void): void };
    ZoomControl: new () => object;
    ControlPosition: { RIGHT: number };
  };
}
declare global {
  interface Window { kakao?: Kakao }
}

let sdk: Promise<Kakao> | null = null;
function loadSdk(key: string): Promise<Kakao> {
  sdk ??= new Promise<Kakao>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false`;
    s.async = true;
    s.onload = () => (window.kakao ? window.kakao.maps.load(() => resolve(window.kakao!)) : reject(new Error('kakao')));
    s.onerror = () => {
      sdk = null;
      reject(new Error('kakao sdk'));
    };
    document.head.appendChild(s);
  });
  return sdk;
}

type Level = 'gu' | 'dong' | 'complex';
interface Item {
  id: string;
  name: string;
  lat: number;
  lng: number;
  deals: number;
  medianPrice?: number | null;
  perPyeong?: number | null;
  lastPrice?: number | null;
  lastArea?: number | null;
  lastDate?: string | null;
  dong?: string;
  lawd?: string;
  jibun?: string;
  /** 단지 검색 결과에만: 구 이름 */
  gu?: string;
}
/** 카카오 지도 레벨(1 가까움 ~ 14 멂)에 따라 보여 줄 단위 */
export const levelFor = (zoom: number): Level => (zoom >= 8 ? 'gu' : zoom >= 6 ? 'dong' : 'complex');
/** 지도 라벨: '강남구' → '강남', '성남시 분당구' → '분당', '중구'는 그대로 */
export const shortName = (n: string) => {
  const last = n.split(' ').pop()!;
  return last.length > 2 ? last.replace(/[구시]$/, '') : n.includes(' ') || /시$/.test(last) ? last.replace(/[구시]$/, '') : last;
};
/** 처음 보여 주는 곳: 서울 전체 (구 단계) */
const HOME = { lat: 37.54, lng: 127.0, level: 9 };
/** 계산기에 다녀와도 보던 곳으로 돌아오게 (탭을 닫으면 잊는다) */
const VIEW_KEY = 'homeready.map.view';
function savedView(): typeof HOME {
  try {
    const v = JSON.parse(sessionStorage.getItem(VIEW_KEY) ?? 'null') as typeof HOME | null;
    return v && [v.lat, v.lng, v.level].every(Number.isFinite) ? v : HOME;
  } catch {
    return HOME;
  }
}
/** 핀에 들어갈 짧은 금액: 9.5억, 12억, 2,700만 */
const short = (v: number) => (v >= 10_000 ? `${+(v / 10_000).toFixed(1)}억` : `${(Math.round(v / 100) * 100).toLocaleString('ko-KR')}만`);

const memo = new Map<string, Promise<{ items: Item[]; truncated?: boolean; updatedAt?: string | null }>>();
function getItems(url: string) {
  let p = memo.get(url);
  if (!p) {
    p = fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
    p.catch(() => memo.delete(url));
    memo.set(url, p);
    if (memo.size > 200) memo.delete(memo.keys().next().value!);
  }
  return p;
}

export function KakaoMarketMap({ jsKey, type, maxPrice, onUsePrice, tall = false, search = false, onSdkError }: { jsKey: string; type: 'apt' | 'villa'; maxPrice: number; onUsePrice: (t: Trade) => void; /** 지도 탭: 화면 높이에 맞춘다 */ tall?: boolean; /** 단지 이름 검색 칸 (계산기 실거래가 탭에는 따로 있다) */ search?: boolean; /** 카카오 SDK를 못 불러왔을 때 (도메인 미등록·차단 등) */ onSdkError?: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<KMap | null>(null);
  const overlays = useRef<KOverlay[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [level, setLevel] = useState<Level>('gu');
  const [picked, setPicked] = useState<Item | null>(null);
  const [note, setNote] = useState('');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  /** '구로 가기' 목록 (구 단계 응답 그대로) */
  const [gus, setGus] = useState<Item[]>([]);
  /** 살 수 있는 곳만 (계산기 조건이 있을 때) */
  const [onlyFits, setOnlyFits] = useState(false);
  // 탭을 오가도 기억한다
  useEffect(() => setOnlyFits(sessionStorage.getItem('homeready.map.onlyFits') === '1'), []);
  const latest = useRef({ type, maxPrice, onlyFits });
  latest.current = { type, maxPrice, onlyFits: onlyFits && maxPrice > 0 };
  const refresh = useRef<() => void>(() => {});
  const onSdkErrorRef = useRef(onSdkError);
  onSdkErrorRef.current = onSdkError;
  const card = useRef<HTMLDivElement>(null);
  // 고른 단지의 최근 거래 (카드에 최근 순으로)
  const [deals, setDeals] = useState<Array<{ date: string; price: number; areaM2: number; floor: number }>>([]);
  useEffect(() => {
    setDeals([]);
    if (!picked?.lawd || !picked.jibun || !picked.dong) return;
    const ctl = new AbortController();
    fetch(`/api/market/complex-trades?${new URLSearchParams({ lawd: picked.lawd, dong: picked.dong, jibun: picked.jibun, name: picked.name })}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { trades: typeof deals }) => setDeals(d.trades), () => {});
    return () => ctl.abort();
  }, [picked]);
  // 단지 이름 검색 (아파트만: 빌라는 단지 좌표가 없다)
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Item[] | null>(null);
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) return setFound(null);
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/market/complexes?q=${encodeURIComponent(t)}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: { items: Item[] }) => setFound(d.items), () => {});
    }, 250);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [q]);
  const goTo = (it: Item) => {
    const k = window.kakao;
    if (!k || !mapRef.current) return;
    mapRef.current.setCenter(new k.maps.LatLng(it.lat, it.lng));
    mapRef.current.setLevel(4);
    setPicked(it);
    setQ('');
  };
  // 키가 작은 휴대폰에서는 지도 아래쪽이 화면 밖일 수 있어, 카드를 열면 화면 안으로 당긴다
  useEffect(() => {
    if (picked) card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [picked]);

  useEffect(() => {
    let alive = true;
    loadSdk(jsKey).then(
      (k) => {
        if (!alive || !box.current) return;
        const start = savedView();
        const map = new k.maps.Map(box.current, { center: new k.maps.LatLng(start.lat, start.lng), level: start.level });
        // 휠·핀치 말고도 버튼으로 확대·축소할 수 있게
        map.addControl(new k.maps.ZoomControl(), k.maps.ControlPosition.RIGHT);
        mapRef.current = map;
        let seq = 0;
        refresh.current = () => {
          const zoom = map.getLevel();
          const c = map.getCenter();
          try {
            sessionStorage.setItem(VIEW_KEY, JSON.stringify({ lat: c.getLat(), lng: c.getLng(), level: zoom }));
          } catch {}
          const lv = levelFor(zoom);
          const b = map.getBounds();
          const sw = b.getSouthWest();
          const ne = b.getNorthEast();
          const bbox = [sw.getLat(), sw.getLng(), ne.getLat(), ne.getLng()].map((x) => x.toFixed(2)).join(',');
          const url = `/api/market/map?level=${lv}&type=${latest.current.type}${lv === 'gu' ? '' : `&bbox=${bbox}`}`;
          const my = ++seq;
          getItems(url).then(
            (d) => {
              if (my !== seq || !alive) return;
              setLevel(lv);
              // 단지 단계를 벗어나면 열어 둔 단지 카드는 닫는다 (지도를 가리지 않게)
              if (lv !== 'complex') setPicked(null);
              setNote(d.truncated ? '단지가 많아 거래가 많은 곳부터 일부만 보여요. 더 확대해 보세요.' : '');
              if (lv === 'gu') {
                setUpdatedAt(d.updatedAt ?? null);
                setGus([...d.items].sort((a, b) => a.name.localeCompare(b.name, 'ko')));
              }
              if (d.items.length === 0) {
                // 구 단계는 화면과 상관없이 전체라, 그것도 비면 이 종류 자료가 아직 하나도 없다 (구 단계 응답은 캐시에서)
                const t = latest.current.type;
                const gu = lv === 'gu' ? Promise.resolve(d) : getItems(`/api/market/map?level=gu&type=${t}`);
                gu.then(
                  (g) =>
                    my === seq && alive && setNote(
                      g.items.length === 0 ? `아직 모은 ${t === 'villa' ? '빌라' : '아파트'} 실거래가 없어요.`
                      : t === 'villa' && lv === 'complex' ? '빌라는 단지별 위치가 없어 동까지만 보여요. 조금 축소해 보세요.'
                      : '이 화면에는 자료가 없어요. 서울·경기 규제지역만 모아 두었어요.',
                    ),
                  () => {},
                );
              }
              const priceOf = (it: Item) => (lv === 'complex' ? it.lastPrice : it.medianPrice);
              const fitsMax = (it: Item) => latest.current.maxPrice > 0 && priceOf(it) != null && priceOf(it)! <= latest.current.maxPrice;
              const shown = latest.current.onlyFits ? d.items.filter(fitsMax) : d.items;
              if (d.items.length > 0 && shown.length === 0)
                setNote(lv === 'complex' ? '이 화면에는 최대 매매가 안의 단지가 없어요. 지도를 옮기거나 축소해 보세요.' : '최대 매매가 안인 곳이 이 화면에 없어요.');
              for (const o of overlays.current) o.setMap(null);
              overlays.current = shown.map((it) => {
                const el = document.createElement('button');
                el.type = 'button';
                const price = priceOf(it);
                const fits = fitsMax(it);
                el.className = `hr-pin ${lv} ${fits ? 'fits' : ''}`;
                el.innerHTML = '';
                const nm = document.createElement('span');
                nm.className = 'n';
                // 구 단계는 핀이 몰려 있어 짧은 이름 ('강남구' → '강남'), 화면 읽기에는 전체 이름
                nm.textContent = lv === 'gu' ? shortName(it.name) : it.name;
                const pr = document.createElement('span');
                pr.className = 'p';
                pr.textContent = lv === 'complex' ? (price != null ? short(price) : '—') : it.perPyeong ? short(it.perPyeong) : '—'; // 구·동은 평당가 (지도 아래에 적어 두고 핀은 좁게)
                el.append(nm, pr);
                el.setAttribute('aria-label', `${it.name} ${lv === 'complex' ? `최근 거래 ${price != null ? won(price) : '없음'}` : `중위 평당가 ${it.perPyeong ? won(it.perPyeong) : '없음'}`}`);
                el.onclick = () => {
                  if (lv === 'complex') setPicked(it);
                  else map.setLevel(lv === 'gu' ? 7 : 5, { anchor: new k.maps.LatLng(it.lat, it.lng) });
                };
                const o = new k.maps.CustomOverlay({ position: new k.maps.LatLng(it.lat, it.lng), content: el, yAnchor: 1, clickable: true });
                o.setMap(map);
                return o;
              });
              setState('ok');
            },
            () => {
              if (my === seq && alive) setState('error');
            },
          );
        };
        // 움직이는 동안은 부르지 않고, 멈추면 한 번
        k.maps.event.addListener(map, 'idle', () => refresh.current());
        refresh.current();
      },
      () => {
        if (!alive) return;
        setState('error');
        onSdkErrorRef.current?.();
      },
    );
    return () => {
      alive = false;
      for (const o of overlays.current) o.setMap(null);
      overlays.current = [];
    };
  }, [jsKey]);

  // 집 종류·최대 매매가가 바뀌면 다시 그린다 (자료는 캐시에서)
  useEffect(() => {
    refresh.current();
  }, [type, maxPrice, onlyFits]);

  return (
    <div>
      <div className="flex items-start gap-x-3">
      {search && type === 'apt' && state === 'ok' && (
        <form role="search" className="mb-2 min-w-0 flex-1" onSubmit={(e) => { e.preventDefault(); if (found?.[0]) goTo(found[0]); }}>
          <input
            type="search"
            aria-label="단지 이름으로 찾기"
            placeholder="단지 이름 (예: 래미안)"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-line bg-panel px-3 text-[15px]"
          />
          {q.trim().length >= 2 && found && (
            found.length > 0 ? (
              <ul className="mt-1 grid gap-0.5 rounded-lg border border-line bg-panel p-1" aria-label="찾은 단지">
                {found.map((it) => (
                  <li key={it.id}>
                    <button type="button" onClick={() => goTo(it)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-2 text-left hover:bg-stone">
                      <span>
                        <b>{it.name}</b> <span className="text-[13px] text-mute">{it.gu} {it.dong}</span>
                      </span>
                      {it.lastPrice != null && <span className="num flex-none text-sm font-bold">{won(it.lastPrice)}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[13px] text-mute">찾는 단지가 없어요. 최근 12개월 거래가 있는 서울·경기 규제지역 아파트만 찾아요.</p>
            )
          )}
        </form>
      )}
      {maxPrice > 0 && state === 'ok' && (
        <label className="mb-2 flex min-h-11 flex-none cursor-pointer items-center gap-2 text-sm" title={`${won(maxPrice)} 이하`}>
          <input type="checkbox" checked={onlyFits} onChange={(e) => { setOnlyFits(e.target.checked); sessionStorage.setItem('homeready.map.onlyFits', e.target.checked ? '1' : '0'); }} className="h-5 w-5 accent-[var(--color-ok)]" />
          살 수 있는 곳만
        </label>
      )}
      </div>
      <div className="relative">
        <div ref={box} className={`w-full overflow-hidden rounded-xl border border-line ${tall ? 'h-[max(420px,calc(100dvh-300px))]' : 'h-[420px] sm:h-[520px]'}`} aria-label="실거래 가격 지도" role="region" />
        {state === 'loading' && <p className="absolute inset-0 grid place-items-center text-sm text-mute">지도를 불러오는 중…</p>}
        {state === 'error' && (
          <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-mute">지도를 불러오지 못했어요. 잠시 뒤 다시 열어 보세요.</p>
        )}
        {state === 'ok' && level !== 'gu' && (
          <button
            type="button"
            onClick={() => {
              const k = window.kakao;
              if (!k || !mapRef.current) return;
              mapRef.current.setLevel(HOME.level);
              mapRef.current.setCenter(new k.maps.LatLng(HOME.lat, HOME.lng));
            }}
            className="absolute left-2 top-2 z-10 min-h-10 rounded-lg border border-line bg-panel px-3 text-sm font-bold shadow-md"
          >
            ← 구 전체 보기
          </button>
        )}
        {state === 'ok' && !picked && (
          <button
            type="button"
            onClick={() =>
              navigator.geolocation?.getCurrentPosition(
                (pos) => {
                  const k = window.kakao;
                  if (!k || !mapRef.current) return;
                  mapRef.current.setCenter(new k.maps.LatLng(pos.coords.latitude, pos.coords.longitude));
                  mapRef.current.setLevel(5);
                },
                () => setNote('위치를 가져오지 못했어요. 브라우저에서 위치 권한을 허용해 주세요.'),
                { timeout: 8000 },
              )
            }
            className="absolute bottom-2 left-2 z-10 min-h-10 rounded-lg border border-line bg-panel px-3 text-sm font-bold shadow-md"
          >
            내 위치
          </button>
        )}
        {state === 'ok' && gus.length > 0 && (
          <select
            aria-label="구로 가기"
            value=""
            onChange={(e) => {
              const g = gus.find((x) => x.id === e.target.value);
              const k = window.kakao;
              if (!g || !k || !mapRef.current) return;
              mapRef.current.setLevel(7);
              mapRef.current.setCenter(new k.maps.LatLng(g.lat, g.lng));
            }}
            className="absolute right-2 top-2 z-10 min-h-10 max-w-[45%] rounded-lg border border-line bg-panel px-2 text-sm font-bold shadow-md"
          >
            <option value="">구로 가기</option>
            {gus.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        )}
        {state === 'ok' && note && (
          <p className={`pointer-events-none absolute inset-x-3 ${level === 'gu' ? 'top-3' : 'top-14'} z-10 mx-auto w-fit rounded-lg bg-panel px-3 py-2 text-center text-[13px] shadow-md`} role="status">
            {note}
          </p>
        )}
        {picked && (
          <div ref={card} className="absolute inset-x-2 bottom-2 z-10 rounded-xl sm:right-auto sm:w-96 border border-line bg-panel p-3 shadow-lg" role="dialog" aria-label={`${picked.name} 최근 거래`}>
            <p className="flex items-baseline justify-between gap-3">
              <b>{picked.name}</b>
              <button type="button" onClick={() => setPicked(null)} className="min-h-9 text-sm text-mute underline">닫기</button>
            </p>
            <p className="mt-1 text-sm text-mute">
              {picked.dong} · 최근 12개월 {picked.deals}건{picked.perPyeong ? ` · 평당 ${won(picked.perPyeong)}` : ''}
            </p>
            {picked.lastPrice != null && (
              <>
                <p className="num mt-2 text-lg font-bold">
                  {won(picked.lastPrice)} <span className="text-sm font-normal text-mute">전용 {picked.lastArea}㎡ · {picked.lastDate}</span>
                </p>
                {maxPrice > 0 && (
                  <p className={`num text-sm font-bold ${picked.lastPrice <= maxPrice ? 'text-ok' : 'text-brick'}`}>
                    {picked.lastPrice <= maxPrice ? `내 최대 매매가 안이에요 (${won(maxPrice - picked.lastPrice)} 여유)` : `내 최대 매매가보다 ${won(picked.lastPrice - maxPrice)} 비싸요`}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => onUsePrice({ aptName: picked.name, dong: picked.dong ?? '', jibun: '', areaM2: picked.lastArea ?? 0, floor: 0, price: picked.lastPrice!, date: picked.lastDate ?? '', buildYear: 0 })}
                  className="mt-2 min-h-11 rounded-lg border border-ink px-3 text-sm font-bold"
                >
                  이 값으로 살 수 있나 보기
                </button>
              </>
            )}
            <a
              href={`https://map.kakao.com/link/map/${encodeURIComponent(picked.name)},${picked.lat},${picked.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-3 inline-flex min-h-11 items-center text-sm text-mute underline underline-offset-2"
            >
              카카오맵에서 주변 보기
            </a>
            {deals.length > 1 && (
              <details className="mt-1 text-sm">
                <summary className="flex min-h-9 cursor-pointer items-center text-mute">최근 거래 {deals.length}건</summary>
                <ul className="num max-h-36 overflow-y-auto" aria-label="최근 거래">
                  {deals.map((d, i) => (
                    <li key={i} className="flex justify-between gap-3 py-0.5">
                      <span className="text-mute">{d.date.slice(2)} · {d.areaM2}㎡ · {d.floor}층</span>
                      <b className={maxPrice > 0 && d.price <= maxPrice ? 'text-ok' : ''}>{won(d.price)}</b>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </div>
      <p className="mt-2 text-[13px] text-mute">
        {level === 'gu' ? '구별 최근 3개월 평당 중위가예요. 누르면 동으로 들어가요.' : level === 'dong' ? '동별 최근 3개월 평당 중위가예요. 누르면 단지가 보여요.' : '단지별 최근 거래가예요.'}
        {maxPrice > 0 && ` 초록색은 ${level === 'complex' ? '' : '중위 거래가가 '}내 최대 매매가(${won(maxPrice)}) 안이에요.`}{' '}
        {updatedAt ? `${new Date(updatedAt).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' })} 기준.` : '자료는 매일 새벽에 새로 모아요.'}
      </p>
    </div>
  );
}
