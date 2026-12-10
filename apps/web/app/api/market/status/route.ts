import { dbEnabled } from '@/lib/db';
import { hasKey } from '@/lib/molit';

export const dynamic = 'force-dynamic';

/**
 * 실거래가를 쓸 수 있는지 (키가 없을 때 다른 화면이 오류 요청을 보내지 않게).
 * kakaoJsKey: 카카오 지도 JavaScript 키 (브라우저에 그대로 쓰는 공개 키, 카카오 콘솔에서 도메인을 제한한다).
 * 이미지를 다시 굽지 않고 쿠버네티스 secret만 바꿔 켜고 끌 수 있게 빌드 때가 아니라 여기서 준다.
 */
export function GET() {
  const kakaoJsKey = dbEnabled() ? process.env.KAKAO_JS_KEY?.trim() || null : null;
  return Response.json({ available: hasKey(), kakaoJsKey }, { headers: { 'cache-control': 'no-store' } });
}
