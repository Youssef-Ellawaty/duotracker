import React, { useState, useRef, useEffect } from 'react';
import { UseFocusTimerReturn } from '../../hooks/useFocusTimer';
import { FocusPiPContent } from './FocusPiPContent';

interface DraggableMiniTimerProps {
  timer: UseFocusTimerReturn;
  onClose: () => void;
}

const WIDGET_WIDTH = 236;
const WIDGET_HEIGHT = 114;

export const DraggableMiniTimer: React.FC<DraggableMiniTimerProps> = ({
  timer,
  onClose,
}) => {
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 20, y: 80 };
    return {
      x: Math.max(12, window.innerWidth - WIDGET_WIDTH - 24),
      y: Math.max(76, window.innerHeight - WIDGET_HEIGHT - 84),
    };
  });

  const dragOffsetRef = useRef<{ dx: number; dy: number } | null>(null);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!dragOffsetRef.current) return;
      const nextX = e.clientX - dragOffsetRef.current.dx;
      const nextY = e.clientY - dragOffsetRef.current.dy;

      const maxX = Math.max(8, window.innerWidth - WIDGET_WIDTH - 8);
      const maxY = Math.max(8, window.innerHeight - WIDGET_HEIGHT - 8);

      setPos({
        x: Math.min(maxX, Math.max(8, nextX)),
        y: Math.min(maxY, Math.max(8, nextY)),
      });
    };

    const handlePointerUp = () => {
      dragOffsetRef.current = null;
    };

    const handleResize = () => {
      setPos((prev) => ({
        x: Math.min(Math.max(8, window.innerWidth - WIDGET_WIDTH - 8), Math.max(8, prev.x)),
        y: Math.min(Math.max(8, window.innerHeight - WIDGET_HEIGHT - 8), Math.max(8, prev.y)),
      }));
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const handleDragPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ignore drag initiation on buttons
    if ((e.target as HTMLElement).closest('button')) return;
    dragOffsetRef.current = {
      dx: e.clientX - pos.x,
      dy: e.clientY - pos.y,
    };
  };

  return (
    <div
      className="fixed z-50 rounded-2xl overflow-hidden shadow-2xl shadow-black/60"
      style={{
        left: pos.x,
        top: pos.y,
        width: WIDGET_WIDTH,
        height: WIDGET_HEIGHT,
      }}
    >
      <FocusPiPContent
        timer={timer}
        onClose={onClose}
        isFallbackDraggable
        onDragPointerDown={handleDragPointerDown}
      />
    </div>
  );
};
