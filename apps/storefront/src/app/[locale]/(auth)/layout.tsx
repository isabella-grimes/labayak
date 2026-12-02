import { Footer } from '@/components/organisms/Footer/Footer';
import { Header } from '@/components/organisms/Header/Header';
import { AgentAuthBar } from '@/components/organisms/AgentShell/AgentAuthBar';
import { IS_AGENTS_SITE } from '@/lib/site';
import { getT } from '@/i18n/server';

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (IS_AGENTS_SITE) {
    // Agents sign in on the workspace's black bar, without the site menus
    // (nothing behind them is reachable before signing in).
    const { t } = await getT();
    return (
      <div className="flex min-h-dvh flex-col">
        <AgentAuthBar />
        <div className="ag-auth flex-1">{children}</div>
        <footer className="label-sm flex flex-wrap items-center justify-between gap-2 border-t px-4 py-4 text-secondary sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} Labayak</span>
          <span>
            {t('ws.poweredBy')} <span className="font-semibold text-primary">GraceLink</span>
          </span>
        </footer>
      </div>
    );
  }
  return (
    <>
      <Header />
      {children}
      <Footer />
    </>
  );
}
