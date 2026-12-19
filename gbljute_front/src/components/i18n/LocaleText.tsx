"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { Language } from "@/types";

const ease = [0.22, 1, 0.36, 1] as const;

type LocaleCopy = Partial<Record<Language, string | null>>;

export function LocaleText({
  en,
  es,
  nl,
  de,
  ar,
  texts,
  language,
  align = "start",
  nowrap = true,
}: {
  en?: string;
  es?: string;
  nl?: string;
  de?: string;
  ar?: string;
  texts?: LocaleCopy;
  language: Language;
  align?: "start" | "end" | "center";
  nowrap?: boolean;
}) {
  const map: LocaleCopy = texts ?? {
    en: en ?? "",
    es,
    nl,
    de,
    ar,
  };
  const value = (entry: unknown): string => typeof entry === 'string' ? entry.trim() : '';
  const text = value(map[language]) || value(map.en) ||
    [map.es, map.nl, map.de, map.ar].map(value).find(Boolean) || '';
  const sizing = [...new Set([map.en, map.es, map.nl, map.de, map.ar].map(value).filter(Boolean))];
  const wrap = nowrap ? "whitespace-nowrap" : "";

  return (
    <span
      className={`inline-grid ${
        align === "end"
          ? "justify-items-end"
          : align === "center"
            ? "justify-items-center"
            : "justify-items-start"
      }`}
    >
      {sizing.map((value) => (
        <span
          key={value}
          className={`invisible col-start-1 row-start-1 ${wrap}`}
          aria-hidden
        >
          {value}
        </span>
      ))}
      <AnimatePresence mode="sync" initial={false}>
        <motion.span
          key={`${language}-${text}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease }}
          className={`col-start-1 row-start-1 ${wrap}`}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
