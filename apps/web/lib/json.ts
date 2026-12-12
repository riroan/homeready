import { gzipSync } from 'node:zlib';

/**
 * Response.json + gzip. Next는 페이지는 압축하지만 라우트 핸들러 응답은 압축하지 않아
 * 구 상세(200KB대)·지도 단지(100KB대)가 그대로 나갔다. 1KB 넘는 응답만 받는 쪽이 gzip을 받으면 압축한다.
 */
export function json(req: Request, body: unknown, init: ResponseInit = {}): Response {
  const text = JSON.stringify(body);
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  headers.append('vary', 'accept-encoding');
  if (text.length < 1024 || !/\bgzip\b/.test(req.headers.get('accept-encoding') ?? '')) return new Response(text, { ...init, headers });
  headers.set('content-encoding', 'gzip');
  return new Response(gzipSync(text), { ...init, headers });
}
