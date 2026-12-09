'use client';

import { useEffect } from 'react';

/** 운영 빌드에서만 서비스 워커를 등록한다 (오프라인에서도 계산기를 열 수 있게) */
export function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* 등록 실패해도 앱은 그대로 쓴다 */
    });
  }, []);
  return null;
}
