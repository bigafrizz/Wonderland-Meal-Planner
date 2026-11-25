import { useEffect, useRef } from 'react';

/**
 * Handles Android hardware/gesture Back button and Escape key to close an active modal
 * instead of navigating away or exiting the Android tablet app.
 */
export const useAndroidBackClose = (isOpen: boolean, onClose: () => void) => {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    let closedByPopState = false;
    const stateKey = `modal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    window.history.pushState({ ...(window.history.state || {}), modalKey: stateKey }, '');

    const handlePopState = () => {
      closedByPopState = true;
      onCloseRef.current();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
      if (!closedByPopState && window.history.state?.modalKey === stateKey) {
        window.history.back();
      }
    };
  }, [isOpen]);
};
