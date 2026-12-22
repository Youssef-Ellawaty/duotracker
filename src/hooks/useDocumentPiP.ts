import { useState, useEffect, useCallback, useRef } from 'react';
import { UseFocusTimerReturn } from './useFocusTimer';
import { formatMinutesHuman } from '../utils/focusHelpers';

export interface UseDocumentPiPReturn {
  isPiPSupported: boolean;
  isPiPOpen: boolean;
  isFallbackOpen: boolean;
  isMiniTimerOpen: boolean;
  pipContainer: HTMLElement | null;
  openMiniTimer: () => Promise<void>;
  closeMiniTimer: () => void;
  toggleMiniTimer: () => Promise<void>;
}

const CANVAS_WIDTH = 440;
const CANVAS_HEIGHT = 180;

type CanvasWithCaptureStream = HTMLCanvasElement & {
  captureStream?: (frameRate?: number) => MediaStream;
};

/**
 * Renders the compact, high-DPI dark focus timer onto an offscreen canvas
 * for frameless Always-on-Top Video Picture-in-Picture (zero URL/domain bar).
 */
function drawMiniTimerCanvas(canvas: HTMLCanvasElement, timer: UseFocusTimerReturn): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const {
    status,
    isOvertime,
    isActive,
    isRunning,
    displayTime,
    progressRatio,
    elapsedMinutes,
    targetMinutes,
  } = timer;

  // 1. Deep obsidian background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  bgGrad.addColorStop(0, '#0f172a');
  bgGrad.addColorStop(1, '#070b13');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // 2. Subtle radial ambient glow behind the clock
  const glowGrad = ctx.createRadialGradient(
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT * 0.56,
    12,
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT * 0.56,
    170
  );
  if (isOvertime) {
    glowGrad.addColorStop(0, 'rgba(245, 158, 11, 0.28)');
    glowGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  } else if (isRunning) {
    glowGrad.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
    glowGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
  } else {
    glowGrad.addColorStop(0, 'rgba(148, 163, 184, 0.08)');
    glowGrad.addColorStop(1, 'rgba(148, 163, 184, 0)');
  }
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // 3. Top progress bar
  const barHeight = 6;
  ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, barHeight);

  const clampedRatio = Math.max(0, Math.min(1, progressRatio));
  const fillWidth = Math.round(CANVAS_WIDTH * clampedRatio);
  if (fillWidth > 0) {
    const barGrad = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, 0);
    if (isOvertime) {
      barGrad.addColorStop(0, '#fde047');
      barGrad.addColorStop(0.5, '#f59e0b');
      barGrad.addColorStop(1, '#ea580c');
    } else {
      barGrad.addColorStop(0, '#2dd4bf');
      barGrad.addColorStop(1, '#10b981');
    }
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, fillWidth, barHeight);
  }

  // 4. Status indicator row
  const statusLabel = isOvertime
    ? status === 'PAUSED'
      ? 'OVERTIME · PAUSED'
      : 'OVERTIME MODE'
    : status === 'RUNNING'
      ? 'DEEP FOCUS'
      : status === 'PAUSED'
        ? 'PAUSED'
        : `READY · ${targetMinutes}M`;

  const dotColor = isOvertime
    ? '#fbbf24'
    : isRunning
      ? '#34d399'
      : status === 'PAUSED'
        ? '#38bdf8'
        : '#64748b';

  const statusTextColor = isOvertime
    ? '#fcd34d'
    : isRunning
      ? '#34d399'
      : status === 'PAUSED'
        ? '#7dd3fc'
        : '#94a3b8';

  ctx.save();
  ctx.font = '700 15px "Plus Jakarta Sans", "Cairo", system-ui, -apple-system, sans-serif';
  ctx.textBaseline = 'middle';
  const textWidth = ctx.measureText(statusLabel).width;
  const dotRadius = 4.5;
  const dotGap = 10;
  const totalStatusWidth = dotRadius * 2 + dotGap + textWidth;
  const statusStartX = (CANVAS_WIDTH - totalStatusWidth) / 2;
  const statusY = 38;

  ctx.beginPath();
  ctx.arc(statusStartX + dotRadius, statusY, dotRadius, 0, Math.PI * 2);
  ctx.fillStyle = dotColor;
  ctx.fill();

  ctx.fillStyle = statusTextColor;
  ctx.textAlign = 'left';
  ctx.fillText(statusLabel, statusStartX + dotRadius * 2 + dotGap, statusY + 0.5);
  ctx.restore();

  // 5. Large centered clock readout
  ctx.save();
  ctx.font = '800 76px "Outfit", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (isOvertime) {
    ctx.fillStyle = '#fcd34d';
    ctx.shadowColor = 'rgba(245, 158, 11, 0.55)';
    ctx.shadowBlur = 18;
  } else {
    ctx.fillStyle = '#ffffff';
  }
  ctx.fillText(displayTime, CANVAS_WIDTH / 2, 102);
  ctx.restore();

  // 6. Subtle bottom metadata line
  ctx.save();
  ctx.font = '600 14px "Plus Jakarta Sans", "Cairo", system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isOvertime ? 'rgba(253, 230, 138, 0.85)' : '#94a3b8';

  const footerText = isActive
    ? isOvertime
      ? `Base ${targetMinutes}m done · Total ${formatMinutesHuman(elapsedMinutes)}`
      : `Elapsed ${formatMinutesHuman(elapsedMinutes)} · Target ${targetMinutes}m`
    : `Target ${targetMinutes}m · Press Play to start`;

  ctx.fillText(footerText, CANVAS_WIDTH / 2, 154);
  ctx.restore();

  // 7. Subtle hairline perimeter border
  ctx.strokeStyle = isOvertime ? 'rgba(251, 191, 36, 0.45)' : 'rgba(51, 65, 85, 0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, CANVAS_WIDTH - 2, CANVAS_HEIGHT - 2);
}

