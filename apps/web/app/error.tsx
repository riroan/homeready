'use client';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-[640px] px-6 pt-24">
      <p className="text-sm font-bold text-brick">테라호밍</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight">문제가 생겼어요</h1>
      <p className="mt-3 text-mute">입력한 값은 이 브라우저에 그대로 저장돼 있어요.</p>
      <button type="button" onClick={reset} className="mt-6 min-h-11 rounded-lg bg-ink px-5 font-bold text-stone">
        다시 시도
      </button>
    </main>
  );
}
