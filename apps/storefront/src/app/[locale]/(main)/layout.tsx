import { Footer } from '@/components/organisms/Footer/Footer';
import { Header } from '@/components/organisms/Header/Header';
import { Suspense } from 'react';
import { AgencyStatusBanner } from '@/components/sections/AgencyStatusBanner/AgencyStatusBanner';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <Suspense fallback={null}>
        <AgencyStatusBanner />
      </Suspense>
      {children}
      <Footer />
    </>
  );
}
