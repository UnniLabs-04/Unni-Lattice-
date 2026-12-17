import { useEffect, useRef } from 'react';

/**
 * Global keyboard shortcut. Matches `mod` to Ctrl (Windows/Linux) or ⌘ (macOS).
 * Skips when the user is typing inside an editable element unless
 * `allowInInputs` is set.
 */
export function useHotkey(
  key: string,
  handler: (event: KeyboardEvent) => void,
  options: { mod?: boolean; shift?: boolean; allowInInputs?: boolean } = {},
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target?.isContentEditable ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (isEditable && !options.allowInInputs) return;

      const wantsMod = options.mod ?? true;
      const modPressed = event.metaKey || event.ctrlKey;
      if (wantsMod !== modPressed) return;
      if (options.shift === true && !event.shiftKey) return;
      if (options.shift === false && event.shiftKey) return;
      if (event.key.toLowerCase() !== key.toLowerCase()) return;

      event.preventDefault();
      handlerRef.current(event);
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [key, options.mod, options.shift, options.allowInInputs]);
}
