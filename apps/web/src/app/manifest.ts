import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PuenKhumKal — เพื่อนคุมแคล',
    short_name: 'PuenKhumKal',
    description: 'เพื่อนคุมแคลและวางแผนการกินกับการออกกำลังกายแบบเข้าถึงง่าย',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#FAF6EF',
    theme_color: '#5B6E52',
    lang: 'th',
    icons: [
      {
        src: '/brand/logo-icon.jpg',
        sizes: '1024x1024',
        type: 'image/jpeg',
        purpose: 'any',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
