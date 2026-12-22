import React, { useState, useRef, useEffect } from 'react';
import { UseFocusTimerReturn } from '../../hooks/useFocusTimer';
import { FocusPiPContent } from './FocusPiPContent';

interface DraggableMiniTimerProps {
  timer: UseFocusTimerReturn;
  onClose: () => void;
  isCompact?: boolean;
  onToggleCompact?: () => void;
}

const NORMAL_SIZE = { width: 236, height: 114 };
const COMPACT_SIZE = { width: 192, height: 74 };

export const DraggableMiniTimer: React.FC<DraggableMiniTimerProps> = ({
  timer,
  onClose,
  isCompact = false,
  onToggleCompact,
}) => {
  const activeDims = isCompact ? COMPACT_SIZE : NORMAL_SIZE;

  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 20, y: 80 };
    return {
      x: Math.max(12, window.innerWidth - activeDims.width - 24),
      y: Math.max(76, window.innerHeight - activeDims.height - 84),
    };
  });

  const dragOffsetRef = useRef<{ dx: number; dy: number } | null>(null);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!dragOffsetRef.current) return;
      const nextX = e.clientX - dragOffsetRef.current.dx;
      const nextY = e.clientY - dragOffsetRef.current.dy;

      const maxX = Math.max(8, window.innerWidth - activeDims.width - 8);
      const maxY = Math.max(8, window.innerHeight - activeDims.height - 8);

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
        x: Math.min(Math.max(8, window.innerWidth - activeDims.width - 8), Math.max(8, prev.x)),
        y: Math.min(Math.max(8, window.innerHeight - activeDims.height - 8), Math.max(8, prev.y)),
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
  }, [activeDims.width, activeDims.height]);

  const handleDragPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragOffsetRef.current = {
      dx: e.clientX - pos.x,
      dy: e.clientY - pos.y,
    };
  };

  return (
    <div
      className="fixed z-50 rounded-2xl overflow-hidden shadow-2xl shadow-black/60 transition-[width,height] duration-200"
      style={{
        left: pos.x,
        top: pos.y,
        width: activeDims.width,
        height: activeDims.height,
      }}
    >
      <FocusPiPContent
        timer={timer}
        onClose={onClose}
        isCompact={isCompact}
        onToggleCompact={onToggleCompact}
        isFallbackDraggable
        onDragPointerDown={handleDragPointerDown}
      />
    </div>
  );
};
