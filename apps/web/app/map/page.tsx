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
        <p className="mt-2 max-w-[62ch] text-mute">서울·경기 규제지역 국토교통부 실거래가예요.</p>
      </header>
      <MapView />
    </main>
  );
}
