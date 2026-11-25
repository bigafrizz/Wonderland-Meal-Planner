declare global {
  interface Window {
    AndroidPrint?: {
      print: (jobName: string) => void;
    };
  }
}

/**
 * Triggers printing across both standard web browsers (window.print)
 * and the Android Capacitor WebView native PrintManager bridge.
 */
export const triggerPrint = (jobName: string = 'Wonderland Meal Plan'): void => {
  if (typeof window !== 'undefined' && window.AndroidPrint && typeof window.AndroidPrint.print === 'function') {
    window.AndroidPrint.print(jobName);
    return;
  }

  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }
};
