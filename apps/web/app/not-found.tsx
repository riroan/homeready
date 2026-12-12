import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-[640px] px-6 pt-24">
      <p className="text-sm font-bold text-brick">테라호밍</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight">찾는 페이지가 없어요</h1>
      <p className="mt-3 text-mute">주소가 바뀌었거나 잘못 입력됐어요.</p>
      <Link href="/" className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-ink px-5 font-bold text-stone">
        계산기로 가기
      </Link>
    </main>
  );
}
