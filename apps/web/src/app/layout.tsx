import type { Metadata } from 'next';
import { AppShell } from '@/components/AppShell';
import './globals.css';

export const metadata: Metadata = {
  title: 'Healthy APP — Flexible Workout & Nutrition Planner',
  description: 'วางแผนตารางการออกกำลังกายและตารางอาหารแบบละเอียดและยืดหยุ่น',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
