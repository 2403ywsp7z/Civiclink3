import { RefObject, useEffect } from 'react';

/** Close a popover on outside pointer-down or Escape (focus returns to `returnFocus`). */
export function useDismiss(
  ref: RefObject<HTMLElement>,
  open: boolean,
  close: () => void,
  returnFocus?: RefObject<HTMLElement>,
) {
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
        returnFocus?.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, open, close, returnFocus]);
}
