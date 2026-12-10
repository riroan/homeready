import Calculator from '@/components/Calculator';
import { DataBackup } from '@/components/DataBackup';
import { TopNav } from '@/components/TopNav';

export default function Home() {
  return (
    <main className="mx-auto max-w-[1240px] pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))] sm:pt-12 sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))] lg:pb-12">
      <TopNav />
      <header className="mb-6">
        <p className="text-sm font-bold text-brick">홈레디</p>
        <h1 className="mt-1 text-[clamp(30px,4.5vw,46px)] font-extrabold leading-[1.08] tracking-tight">이 집, 내가 살 수 있을까</h1>
        <p className="mt-3 max-w-[62ch] text-mute">
          대출 한도와 필요한 현금을 한 번에.
        </p>
      </header>
      <Calculator />
      <DataBackup />
    </main>
  );
}
