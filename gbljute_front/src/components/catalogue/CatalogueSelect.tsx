'use client';

import { useEffect, useState } from 'react';
import { MotionListbox, type MotionListboxOption } from '@/components/ui/MotionListbox';

export function CatalogueSelect({
  name,
  label,
  initialValue,
  options,
  className = '',
  labelClassName = '',
  onChange,
}: {
  name: string;
  label: string;
  initialValue: string;
  options: MotionListboxOption[];
  className?: string;
  labelClassName?: string;
  onChange?: (value: string) => void;
}) {
  const [value, setValue] = useState(initialValue);
  useEffect(() => setValue(initialValue), [initialValue]);
  const choices = options.some(option => option.value === value)
    ? options
    : [{ value, label: value }, ...options];

  return <div className={className}>
    <span className={`mb-1 block text-sm ${labelClassName}`}>{label}</span>
    <input type="hidden" name={name} value={value} />
    <MotionListbox
      value={value}
      onChange={(next) => { setValue(next); onChange?.(next); }}
      options={choices}
      aria-label={label}
    />
  </div>;
}
