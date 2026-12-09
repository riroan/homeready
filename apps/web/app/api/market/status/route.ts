import { hasKey } from '@/lib/molit';

export const dynamic = 'force-dynamic';

/** 실거래가를 쓸 수 있는지 (키가 없을 때 다른 화면이 오류 요청을 보내지 않게) */
export function GET() {
  return Response.json({ available: hasKey() }, { headers: { 'cache-control': 'no-store' } });
}
