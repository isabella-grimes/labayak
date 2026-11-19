import { Footer } from '@/components/organisms/Footer/Footer';
import { Header } from '@/components/organisms/Header/Header';
import { Suspense } from 'react';
import { AgencyStatusBanner } from '@/components/sections/AgencyStatusBanner/AgencyStatusBanner';
import { AgentGate } from '@/components/sections/AgencyStatusBanner/AgentGate';
import { IS_AGENTS_SITE } from '@/lib/site';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      {IS_AGENTS_SITE ? (
        <Suspense fallback={null}>
          <AgentGate>{children}</AgentGate>
        </Suspense>
      ) : (
        <>
          <Suspense fallback={null}>
            <AgencyStatusBanner />
          </Suspense>
          {children}
        </>
      )}
      <Footer />
    </>
  );
}
