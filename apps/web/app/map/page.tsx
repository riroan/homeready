import type { Metadata } from 'next';
import { MapView } from '@/components/MapView';
import { TopNav } from '@/components/TopNav';

export const metadata: Metadata = { title: '시세 지도 | 홈레디' };

export default function MapPage() {
  return (
    <main className="mx-auto max-w-[1240px] pt-8 pb-[calc(2rem+env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))] sm:pt-12 sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))]">
      <TopNav />
      <header className="mb-4">
        <h1 className="text-[clamp(26px,4vw,40px)] font-extrabold leading-[1.1] tracking-tight">시세 지도</h1>
        <p className="mt-2 max-w-[62ch] text-mute">멀리서는 구, 가까이 가면 동과 단지별 최근 실거래가를 보여 줘요. 서울과 경기 규제지역 국토교통부 실거래가를 매일 새벽에 모아요.</p>
      </header>
      <MapView />
    </main>
  );
}
