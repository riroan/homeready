/**
 * 서버가 뜨면 실거래가 지도 자료를 미리 받아 둔다 (첫 사용자가 기다리지 않게).
 * 키가 없거나 실패해도 서버 기동에는 영향이 없다.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || !process.env.MOLIT_SERVICE_KEY?.trim()) return;
  // DB가 있으면 새벽 배치가 국토부 자료를 쌓고, 사용자 요청은 DB만 읽는다 (미리 받기 대신 배치)
  if (process.env.DATABASE_URL?.trim() && process.env.INGEST_DISABLED !== '1') {
    const { scheduleIngest } = await import('./lib/ingest');
    scheduleIngest();
    return;
  }
  const { warmOverview } = await import('./lib/molit');
  setTimeout(() => {
    warmOverview().catch((e) => console.warn('[market] 미리 받기 실패', e instanceof Error ? e.message : e));
  }, 5_000);
}
