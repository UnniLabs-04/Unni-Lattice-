import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { AppLayout } from '@/layouts/AppLayout';
import { DashboardPage } from '@/pages/DashboardPage';
import { DocumentsPage } from '@/pages/DocumentsPage';
import { DocumentEditorPage } from '@/pages/DocumentEditorPage';
import { DatabasesPage } from '@/pages/DatabasesPage';
import { DatabaseDetailPage } from '@/pages/DatabaseDetailPage';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { ProjectDetailPage } from '@/pages/ProjectDetailPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { CreateWorkspaceDialog } from '@/features/workspaces/CreateWorkspaceDialog';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { LatticeMark } from '@/components/brand/Logo';
import { FolderPlus } from 'lucide-react';
import { useState } from 'react';

/** Redirects `/` to the last opened workspace, creating one if none exist. */
function WorkspaceIndexPage() {
  const { workspaces, loading } = useWorkspaces();
  const [createOpen, setCreateOpen] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas">
        <div className="flex flex-col items-center gap-3">
          <LatticeMark size={40} className="animate-pulse" />
          <p className="text-[12px] uppercase tracking-[0.2em] text-faint">Loading workspace</p>
        </div>
      </div>
    );
  }

  const first = workspaces[0];
  if (first) return <Navigate to={`/w/${first.id}`} replace />;

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas p-6">
      <EmptyState
        icon={<FolderPlus size={18} />}
        title="Welcome to LATTICE"
        description="Create your first workspace to start writing documents, building databases and planning projects."
        action={
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            Create workspace
          </Button>
        }
      />
      <CreateWorkspaceDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}

const routes: RouteObject[] = [
  { path: '/', element: <WorkspaceIndexPage /> },
  {
    path: '/w/:workspaceId',
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'overview', element: <DashboardPage /> },
      { path: 'documents', element: <DocumentsPage /> },
      { path: 'documents/:documentId', element: <DocumentEditorPage /> },
      { path: 'databases', element: <DatabasesPage /> },
      { path: 'databases/:databaseId', element: <DatabaseDetailPage /> },
      { path: 'projects', element: <ProjectsPage /> },
      { path: 'projects/:projectId', element: <ProjectDetailPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];

export const router = createBrowserRouter(routes);
