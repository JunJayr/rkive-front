'use client';

import { useCallback, useRef, useState } from 'react';
import { FiTrash2 } from 'react-icons/fi';

interface SignaturePadProps {
  disabled?: boolean;
  hint?: string;
  /** Called with a PNG file after each stroke completes, or null when cleared. */
  onChange?: (file: File | null) => void;
}

const PAD_WIDTH = 520;
const PAD_HEIGHT = 180;

/**
 * Drawable handwritten-signature canvas (the one shared signature-entry
 * component). Emits a PNG `File` on stroke completion for the centralized
 * profile-signature upload; callers may also offer a file-upload alternative.
 */
export default function SignaturePad({ disabled, onChange, hint }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [hasInk, setHasInk] = useState(false);

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * PAD_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * PAD_HEIGHT,
    };
  };

  const emitFile = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      onChange?.(new File([blob], 'signature.png', { type: 'image/png' }));
    }, 'image/png');
  }, [onChange]);

  const startStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const point = pointFromEvent(event);
    if (!point) return;
    (event.target as HTMLCanvasElement).setPointerCapture(event.pointerId);
    drawingRef.current = true;
    lastPointRef.current = point;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.fillStyle = '#142F63';
      ctx.beginPath();
      ctx.arc(point.x, point.y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    setHasInk(true);
  };

  const moveStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || disabled) return;
    const point = pointFromEvent(event);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!point || !ctx || !lastPointRef.current) return;
    ctx.strokeStyle = '#142F63';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    lastPointRef.current = point;
  };

  const endStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    emitFile();
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
    onChange?.(null);
  };

  return (
    <div>
      <div className="relative overflow-hidden rounded-xl border border-brandBorder bg-white">
        <canvas
          ref={canvasRef}
          width={PAD_WIDTH}
          height={PAD_HEIGHT}
          role="img"
          aria-label="Draw your signature here"
          onPointerDown={startStroke}
          onPointerMove={moveStroke}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
          className={`h-44 w-full touch-none ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-crosshair'}`}
        />
        {!hasInk ? (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-mutedSlate">
            Draw your signature here
          </span>
        ) : null}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-xs text-mutedSlate">{hint ?? 'Sign with mouse, finger, or stylus. Saving replaces your profile signature for future approvals only.'}</p>
        <button
          type="button"
          onClick={clear}
          disabled={disabled || !hasInk}
          className="rk-btn-danger-outline rk-btn-sm shrink-0 disabled:opacity-50"
        >
          <FiTrash2 size={13} aria-hidden /> Clear
        </button>
      </div>
    </div>
  );
}
