import { useEffect, useRef } from 'react';
import type { FindingStatus } from '../types';

interface HighlightTextProps {
  text: string;
  activeRange: {
    startIndex: number;
    endIndex: number;
    status: FindingStatus;
  } | null;
}

/**
 * Renders untrusted client text strictly as React text nodes (preventing XSS)
 * while dynamically wrapping an active quote range in a semantic highlight span.
 */
export function HighlightText({ text, activeRange }: HighlightTextProps) {
  const markRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (markRef.current) {
      markRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeRange?.startIndex, activeRange?.endIndex]);

  if (
    !activeRange ||
    activeRange.startIndex < 0 ||
    activeRange.endIndex > text.length ||
    activeRange.startIndex >= activeRange.endIndex
  ) {
    return (
      <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-800">
        {text}
      </p>
    );
  }

  const before = text.slice(0, activeRange.startIndex);
  const highlighted = text.slice(activeRange.startIndex, activeRange.endIndex);
  const after = text.slice(activeRange.endIndex);

  const highlightClasses =
    activeRange.status === 'confirmed'
      ? 'bg-emerald-100 text-emerald-950 ring-1 ring-emerald-400 rounded-xs px-0.5 py-px transition-colors duration-150'
      : 'bg-amber-100 text-amber-950 ring-1 ring-amber-400 rounded-xs px-0.5 py-px transition-colors duration-150';

  return (
    <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-800">
      <span>{before}</span>
      <mark ref={markRef} className={highlightClasses}>
        {highlighted}
      </mark>
      <span>{after}</span>
    </p>
  );
}
