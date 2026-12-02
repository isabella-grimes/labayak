import { Footer } from '@/components/organisms/Footer/Footer';
import { Header } from '@/components/organisms/Header/Header';
import { Suspense } from 'react';
import { AgencyStatusBanner } from '@/components/sections/AgencyStatusBanner/AgencyStatusBanner';
import { AgentGate } from '@/components/sections/AgencyStatusBanner/AgentGate';
import { AgentShell } from '@/components/organisms/AgentShell/AgentShell';
import { IS_AGENTS_SITE } from '@/lib/site';
import { getT } from '@/i18n/server';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  if (IS_AGENTS_SITE) {
    // Agents: the workspace (top bar, sidebar, wallet) around every page.
    return (
      <AgentShell>
        <Suspense fallback={null}>
          <AgentGate>{children}</AgentGate>
        </Suspense>
        <AgentFooter />
      </AgentShell>
    );
  }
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

async function AgentFooter() {
  const { t } = await getT();
  return (
    <footer className="label-sm flex flex-wrap items-center justify-between gap-2 border-t px-4 py-4 text-secondary sm:px-6 lg:px-8" data-testid="agent-footer">
      <span>© {new Date().getFullYear()} Labayak</span>
      <span>
        {t('ws.poweredBy')} <span className="font-semibold text-primary">GraceLink</span>
      </span>
    </footer>
  );
}
