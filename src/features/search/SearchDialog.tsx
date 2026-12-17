import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CornerDownLeft,
  Database,
  FileText,
  FolderKanban,
  ListChecks,
  Search,
  SearchX,
  Table2,
} from 'lucide-react';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { searchWorkspace } from '@/services/searchService';
import type { SearchResult, SearchResultType } from '@/types/search';
import { cn } from '@/utils/cn';

const TYPE_META: Record<SearchResultType, { label: string; icon: typeof FileText; tone: string }> = {
  document: { label: 'Document', icon: FileText, tone: 'text-accent' },
  project: { label: 'Project', icon: FolderKanban, tone: 'text-info' },
  task: { label: 'Task', icon: ListChecks, tone: 'text-success' },
  database: { label: 'Database', icon: Database, tone: 'text-warn' },
  record: { label: 'Record', icon: Table2, tone: 'text-muted' },
};

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const { activeWorkspaceId } = useWorkspaces();
  const wsId = workspaceId ?? activeWorkspaceId ?? undefined;
  const { snapshot } = useWorkspaceData(wsId);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const results = useMemo(() => searchWorkspace(snapshot, query), [snapshot, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const openResult = (result: SearchResult) => {
    onClose();
    navigate(result.href);
  };

  if (!open) return null;

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (results.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % results.length);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length === 0) return;
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const target = results[activeIndex];
      if (target) openResult(target);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[68] flex items-start justify-center px-3 pt-[8vh] sm:pt-[12vh]">
      <div className="absolute inset-0 animate-fade-in bg-black/55 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search workspace"
        onKeyDown={onKeyDown}
        className="relative flex max-h-[76vh] w-full max-w-[640px] animate-rise-in flex-col overflow-hidden rounded-xl border border-line bg-overlay shadow-float"
      >
        <div className="flex items-center gap-2.5 border-b border-line px-3.5">
          <Search size={16} className="shrink-0 text-faint" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search documents, projects, tasks and records…"
            className="h-12 w-full bg-transparent text-[14px] text-ink placeholder:text-faint focus:outline-none"
            aria-label="Search query"
            aria-controls="search-results"
            aria-activedescendant={results[activeIndex] ? `search-result-${activeIndex}` : undefined}
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" onClick={onClose} className="kbd shrink-0" aria-label="Close search">
            Esc
          </button>
        </div>

        <div ref={listRef} id="search-results" role="listbox" aria-label="Search results" className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {query.trim().length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-[13.5px] font-medium text-ink">Search everything in {snapshot?.workspace.name ?? 'this workspace'}</p>
              <p className="mx-auto mt-1 max-w-sm text-[12.5px] leading-relaxed text-muted">
                Documents, database records, projects and tasks are all indexed locally.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] text-faint">
                <span className="kbd">↑ ↓</span> navigate
                <span className="kbd">↵</span> open
                <span className="kbd">Esc</span> close
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="px-3 py-9 text-center">
              <SearchX size={20} className="mx-auto mb-2 text-faint" />
              <p className="text-[13.5px] font-medium text-ink">No results for “{query.trim()}”</p>
              <p className="mt-1 text-[12.5px] text-muted">Try a shorter phrase, or check a different workspace.</p>
            </div>
          ) : (
            results.map((result, index) => {
              const meta = TYPE_META[result.type];
              const Icon = meta.icon;
              return (
                <button
                  key={result.key}
                  id={`search-result-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => openResult(result)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left transition-colors',
                    index === activeIndex ? 'bg-raised' : 'hover:bg-raised/60',
                  )}
                >
                  <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-canvas', meta.tone)}>
                    <Icon size={14} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[13.5px] font-medium text-ink">{result.title}</span>
                    </span>
                    {result.snippet ? (
                      <span className="mt-0.5 line-clamp-2 block text-[12px] leading-relaxed text-muted">{result.snippet}</span>
                    ) : null}
                    <span className="mt-1 block truncate text-[10.5px] uppercase tracking-wider text-faint">
                      {meta.label} · {result.context}
                    </span>
                  </span>
                  {index === activeIndex ? <CornerDownLeft size={13} className="mt-1.5 shrink-0 text-faint" /> : null}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-line bg-raised/40 px-3.5 py-2 text-[11px] text-faint">
          <span className="truncate">
            {query.trim() ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'LATTICE local index'}
          </span>
          <span className="flex items-center gap-1.5">
            Open result <ArrowRight size={12} />
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
