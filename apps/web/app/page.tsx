import Calculator from '@/components/Calculator';
import { DataBackup } from '@/components/DataBackup';

export default function Home() {
  return (
    <main className="mx-auto max-w-[1240px] px-[max(16px,env(safe-area-inset-left))] pb-24 pt-8 sm:px-8 sm:pt-12 lg:pb-12">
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
