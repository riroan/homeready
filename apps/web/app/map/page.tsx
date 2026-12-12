import type { Metadata } from 'next';
import { MapView } from '@/components/MapView';
import { TopNav } from '@/components/TopNav';

export const metadata: Metadata = { title: '시세 지도 | 테라호밍' };

export default function MapPage() {
  return (
    <main className="mx-auto max-w-[1240px] pt-8 pb-[calc(2rem+env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))] sm:pt-12 sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))]">
      <TopNav />
      <h1 className="sr-only">시세 지도</h1>
      <MapView />
    </main>
  );
}
