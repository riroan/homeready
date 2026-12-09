import type { Metadata, Viewport } from 'next';
import { Noto_Sans_KR } from 'next/font/google';
import './globals.css';

const noto = Noto_Sans_KR({ subsets: ['latin'], weight: ['400', '500', '700', '800'], variable: '--font-noto', display: 'swap' });

const DESCRIPTION = 'LTV, 시가별 주담대 한도, 스트레스 DSR로 실제 대출 한도와 필요한 현금을 계산하고, 서울·경기 실거래가로 살 수 있는 동네를 찾습니다.';

export const metadata: Metadata = {
  // 공유 미리보기 이미지의 절대 주소용. 이미지 빌드 때 SITE_URL(예: https://homeready.example.com)을 넘긴다
  metadataBase: process.env.SITE_URL ? new URL(process.env.SITE_URL) : undefined,
  title: '홈레디 · 이 집, 내가 살 수 있을까',
  description: DESCRIPTION,
  openGraph: { title: '홈레디 · 이 집, 내가 살 수 있을까', description: DESCRIPTION, type: 'website', locale: 'ko_KR', siteName: '홈레디' },
  twitter: { card: 'summary_large_image' },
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
