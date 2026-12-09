import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // 컨테이너 이미지용: .next/standalone 에 서버와 필요한 node_modules만 모은다
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../../'),
  transpilePackages: ['@homeready/engine'],
};

export default nextConfig;
