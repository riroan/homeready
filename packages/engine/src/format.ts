/** 만원 단위 금액을 "3억 7,700만" 형식으로 */
export function formatManwon(manwon: number): string {
  if (!Number.isFinite(manwon)) return '없음';
  const sign = manwon < 0 ? '-' : '';
  const v = Math.round(Math.abs(manwon));
  const eok = Math.floor(v / 10_000);
  const rest = v % 10_000;
  if (eok && rest) return `${sign}${eok}억 ${rest.toLocaleString('ko-KR')}만`;
  if (eok) return `${sign}${eok}억`;
  return `${sign}${rest.toLocaleString('ko-KR')}만`;
}
