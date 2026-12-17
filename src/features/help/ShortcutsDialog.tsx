import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

interface Shortcut {
  keys: string[];
  label: string;
}

interface ShortcutGroup {
  title: string;
  items: Shortcut[];
}

/** Every shortcut wired up in this build. Keep in sync with useHotkey callers. */
const GROUPS: ShortcutGroup[] = [
  {
    title: 'General',
    items: [
      { keys: ['Ctrl', 'K'], label: 'Open workspace search' },
      { keys: ['Ctrl', '/'], label: 'Show this shortcut sheet' },
      { keys: ['Esc'], label: 'Close the current dialog' },
    ],
  },
  {
    title: 'Search',
    items: [
      { keys: ['↑', '↓'], label: 'Move between results' },
      { keys: ['Enter'], label: 'Open the selected result' },
    ],
  },
  {
    title: 'Document editor',
    items: [
      { keys: ['Ctrl', 'B'], label: 'Bold' },
      { keys: ['Ctrl', 'I'], label: 'Italic' },
      { keys: ['Ctrl', 'S'], label: 'Save immediately' },
    ],
  },
  {
    title: 'Database tables',
    items: [
      { keys: ['Enter'], label: 'Commit the cell and stop editing' },
      { keys: ['Tab'], label: 'Commit the cell and move on' },
      { keys: ['Esc'], label: 'Discard the cell edit' },
    ],
  },
];

function Key({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded border border-line bg-raised px-1.5 font-mono text-[11px] text-ink shadow-[0_1px_0_rgba(0,0,0,0.25)]">
      {children}
    </kbd>
  );
}

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts"
      description="LATTICE is fully operable from the keyboard."
      size="md"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {GROUPS.map((group) => (
          <section key={group.title}>
            <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-faint">
              {group.title}
            </h3>
            <ul className="space-y-1.5">
              {group.items.map((item) => (
                <li key={item.label} className="flex items-center justify-between gap-3">
                  <span className="text-[12.5px] leading-snug text-muted">{item.label}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {item.keys.map((key, index) => (
                      <span key={`${item.label}-${key}-${index}`} className="flex items-center gap-1">
                        {index > 0 ? <span className="text-[10px] text-faint">+</span> : null}
                        <Key>{key}</Key>
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-5 border-t border-line pt-3 text-[11.5px] leading-relaxed text-faint">
        On macOS, use ⌘ instead of Ctrl. Shortcuts are ignored while typing in a text field, so the
        editor never swallows ordinary keys.
      </p>
    </Modal>
  );
}