import type { Metadata } from 'next';
import { Noto_Sans_Thai, Plus_Jakarta_Sans } from 'next/font/google';
import { AppShell } from '@/components/AppShell';
import './globals.css';

const notoSansThai = Noto_Sans_Thai({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-thai',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-latin',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Healthy APP — Online Trainer สำหรับอาหารและการออกกำลังกาย',
  description: 'วางแผนตารางการออกกำลังกายและตารางอาหารแบบละเอียดและยืดหยุ่น เหมือนมีเทรนเนอร์ส่วนตัวออนไลน์',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={`${notoSansThai.variable} ${plusJakarta.variable}`}>
      <body style={{ fontFamily: 'var(--font-thai), var(--font-latin), system-ui, sans-serif' }}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