/**
 * Frameless Always-on-Top Mini Timer powered by Canvas-to-Video Picture-in-Picture
 * (no browser URL/origin bar) with interactive native Play/Pause sync and
 * graceful fallback to an in-app draggable floating widget.
 */
export function useDocumentPiP(timer: UseFocusTimerReturn): UseDocumentPiPReturn {
  const [isVideoPiPOpen, setIsVideoPiPOpen] = useState<boolean>(false);
  const [isFallbackOpen, setIsFallbackOpen] = useState<boolean>(false);

  const timerRef = useRef<UseFocusTimerReturn>(timer);
  timerRef.current = timer;

  const canvasRef = useRef<CanvasWithCaptureStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const programmaticUntilRef = useRef<number>(0);
  const pausePulseTimerRef = useRef<number | null>(null);

  const isPiPSupported =
    typeof document !== 'undefined' &&
    Boolean(document.pictureInPictureEnabled) &&
    typeof HTMLVideoElement !== 'undefined' &&
    typeof HTMLVideoElement.prototype.requestPictureInPicture === 'function' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof (HTMLCanvasElement.prototype as CanvasWithCaptureStream).captureStream === 'function';

  const clearPausePulse = useCallback(() => {
    if (pausePulseTimerRef.current !== null) {
      window.clearTimeout(pausePulseTimerRef.current);
      pausePulseTimerRef.current = null;
    }
  }, []);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const paintAndPauseVideo = useCallback(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    clearPausePulse();
    drawMiniTimerCanvas(canvas, timerRef.current);

    if (video.paused) {
      programmaticUntilRef.current = Date.now() + 400;
      video.play().catch(() => {});
    }

    pausePulseTimerRef.current = window.setTimeout(() => {
      pausePulseTimerRef.current = null;
      if (canvasRef.current) {
        drawMiniTimerCanvas(canvasRef.current, timerRef.current);
      }
      if (videoRef.current && !timerRef.current.isRunning) {
        programmaticUntilRef.current = Date.now() + 400;
        videoRef.current.pause();
      }
    }, 180);
  }, [clearPausePulse]);

  const ensureMediaElements = useCallback(() => {
    if (!canvasRef.current) {
      const canvas = document.createElement('canvas') as CanvasWithCaptureStream;
      canvas.width = CANVAS_WIDTH;
      canvas.height = CANVAS_HEIGHT;
      canvasRef.current = canvas;
    }

    if (!videoRef.current) {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.autoplay = true;
      video.disablePictureInPicture = false;
      video.style.position = 'fixed';
      video.style.bottom = '0px';
      video.style.right = '0px';
      video.style.width = '1px';
      video.style.height = '1px';
      video.style.opacity = '0.001';
      video.style.pointerEvents = 'none';
      video.style.zIndex = '-1';

      video.addEventListener('play', () => {
        if (Date.now() < programmaticUntilRef.current) return;
        if (document.pictureInPictureElement === video && !timerRef.current.isRunning) {
          timerRef.current.togglePauseResume();
        }
      });

      video.addEventListener('pause', () => {
        if (Date.now() < programmaticUntilRef.current) return;
        if (document.pictureInPictureElement === video && timerRef.current.isRunning) {
          timerRef.current.togglePauseResume();
        }
      });

      video.addEventListener('leavepictureinpicture', () => {
        clearPausePulse();
        setIsVideoPiPOpen(false);
        stopStream();
      });

      document.body.appendChild(video);
      videoRef.current = video;
    }

    return {
      canvas: canvasRef.current,
      video: videoRef.current,
    };
  }, [clearPausePulse, stopStream]);

  const closeMiniTimer = useCallback(() => {
    clearPausePulse();
    if (
      typeof document !== 'undefined' &&
      videoRef.current &&
      document.pictureInPictureElement === videoRef.current
    ) {
      document.exitPictureInPicture().catch(() => {});
    }
    stopStream();
    setIsVideoPiPOpen(false);
    setIsFallbackOpen(false);
  }, [clearPausePulse, stopStream]);

  const openMiniTimer = useCallback(async () => {
    if (isPiPSupported) {
      try {
        const { canvas, video } = ensureMediaElements();

        if (document.pictureInPictureElement === video) {
          setIsVideoPiPOpen(true);
          return;
        }

        drawMiniTimerCanvas(canvas, timerRef.current);

        if (!streamRef.current || streamRef.current.getTracks().every((t) => t.readyState === 'ended')) {
          const stream = canvas.captureStream ? canvas.captureStream(4) : null;
          if (!stream) {
            throw new Error('Canvas captureStream unavailable');
          }
          streamRef.current = stream;
          video.srcObject = stream;
        }

        programmaticUntilRef.current = Date.now() + 500;
        await video.play();
        await video.requestPictureInPicture();

        setIsFallbackOpen(false);
        setIsVideoPiPOpen(true);

        if (!timerRef.current.isRunning) {
          paintAndPauseVideo();
        }
        return;
      } catch (err) {
        stopStream();
        console.info('Video PiP unavailable in current context; using floating mini-timer fallback.', err);
      }
    }

    setIsFallbackOpen(true);
  }, [isPiPSupported, ensureMediaElements, paintAndPauseVideo, stopStream]);

  const toggleMiniTimer = useCallback(async () => {
    if (isVideoPiPOpen || isFallbackOpen) {
      closeMiniTimer();
    } else {
      await openMiniTimer();
    }
  }, [isVideoPiPOpen, isFallbackOpen, closeMiniTimer, openMiniTimer]);

  // Keep canvas frames & video play/pause state perfectly synced while Video PiP is open
  useEffect(() => {
    if (!isVideoPiPOpen || !canvasRef.current || !videoRef.current) return;

    drawMiniTimerCanvas(canvasRef.current, timer);

    if (timer.isRunning) {
      clearPausePulse();
      if (videoRef.current.paused) {
        programmaticUntilRef.current = Date.now() + 400;
        videoRef.current.play().catch(() => {});
      }
    } else {
      paintAndPauseVideo();
    }
  }, [
    isVideoPiPOpen,
    timer.displayTime,
    timer.status,
    timer.isOvertime,
    timer.isRunning,
    timer.progressRatio,
    timer.elapsedMinutes,
    timer.targetMinutes,
    clearPausePulse,
    paintAndPauseVideo,
  ]);

  // Background heartbeat to guarantee smooth canvas painting even when tab is minimized
  useEffect(() => {
    if (!isVideoPiPOpen || !timer.isRunning) return;
    const id = window.setInterval(() => {
      if (canvasRef.current) {
        drawMiniTimerCanvas(canvasRef.current, timerRef.current);
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [isVideoPiPOpen, timer.isRunning]);

  // Cleanup hidden video element & PiP window on unmount
  useEffect(() => {
    return () => {
      clearPausePulse();
      if (
        typeof document !== 'undefined' &&
        videoRef.current &&
        document.pictureInPictureElement === videoRef.current
      ) {
        document.exitPictureInPicture().catch(() => {});
      }
      stopStream();
      if (videoRef.current && videoRef.current.parentNode) {
        videoRef.current.parentNode.removeChild(videoRef.current);
      }
      videoRef.current = null;
      canvasRef.current = null;
    };
  }, [clearPausePulse, stopStream]);

  return {
    isPiPSupported,
    isPiPOpen: isVideoPiPOpen,
    isFallbackOpen,
    isMiniTimerOpen: isVideoPiPOpen || isFallbackOpen,
    pipContainer: null,
    openMiniTimer,
    closeMiniTimer,
    toggleMiniTimer,
  };
}
