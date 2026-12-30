import React from 'react';
import type { HighlightSpan } from '@/search/types';

interface HighlightTextProps {
  text: string;
  spans: HighlightSpan[];
}

export function HighlightText({ text, spans }: HighlightTextProps) {
  if (!spans || spans.length === 0) {
    return <>{text}</>;
  }

  const parts: React.ReactNode[] = [];
  let cursor = 0;

  for (let i = 0; i < spans.length; i++) {
    const span = spans[i];
    const start = Math.max(0, Math.min(span.start, text.length));
    const end = Math.max(start, Math.min(span.end, text.length));

    if (start > cursor) {
      parts.push(<React.Fragment key={`t-${i}`}>{text.slice(cursor, start)}</React.Fragment>);
    }
    if (end > start) {
      parts.push(
        <mark
          key={`m-${i}`}
          className="rounded-[2px] bg-[#f1dff7] px-0.5 font-semibold text-[#5b1d70]"
        >
          {text.slice(start, end)}
        </mark>,
      );
    }
    cursor = Math.max(cursor, end);
  }

  if (cursor < text.length) {
    parts.push(<React.Fragment key="tail">{text.slice(cursor)}</React.Fragment>);
  }

  return <>{parts}</>;
}
