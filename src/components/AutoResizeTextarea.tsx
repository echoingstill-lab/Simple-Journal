import React, { useCallback, useEffect, useRef } from 'react';

interface AutoResizeTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  minHeightPx?: number;
}

export const AutoResizeTextarea: React.FC<AutoResizeTextareaProps> = ({
  value,
  minHeightPx,
  className = '',
  onChange,
  rows = 1,
  ...rest
}) => {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const adjustHeight = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = minHeightPx
      ? Math.max(el.scrollHeight, minHeightPx)
      : el.scrollHeight;
    el.style.height = `${nextHeight}px`;
  }, [minHeightPx]);

  useEffect(() => {
    adjustHeight();
  }, [value, adjustHeight]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let lastWidth = el.clientWidth;
    let rafId = 0;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        if (Math.abs(w - lastWidth) > 0.5) {
          lastWidth = w;
          cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(() => {
            adjustHeight();
          });
        }
      }
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [adjustHeight]);

  return (
    <textarea
      ref={ref}
      rows={rows}
      value={value}
      onChange={(e) => {
        onChange?.(e);
        adjustHeight();
      }}
      className={`overflow-hidden resize-none ${className}`}
      {...rest}
    />
  );
};
