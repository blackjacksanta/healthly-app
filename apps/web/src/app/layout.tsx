import type { Metadata, Viewport } from 'next';
import { AppShell } from '@/components/AppShell';
import './globals.css';

export const viewport: Viewport = {
  themeColor: '#5B6E52',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'PuenKhumKal — เพื่อนคุมแคล',
  description: 'เพื่อนคุมแคลและวางแผนการกินกับการออกกำลังกายแบบเข้าถึงง่าย',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'PuenKhumKal',
  },
  icons: {
    apple: [{ url: '/brand/logo-icon.jpg', sizes: '1024x1024', type: 'image/jpeg' }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body style={{ fontFamily: "'Noto Sans Thai', 'Plus Jakarta Sans', system-ui, sans-serif" }}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
