import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

interface AutoResizeTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  minHeightPx?: number;
  allowFlexGrow?: boolean;
}

export const AutoResizeTextarea: React.FC<AutoResizeTextareaProps> = ({
  value,
  minHeightPx,
  allowFlexGrow = false,
  className = '',
  onChange,
  rows = 1,
  ...rest
}) => {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const placeholderHeightRef = useRef<number>(0);

  const adjustHeight = useCallback(() => {
    const el = ref.current;
    if (!el) return;

    const prevScrollY = typeof window !== 'undefined' ? window.scrollY : 0;

    el.style.minHeight = '0px';
    el.style.height = 'auto';

    let contentHeight = el.scrollHeight;

    if (el.value.length === 0 && el.placeholder) {
      if (document.activeElement !== el) {
        el.value = el.placeholder;
        const phHeight = el.scrollHeight;
        el.value = '';
        placeholderHeightRef.current = phHeight;
        contentHeight = Math.max(contentHeight, phHeight);
      } else if (placeholderHeightRef.current > 0) {
        contentHeight = Math.max(contentHeight, placeholderHeightRef.current);
      }
    }

    const nextHeight = minHeightPx
      ? Math.max(contentHeight, minHeightPx)
      : contentHeight;

    if (allowFlexGrow) {
      el.style.minHeight = `${nextHeight}px`;
      el.style.height = '';
    } else {
      el.style.minHeight = '';
      el.style.height = `${nextHeight}px`;
    }

    if (typeof window !== 'undefined' && window.scrollY !== prevScrollY) {
      window.scrollTo(0, prevScrollY);
    }
  }, [minHeightPx, allowFlexGrow]);

  useLayoutEffect(() => {
    adjustHeight();
  }, [value, rest.placeholder, adjustHeight]);

  useEffect(() => {
    let cancelled = false;
    const fonts = document.fonts;
    if (fonts?.ready) {
      void fonts.ready.then(() => {
        if (!cancelled) {
          adjustHeight();
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [adjustHeight]);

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
