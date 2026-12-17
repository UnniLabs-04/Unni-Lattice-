import { NavLink, useParams } from 'react-router-dom';
import {
  Database,
  FileText,
  Keyboard,
  LayoutDashboard,
  LayoutTemplate,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  SquareKanban,
  X,
} from 'lucide-react';
import { BrandLockup, LatticeMark } from '@/components/brand/Logo';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { usePreferences } from '@/hooks/usePreferences';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import { APP_AUTHOR, APP_VERSION } from '@/config';
import { cn } from '@/utils/cn';

export const NAV_ITEMS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'documents', label: 'Documents', icon: FileText },
  { key: 'databases', label: 'Databases', icon: Database },
  { key: 'projects', label: 'Projects', icon: SquareKanban },
  { key: 'settings', label: 'Settings', icon: Settings },
] as const;

interface SidebarProps {
  mobileOpen: boolean;
  onMobileClose: () => void;
  onOpenSearch: () => void;
  onOpenShortcuts: () => void;
  onOpenTemplates: () => void;
}

export function Sidebar({
  mobileOpen,
  onMobileClose,
  onOpenSearch,
  onOpenShortcuts,
  onOpenTemplates,
}: SidebarProps) {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const { activeWorkspace } = useWorkspaces();
  const { preferences, update } = usePreferences();
  const collapsed = preferences.sidebarCollapsed;

  return (
    <>
      {/* Mobile scrim */}
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] transition-opacity duration-200 lg:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onMobileClose}
        aria-hidden
      />
      <aside
        aria-label="Primary navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-line bg-surface',
          'transition-transform duration-200 ease-out lg:static lg:z-auto lg:translate-x-0 lg:transition-[width]',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          collapsed ? 'lg:w-[68px]' : 'lg:w-[260px]',
        )}
      >
        <div className={cn('flex h-14 shrink-0 items-center gap-2 border-b border-line px-3', collapsed && 'lg:justify-center lg:px-0')}>
          <div className="flex min-w-0 flex-1 items-center">
            <BrandLockup compact={collapsed} className="hidden lg:flex" />
            <BrandLockup className="flex lg:hidden" />
          </div>
          <button
            type="button"
            onClick={onMobileClose}
            className="icon-btn lg:hidden"
            aria-label="Close navigation"
          >
            <X size={16} />
          </button>
        </div>

        <div className={cn('px-2.5 pt-3', collapsed && 'lg:px-2')}>
          <WorkspaceSwitcher collapsed={collapsed} />
        </div>

        <div className={cn('px-2.5 pt-3', collapsed && 'lg:px-2')}>
          <button
            type="button"
            onClick={() => {
              onOpenSearch();
              onMobileClose();
            }}
            className={cn(
              'flex w-full items-center gap-2 rounded-lg border border-line bg-canvas px-2.5 py-[7px] text-[13px] text-faint transition-colors hover:border-line-strong hover:text-muted',
              collapsed && 'lg:justify-center lg:px-0',
            )}
          >
            <Search size={15} className="shrink-0" />
            {!collapsed ? (
              <>
                <span className="flex-1 text-left">Search…</span>
                <span className="hidden items-center gap-0.5 font-mono text-[10px] text-faint xl:flex">
                  <span className="kbd px-1">Ctrl</span>
                  <span className="kbd px-1">K</span>
                </span>
              </>
            ) : null}
          </button>
        </div>

        <nav className={cn('mt-4 flex-1 space-y-0.5 overflow-y-auto px-2.5 pb-4', collapsed && 'lg:px-2')} aria-label="Workspace sections">
          {!collapsed ? (
            <p className="px-2 pb-1.5 text-2xs font-semibold uppercase tracking-wider text-faint">Workspace</p>
          ) : null}
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.key}
                to={`/w/${workspaceId ?? activeWorkspace?.id ?? ''}/${item.key}`}
                onClick={onMobileClose}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn('nav-item', isActive && 'nav-item-active', collapsed && 'lg:justify-center lg:px-0')
                }
              >
                <Icon size={16} className="shrink-0" strokeWidth={1.9} />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => {
              onOpenTemplates();
              onMobileClose();
            }}
            title={collapsed ? 'Templates' : undefined}
            className={cn('nav-item w-full', collapsed && 'lg:justify-center lg:px-0')}
          >
            <LayoutTemplate size={16} className="shrink-0" strokeWidth={1.9} />
            {!collapsed ? <span className="flex-1 truncate text-left">Templates</span> : null}
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenShortcuts();
              onMobileClose();
            }}
            title={collapsed ? 'Keyboard shortcuts' : undefined}
            className={cn(
              'nav-item mt-2 w-full text-faint',
              collapsed && 'lg:justify-center lg:px-0',
            )}
          >
            <Keyboard size={16} className="shrink-0" strokeWidth={1.9} />
            {!collapsed ? (
              <>
                <span className="flex-1 truncate text-left">Shortcuts</span>
                <span className="font-mono text-[10px] text-faint">Ctrl /</span>
              </>
            ) : null}
          </button>
        </nav>

        <div className={cn('shrink-0 border-t border-line px-2.5 py-2', collapsed && 'lg:px-2')}>
          <div className={cn('flex items-center gap-2', collapsed && 'lg:flex-col')}>
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-1" title={activeWorkspace?.name}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-raised text-[11px] font-semibold uppercase text-muted">
                {(activeWorkspace?.name ?? 'L').slice(0, 2)}
              </span>
              {!collapsed ? (
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-medium text-ink">{activeWorkspace?.name ?? 'LATTICE'}</p>
                  <p className="truncate text-[11px] text-faint">Local · offline ready</p>
                </div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => void update({ sidebarCollapsed: !collapsed })}
              className="icon-btn hidden lg:inline-flex"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
          </div>
          {!collapsed ? (
            <p className="mt-1.5 truncate px-1 text-[10px] leading-tight text-faint/70">
              {APP_AUTHOR} · {APP_VERSION}
            </p>
          ) : null}
        </div>
      </aside>
    </>
  );
}

/** Bottom tab bar shown on small screens. */
export function MobileNav({ onOpenSearch }: { onOpenSearch: () => void }) {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const { activeWorkspace } = useWorkspaces();
  const base = `/w/${workspaceId ?? activeWorkspace?.id ?? ''}`;
  const items = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'documents', label: 'Docs', icon: FileText },
    { key: 'databases', label: 'Tables', icon: Database },
    { key: 'projects', label: 'Projects', icon: SquareKanban },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto flex max-w-lg items-stretch justify-between px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.key}
              to={`${base}/${item.key}`}
              className={({ isActive }) =>
                cn(
                  'flex flex-1 flex-col items-center gap-1 py-2 text-[10.5px] font-medium transition-colors',
                  isActive ? 'text-accent' : 'text-faint hover:text-muted',
                )
              }
            >
              <Icon size={19} strokeWidth={1.9} />
              {item.label}
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex flex-1 flex-col items-center gap-1 py-2 text-[10.5px] font-medium text-faint transition-colors hover:text-muted"
        >
          <Search size={19} strokeWidth={1.9} />
          Search
        </button>
        <NavLink
          to={`${base}/settings`}
          className={({ isActive }) =>
            cn(
              'flex flex-1 flex-col items-center gap-1 py-2 text-[10.5px] font-medium transition-colors',
              isActive ? 'text-accent' : 'text-faint hover:text-muted',
            )
          }
        >
          <Settings size={19} strokeWidth={1.9} />
          Settings
        </NavLink>
      </div>
    </nav>
  );
}

export function SidebarFooterBrand() {
  return <LatticeMark size={20} className="opacity-70" />;
}
