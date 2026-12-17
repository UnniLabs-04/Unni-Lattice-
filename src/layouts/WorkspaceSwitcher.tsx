import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronsUpDown, Plus, Settings2 } from 'lucide-react';
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '@/components/ui/Menu';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { CreateWorkspaceDialog } from '@/features/workspaces/CreateWorkspaceDialog';
import { cn } from '@/utils/cn';

export function WorkspaceSwitcher({ collapsed = false }: { collapsed?: boolean }) {
  const { workspaces, activeWorkspace, setActiveWorkspace } = useWorkspaces();
  const [createOpen, setCreateOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <>
      <Menu
        label="Switch workspace"
        className="w-[248px]"
        trigger={
          <button
            type="button"
            title={activeWorkspace ? `${activeWorkspace.name} — switch workspace` : 'Select workspace'}
            className={cn(
              'group flex w-full items-center gap-2.5 rounded-lg border border-line bg-raised/60 px-2 py-1.5 text-left transition-colors hover:border-line-strong hover:bg-raised',
              collapsed && 'justify-center bg-transparent px-0 hover:bg-transparent',
            )}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-accent/25 bg-accent/12 text-[13px] text-accent">
              {activeWorkspace?.icon ?? '◈'}
            </span>
            {!collapsed ? (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium leading-tight text-ink">
                    {activeWorkspace?.name ?? 'No workspace'}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] leading-tight text-faint">
                    {workspaces.length} workspace{workspaces.length === 1 ? '' : 's'}
                  </span>
                </span>
                <ChevronsUpDown size={14} className="shrink-0 text-faint group-hover:text-muted" />
              </>
            ) : null}
          </button>
        }
      >
        {(close) => (
          <>
            <MenuLabel>Workspaces</MenuLabel>
            {workspaces.map((workspace) => (
              <MenuItem
                key={workspace.id}
                icon={
                  <span className="flex h-5 w-5 items-center justify-center rounded border border-line text-[11px]">
                    {workspace.icon}
                  </span>
                }
                onSelect={() => {
                  setActiveWorkspace(workspace.id);
                  navigate(`/w/${workspace.id}`);
                  close();
                }}
              >
                <span className="flex items-center gap-2">
                  <span className="truncate">{workspace.name}</span>
                  {activeWorkspace?.id === workspace.id ? (
                    <Check size={13} className="shrink-0 text-accent" aria-label="active" />
                  ) : null}
                </span>
              </MenuItem>
            ))}
            <MenuSeparator />
            <MenuItem
              icon={<Plus size={14} />}
              onSelect={() => {
                close();
                setCreateOpen(true);
              }}
            >
              New workspace
            </MenuItem>
            <MenuItem
              icon={<Settings2 size={14} />}
              onSelect={() => {
                close();
                navigate(`/w/${activeWorkspace?.id ?? workspaces[0]?.id ?? ''}/settings`);
              }}
              disabled={workspaces.length === 0}
            >
              Workspace settings
            </MenuItem>
          </>
        )}
      </Menu>
      <CreateWorkspaceDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </>
  );
}
