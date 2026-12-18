import React, { useCallback, useEffect, useRef } from 'react';
import { PencilTool, Stroke, StrokePoint } from '../types/journal';

interface HandwritingCanvasProps {
  active: boolean;
  tool: PencilTool;
  strokes: Stroke[];
  onChangeStrokes: (strokes: Stroke[]) => void;
  ariaLabel: string;
}

function drawStrokeOnCtx(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  isDark: boolean
) {
  if (stroke.points.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.lineWidth = 18;
  } else if (stroke.tool === 'highlighter') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = isDark
      ? 'rgba(125, 168, 255, 0.30)'
      : 'rgba(218, 185, 138, 0.48)';
    ctx.lineWidth = 14;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = isDark ? '#ECEEF2' : '#2C2218';
    const avgPressure =
      stroke.points.reduce((acc, p) => acc + p.pressure, 0) /
      stroke.points.length;
    ctx.lineWidth = avgPressure > 0 ? Math.max(1.5, avgPressure * 3.5) : 2.2;
  }

  ctx.beginPath();
  const [first, ...rest] = stroke.points;
  ctx.moveTo(first.x, first.y);
  if (rest.length === 0) {
    ctx.lineTo(first.x + 0.1, first.y + 0.1);
  } else {
    for (let i = 0; i < rest.length; i++) {
      ctx.lineTo(rest[i].x, rest[i].y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

export const HandwritingCanvas: React.FC<HandwritingCanvasProps> = ({
  active,
  tool,
  strokes,
  onChangeStrokes,
  ariaLabel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const strokesRef = useRef<Stroke[]>(strokes);
  strokesRef.current = strokes;

  const renderAll = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const isDark = document.documentElement.classList.contains('dark');
    for (const s of strokesRef.current) {
      drawStrokeOnCtx(ctx, s, isDark);
    }
    if (activeStrokeRef.current) {
      drawStrokeOnCtx(ctx, activeStrokeRef.current, isDark);
    }
    ctx.restore();
  }, []);

  useEffect(() => {
    renderAll();
  }, [strokes, active, renderAll]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let rafId = 0;
    const resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        renderAll();
      });
    });
    resizeObserver.observe(canvas);

    const mutationObserver = new MutationObserver(() => renderAll());
    mutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [renderAll]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const pt: StrokePoint = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure: e.pressure || 0.55,
    };

    drawingRef.current = true;
    activeStrokeRef.current = { tool, points: [pt] };
    renderAll();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !active || !activeStrokeRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const pt: StrokePoint = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure: e.pressure || 0.55,
    };
    activeStrokeRef.current.points.push(pt);
    renderAll();
  };

  const finishStroke = () => {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    drawingRef.current = false;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    onChangeStrokes([...strokesRef.current, finished]);
  };

  const hasStrokes = strokes.length > 0;
  const shouldRender = active || hasStrokes;

  if (!shouldRender) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishStroke}
      onPointerCancel={finishStroke}
      className={`handwriting-layer absolute inset-0 w-full h-full rounded-md ${
        active
          ? 'pointer-events-auto cursor-crosshair'
          : 'pointer-events-none opacity-90'
      }`}
    />
  );
};
