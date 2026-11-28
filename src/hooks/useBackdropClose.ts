import { useRef } from 'react';

/**
 * Hook to safely handle modal backdrop clicks.
 * Prevents the modal from accidentally closing when a user drags/highlights
 * text inside an input or modal dialog and releases the mouse outside on the backdrop.
 *
 * It only triggers `onClose` if BOTH `mousedown` and `mouseup` started and ended
 * directly on the backdrop container itself.
 */
export function useBackdropClose(onClose?: () => void) {
  const isMouseDownOnBackdrop = useRef(false);

  return {
    onMouseDown: (e: React.MouseEvent) => {
      // Only true if mouse was pressed down directly on the backdrop itself
      isMouseDownOnBackdrop.current = e.target === e.currentTarget;
    },
    onMouseUp: (e: React.MouseEvent) => {
      // Only close if mouse was both pressed and released directly on the backdrop
      if (isMouseDownOnBackdrop.current && e.target === e.currentTarget) {
        onClose?.();
      }
      isMouseDownOnBackdrop.current = false;
    },
  };
}
