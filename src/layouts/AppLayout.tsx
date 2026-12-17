import { useEffect, useState } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { Menu as MenuIcon, Search } from 'lucide-react';
import { LatticeMark } from '@/components/brand/Logo';
import { Sidebar, MobileNav } from './Sidebar';
import { SearchDialog } from '@/features/search/SearchDialog';
import { ShortcutsDialog } from '@/features/help/ShortcutsDialog';
import { TemplatesDialog } from '@/features/templates/TemplatesDialog';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { useHotkey } from '@/hooks/useHotkey';
import { cn } from '@/utils/cn';

/** Wrapper so the templates dialog can refresh workspace data after creating. */
function TemplatesFromShell({
  open,
  workspaceId,
  onClose,
}: {
  open: boolean;
  workspaceId: string;
  onClose: () => void;
}) {
  const { reload } = useWorkspaceData(workspaceId);
  return <TemplatesDialog open={open} onClose={onClose} workspaceId={workspaceId} onCreated={reload} />;
}

export interface AppOutletContext {
  openSearch: () => void;
}

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const { activeWorkspaceId, activeWorkspace, workspaces, loading, setActiveWorkspace } = useWorkspaces();

  useHotkey('k', () => setSearchOpen((prev) => !prev));
  useHotkey('/', () => setShortcutsOpen((prev) => !prev));

  // Keep the workspace provider aligned with the URL so deep links work.
  useEffect(() => {
    if (!workspaceId || workspaceId === activeWorkspaceId) return;
    if (workspaces.some((workspace) => workspace.id === workspaceId)) {
      setActiveWorkspace(workspaceId);
    }
  }, [workspaceId, activeWorkspaceId, workspaces, setActiveWorkspace]);

  // Close the drawer whenever the route changes on mobile.
  useEffect(() => {
    setMobileOpen(false);
  }, [workspaceId]);

  // Gate the outlet on the workspace list: on a cold deep-link the child pages
  // mount before the provider has loaded and would query a null workspace,
  // then never retry. Rendering the shell first keeps navigation usable.
  const knownWorkspace = workspaceId
    ? workspaces.some((workspace) => workspace.id === workspaceId)
    : Boolean(activeWorkspaceId);
  const outletReady = !loading && knownWorkspace;

  return (
    <div className="flex min-h-dvh bg-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[80] focus:rounded-md focus:bg-accent focus:px-3 focus:py-1.5 focus:text-[13px] focus:text-white"
      >
        Skip to content
      </a>
      <Sidebar
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenTemplates={() => setTemplatesOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-canvas/85 px-3 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="icon-btn h-9 w-9"
            aria-label="Open navigation"
          >
            <MenuIcon size={18} />
          </button>
          <div className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink">
            {activeWorkspace?.name ?? 'LATTICE'}
          </div>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="icon-btn h-9 w-9"
            aria-label="Search workspace"
          >
            <Search size={17} />
          </button>
        </header>

        <main
          id="main-content"
          className={cn(
            'mx-auto w-full max-w-[1180px] flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-7 lg:pb-12 lg:pt-8',
          )}
        >
          {outletReady ? (
            <Outlet context={{ openSearch: () => setSearchOpen(true) }} />
          ) : (
            <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
              {loading ? (
                <>
                  <LatticeMark size={28} className="animate-pulse opacity-70" />
                  <p className="text-[12px] uppercase tracking-[0.18em] text-faint">Opening workspace</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-ink">This workspace no longer exists</p>
                  <p className="max-w-sm text-[13px] leading-relaxed text-muted">
                    It may have been deleted or imported under a different id. Pick another workspace from the
                    switcher, or create a new one.
                  </p>
                </>
              )}
            </div>
          )}
        </main>
      </div>

      <MobileNav onOpenSearch={() => setSearchOpen(true)} />
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      {workspaceId ? (
        <TemplatesFromShell
          open={templatesOpen}
          workspaceId={workspaceId}
          onClose={() => setTemplatesOpen(false)}
        />
      ) : null}
    </div>
  );
}
