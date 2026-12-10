"use client";

import { useState } from "react";
import type { DesignTemplate } from "@/types";

export function TemplatePicker({
  templates,
  selectedId,
  onSelect,
}: {
  templates: DesignTemplate[];
  selectedId?: string;
  onSelect: (template: DesignTemplate | null) => void;
}) {
  if (!templates.length) return null;
  return (
    <div className="mt-6">
      <p className="text-xs uppercase tracking-[0.16em] text-ink-muted">Design templates</p>
      <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => onSelect(null)}
          className={`aspect-square border text-xs ${!selectedId ? "border-ink" : "border-line"}`}
        >
          Custom upload
        </button>
        {templates.map((template) => (
          <button
            key={template._id}
            type="button"
            onClick={() => onSelect(template)}
            className={`overflow-hidden border ${selectedId === template._id ? "border-ink" : "border-line"}`}
          >
            {template.previewImage ? (
              <img src={template.previewImage} alt={template.name} className="aspect-square w-full object-cover" />
            ) : (
              <span className="flex aspect-square items-center justify-center px-1 text-[10px]">{template.name}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
