import Calculator from '@/components/Calculator';

export default function Home() {
  return (
    <main className="mx-auto max-w-[1240px] px-[max(16px,env(safe-area-inset-left))] pb-24 pt-8 sm:px-8 sm:pt-12 lg:pb-12">
      <header className="mb-6">
        <p className="text-sm font-bold text-brick">홈레디</p>
        <h1 className="mt-1 text-[clamp(30px,4.5vw,46px)] font-extrabold leading-[1.08] tracking-tight">이 집, 내가 살 수 있을까</h1>
        <p className="mt-3 max-w-[62ch] text-mute">
          LTV, 시가별 주담대 총액 한도, 스트레스 DSR 중 가장 낮은 값이 실제 한도입니다. 무엇이 한도를 막는지, 현금은 얼마나 필요한지 함께 보여드려요.
        </p>
      </header>
      <Calculator />
    </main>
  );
}
