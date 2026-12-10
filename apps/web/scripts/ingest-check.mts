// 가짜 국토부·카카오 응답으로 새벽 배치의 호출 수와 DB 읽기 경로를 확인한다 (실제 API는 부르지 않는다)
// 사용법: DATABASE_URL=mysql://user:pass@localhost:3306/빈DB npx tsx scripts/ingest-check.mts
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL (빈 테스트 DB)이 필요해요');
process.env.MOLIT_SERVICE_KEY = 'dummy';
process.env.KAKAO_REST_KEY = 'dummy';
let molit = 0, kakao = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = (async (url: string) => {
  const u = String(url);
  if (u.includes('dapi.kakao.com')) { kakao++; return new Response(JSON.stringify({ documents: [{ x: '127.03', y: '37.50' }] }), { status: 200 }); }
  molit++;
  const ymd = /DEAL_YMD=(\d{6})/.exec(u)![1]!;
  const y = ymd.slice(0, 4), m = String(Number(ymd.slice(4)));
  if (u.includes('Rent')) return new Response(`<response><header><resultCode>00</resultCode></header><body><items><item><deposit>40,000</deposit><monthlyRent>0</monthlyRent><dealYear>${y}</dealYear><dealMonth>${m}</dealMonth><dealDay>1</dealDay><aptNm>가단지</aptNm><mhouseNm>가빌라</mhouseNm><umdNm>역삼동</umdNm><jibun>1</jibun><excluUseAr>84.9</excluUseAr><floor>3</floor></item></items><totalCount>1</totalCount></body></response>`);
  return new Response(`<response><header><resultCode>00</resultCode></header><body><items><item><aptNm>가단지</aptNm><mhouseNm>가빌라</mhouseNm><umdNm>역삼동</umdNm><jibun>1</jibun><excluUseAr>84.9</excluUseAr><floor>5</floor><dealAmount>95,000</dealAmount><dealYear>${y}</dealYear><dealMonth>${m}</dealMonth><dealDay>7</dealDay><buildYear>2001</buildYear></item><item><aptNm>나단지</aptNm><mhouseNm>나빌라</mhouseNm><umdNm>도곡동</umdNm><jibun>2</jibun><excluUseAr>59.9</excluUseAr><floor>2</floor><dealAmount>70,000</dealAmount><dealYear>${y}</dealYear><dealMonth>${m}</dealMonth><dealDay>9</dealDay><buildYear>2010</buildYear></item></items><totalCount>2</totalCount></body></response>`);
}) as typeof fetch;
void realFetch;

const { runIngest } = await import('../lib/ingest');
const { fetchTrades } = await import('../lib/molit');
const { query, db } = await import('../lib/db');

const r1 = await runIngest({ maxCalls: 400, pauseMs: 0, months: 12 });
console.log('1차', JSON.stringify(r1), 'molit', molit, 'kakao', kakao);
molit = 0;
const r2 = await runIngest({ maxCalls: 5000, pauseMs: 0, months: 12 });
console.log('2차(예산 남은 달 채움)', JSON.stringify(r2), 'molit', molit);
molit = 0;
const r3 = await runIngest({ maxCalls: 5000, pauseMs: 0, months: 12 });
console.log('3차(같은 날 다시: 다 건너뛰어야 함)', JSON.stringify(r3), 'molit', molit);
molit = 0;
const t = await fetchTrades('11680', 3);
console.log('사용자 요청 강남구 3개월 매매', t.length, '건, 국토부 호출', molit);
console.log(await query('SELECT kind, lawd, dong, deals, median_price, median_per_pyeong FROM area_stats WHERE lawd = ? ORDER BY kind, dong', ['11680']));
console.log(await query('SELECT COUNT(*) n, SUM(lat IS NOT NULL) geo FROM complexes'));
console.log(await query('SELECT id, api_calls, geocode_calls, failed, note FROM ingest_runs ORDER BY id'));
await db().end();
