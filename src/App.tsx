import { RouterProvider } from 'react-router-dom';
import { router } from '@/router';
import { ToastProvider } from '@/hooks/useToast';
import { PreferencesProvider } from '@/hooks/usePreferences';
import { WorkspacesProvider } from '@/hooks/useWorkspaces';
import { ErrorBoundary } from '@/components/ErrorBoundary';

/**
 * Provider order matters:
 *  1. Preferences — theme + last workspace, read before anything renders data.
 *  2. Workspaces — seeds the first launch sample data and needs `lastWorkspaceId`.
 *  3. Toast — independent, but must wrap the router so pages can raise notifications.
 *
 * Desktop shell / sync transports plug in above `<RouterProvider>` as future
 * providers (see `src/services/sync.ts` for the extension contract).
 */
export function App(): JSX.Element {
  return (
    <ErrorBoundary>
      <PreferencesProvider>
        <WorkspacesProvider>
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </WorkspacesProvider>
      </PreferencesProvider>
    </ErrorBoundary>
  );
}