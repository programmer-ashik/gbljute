'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAppSelector } from '@/store';

/** Soft opacity wash when the active language changes — no remount, no layout jump. */
export function LanguageSurface({ children }: { children: ReactNode }) {
  const language = useAppSelector((state) => state.locale.language);
  const prev = useRef(language);
  const [phase, setPhase] = useState<'idle' | 'out' | 'in'>('idle');

  useEffect(() => {
    if (prev.current === language) return;
    prev.current = language;
    setPhase('out');
    const mid = window.setTimeout(() => setPhase('in'), 90);
    const done = window.setTimeout(() => setPhase('idle'), 320);
    return () => {
      window.clearTimeout(mid);
      window.clearTimeout(done);
    };
  }, [language]);

  const opacity = phase === 'out' ? 0.45 : 1;

  return (
    <div
      className="min-h-0 transition-opacity duration-200 ease-out"
      style={{ opacity }}
    >
      {children}
    </div>
  );
}
