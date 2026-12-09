import type { Metadata, Viewport } from 'next';
import { Noto_Sans_KR } from 'next/font/google';
import './globals.css';

const noto = Noto_Sans_KR({ subsets: ['latin'], weight: ['400', '500', '700', '800'], variable: '--font-noto', display: 'swap' });

export const metadata: Metadata = {
  title: '홈레디 · 이 집, 내가 살 수 있을까',
  description: 'LTV, 시가별 주담대 한도, 스트레스 DSR을 한 번에 계산해 실제 대출 한도와 필요한 현금을 보여줍니다.',
  applicationName: '홈레디',
  appleWebApp: { capable: true, title: '홈레디', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e7e4df' },
    { media: '(prefers-color-scheme: dark)', color: '#171513' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={noto.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
