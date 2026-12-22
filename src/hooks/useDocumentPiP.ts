import { useState, useEffect, useCallback, useRef } from 'react';

interface DocumentPictureInPictureOptions {
  width?: number;
  height?: number;
  disallowReturnToOpener?: boolean;
}

interface DocumentPictureInPictureAPI {
  requestWindow: (options?: DocumentPictureInPictureOptions) => Promise<Window>;
  window: Window | null;
}

declare global {
  interface Window {
    documentPictureInPicture?: DocumentPictureInPictureAPI;
  }
}

export interface UseDocumentPiPReturn {
  isPiPSupported: boolean;
  isPiPOpen: boolean;
  isFallbackOpen: boolean;
  isMiniTimerOpen: boolean;
  isCompact: boolean;
  pipContainer: HTMLElement | null;
  openMiniTimer: () => Promise<void>;
  closeMiniTimer: () => void;
  toggleMiniTimer: () => Promise<void>;
  toggleCompactSize: () => void;
}

const COMPACT_STORAGE_KEY = 'duotracker_mini_timer_compact_v1';

const NORMAL_DIMENSIONS = { width: 240, height: 118 };
const COMPACT_DIMENSIONS = { width: 192, height: 78 };

function readCompactPreference(): boolean {
  try {
    return localStorage.getItem(COMPACT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeCompactPreference(value: boolean): void {
  try {
    localStorage.setItem(COMPACT_STORAGE_KEY, value ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

/**
 * Copies active Tailwind/Vite stylesheets, inline styles, and web font links
 * into the Document Picture-in-Picture window so components render with full visual fidelity.
 */
function copyStylesToPiPWindow(pipWin: Window): void {
  const doc = pipWin.document;

  // Match dark theme & font direction attributes
  doc.documentElement.className = document.documentElement.className || 'dark';
  doc.documentElement.lang = document.documentElement.lang || 'ar';
  doc.title = 'DuoTracker — Focus Timer';

  // Copy external font & stylesheet links
  document.querySelectorAll('link[rel="stylesheet"], link[rel="preconnect"]').forEach((linkEl) => {
    const clone = linkEl.cloneNode(true) as HTMLLinkElement;
    doc.head.appendChild(clone);
  });

  // Copy all accessible CSS rules (handles Vite HMR/dev style tags & compiled Tailwind CSS)
  Array.from(document.styleSheets).forEach((styleSheet) => {
    try {
      const rules = Array.from(styleSheet.cssRules)
        .map((rule) => rule.cssText)
        .join('\n');
      if (rules) {
        const styleEl = doc.createElement('style');
        styleEl.textContent = rules;
        doc.head.appendChild(styleEl);
      }
    } catch {
      // Cross-origin stylesheets (like Google Fonts) are already copied via <link> above
      if (styleSheet.href) {
        const link = doc.createElement('link');
        link.rel = 'stylesheet';
        link.href = styleSheet.href;
        doc.head.appendChild(link);
      }
    }
  });

  // Compact PiP window viewport resets
  const baseStyle = doc.createElement('style');
  baseStyle.textContent = `
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background-color: #0b0f19;
      color: #f1f5f9;
      overflow: hidden;
      font-family: 'Cairo', 'Plus Jakarta Sans', sans-serif;
      user-select: none;
    }
    #pip-focus-root {
      width: 100%;
      height: 100%;
    }
  `;
  doc.head.appendChild(baseStyle);
}

export function useDocumentPiP(): UseDocumentPiPReturn {
  const [pipContainer, setPipContainer] = useState<HTMLElement | null>(null);
  const [isFallbackOpen, setIsFallbackOpen] = useState<boolean>(false);
  const [isCompact, setIsCompact] = useState<boolean>(() => readCompactPreference());
  const pipWindowRef = useRef<Window | null>(null);

  const isPiPSupported =
    typeof window !== 'undefined' &&
    'documentPictureInPicture' in window &&
    typeof window.documentPictureInPicture?.requestWindow === 'function';

  const closePiPWindow = useCallback(() => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.close();
    }
    pipWindowRef.current = null;
    setPipContainer(null);
  }, []);

  const closeMiniTimer = useCallback(() => {
    closePiPWindow();
    setIsFallbackOpen(false);
  }, [closePiPWindow]);

  const toggleCompactSize = useCallback(() => {
    setIsCompact((prev) => {
      const next = !prev;
      writeCompactPreference(next);

      const dims = next ? COMPACT_DIMENSIONS : NORMAL_DIMENSIONS;
      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        try {
          pipWindowRef.current.resizeTo(dims.width, dims.height);
        } catch {
          // Browser may enforce minimum PiP chrome dimensions
        }
      }

      return next;
    });
  }, []);

  const openMiniTimer = useCallback(async () => {
    // If already open in PiP, focus it
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.focus();
      return;
    }

    if (isPiPSupported && window.documentPictureInPicture) {
      try {
        const dims = isCompact ? COMPACT_DIMENSIONS : NORMAL_DIMENSIONS;
        const pipWin = await window.documentPictureInPicture.requestWindow({
          width: dims.width,
          height: dims.height,
        });

        copyStylesToPiPWindow(pipWin);

        const rootEl = pipWin.document.createElement('div');
        rootEl.id = 'pip-focus-root';
        pipWin.document.body.appendChild(rootEl);

        pipWindowRef.current = pipWin;
        setIsFallbackOpen(false);
        setPipContainer(rootEl);

        pipWin.addEventListener('pagehide', () => {
          pipWindowRef.current = null;
          setPipContainer(null);
        });
        return;
      } catch (err) {
        // Gracefully fall back to in-app draggable floating mini-timer
        console.info('Document PiP unavailable in current context; using floating mini-timer fallback.', err);
      }
    }

    // Graceful fallback: open sleek in-app draggable floating widget
    setIsFallbackOpen(true);
  }, [isPiPSupported, isCompact]);

  const toggleMiniTimer = useCallback(async () => {
    if (pipContainer || isFallbackOpen) {
      closeMiniTimer();
    } else {
      await openMiniTimer();
    }
  }, [pipContainer, isFallbackOpen, closeMiniTimer, openMiniTimer]);

  // Clean up PiP window if main app unmounts
  useEffect(() => {
    return () => {
      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        pipWindowRef.current.close();
      }
    };
  }, []);

  return {
    isPiPSupported,
    isPiPOpen: Boolean(pipContainer),
    isFallbackOpen,
    isMiniTimerOpen: Boolean(pipContainer) || isFallbackOpen,
    isCompact,
    pipContainer,
    openMiniTimer,
    closeMiniTimer,
    toggleMiniTimer,
    toggleCompactSize,
  };
}
