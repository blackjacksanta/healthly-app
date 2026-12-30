import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PuenKhumKal — เพื่อนคุมแคล',
    short_name: 'PuenKhumKal',
    description: 'เพื่อนคุมแคลและวางแผนการกินกับการออกกำลังกายแบบเข้าถึงง่าย',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F6F8F6',
    theme_color: '#2D5A47',
    lang: 'th',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
