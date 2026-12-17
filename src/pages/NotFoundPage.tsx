import { useNavigate, useParams } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';

export function NotFoundPage() {
  const navigate = useNavigate();
  const { workspaceId } = useParams<{ workspaceId: string }>();

  return (
    <div className="py-14">
      <EmptyState
        icon={<Compass size={18} />}
        title="Page not found"
        description="The page you were looking for doesn't exist in this workspace."
        action={
          <>
            <Button
              variant="primary"
              onClick={() => navigate(workspaceId ? `/w/${workspaceId}` : '/', { replace: true })}
            >
              {workspaceId ? 'Back to overview' : 'Back to LATTICE'}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                if (window.history.length > 1) navigate(-1);
                else navigate('/', { replace: true });
              }}
            >
              Go back
            </Button>
          </>
        }
      />
    </div>
  );
}
