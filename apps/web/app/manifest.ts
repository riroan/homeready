import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '테라호밍 · 이 집, 내가 살 수 있을까',
    short_name: '테라호밍',
    description: '주담대 한도, 필요한 현금, 내 집 마련 계획을 한 번에 계산해요.',
    start_url: '/',
    display: 'standalone',
    background_color: '#e7e4df',
    theme_color: '#e7e4df',
    lang: 'ko',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
    ],
  };
}
