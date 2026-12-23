'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import type { CustomSpec, CustomizationChoice, CustomizationModule, Language, PrintOption, Product, UploadedFile } from '@/types';
import { customizeText } from '@/i18n/customize';
import { pickLocalized } from '@/utils/productDisplay';
import { DESIGN_FILE_ACCEPT, MAX_DESIGN_FILES, uploadDesignFiles } from '@/utils/designUpload';
import { estimateExtra } from '@/utils/customSpec';

const OTHER = '__other';

interface CustomizationPanelProps {
  product: Product;
  language: Language;
  modules: CustomizationModule[];
  printOptions: PrintOption[];
  spec: CustomSpec;
  onChange: (spec: CustomSpec) => void;
  /** The buyer may see prices (estimates are hidden otherwise). */
  priced: boolean;
  format: (value: number) => string;
  /** A template is chosen in the 2D designer. */
  templateChosen: boolean;
  /** Problem that blocks adding the line, shown after a try. */
  problem?: string | null;
}

/** The modules the admin opened on this product, one block each. */
export function CustomizationPanel({
  product,
  language,
  modules,
  printOptions,
  spec,
  onChange,
  priced,
  format,
  templateChosen,
  problem,
}: CustomizationPanelProps) {
  const copy = customizeText(language);
  const id = useId();
  const on = new Set(modules);
  const rules = product.customization;
  const label = (text?: Partial<Record<Language, string>>, fallback = '') => pickLocalized(text, language) || fallback;
  const set = (patch: Partial<CustomSpec>) => onChange({ ...spec, ...patch });
  const extra = estimateExtra(product, printOptions, spec);
  const min = rules?.sizeLimits?.minCm ?? null;
  const max = rules?.sizeLimits?.maxCm ?? null;
  const sizeHint =
    min != null && max != null
      ? copy.sizeRange.replace('{min}', String(min)).replace('{max}', String(max))
      : min != null
        ? copy.sizeFrom.replace('{min}', String(min))
        : max != null
          ? copy.sizeUpTo.replace('{max}', String(max))
          : '';
  const parts = (rules?.parts ?? []).filter((part) => part.choices.length);

  return (
    <div className='space-y-5 rounded-2xl border border-line p-4'>
      <div>
        <p className='font-medium text-ink'>{copy.title}</p>
        <p className='mt-1 text-sm leading-6 text-ink-muted'>{copy.intro}</p>
      </div>

      {on.has('size') && (
        <Block title={copy.modules.size} hint={sizeHint}>
          <div className='grid grid-cols-3 gap-2'>
            {(['length', 'width', 'height'] as const).map((side) => (
              <label key={side} className='block text-xs text-ink-muted'>
                {copy[side]} ({copy.cm})
                <input
                  type='number'
                  inputMode='decimal'
                  min={min ?? 0}
                  max={max ?? 1000}
                  step='0.1'
                  value={spec.size?.[side] ?? ''}
                  onChange={(event) => {
                    const value = event.target.value === '' ? undefined : Number(event.target.value);
                    set({ size: { ...spec.size, [side]: value } });
                  }}
                  className='mt-1 w-full rounded-xl border border-line bg-transparent px-3 py-2 text-sm text-ink outline-none focus:border-ink'
                />
              </label>
            ))}
          </div>
          <TextInput
            label={copy.sizeNote}
            value={spec.size?.note ?? ''}
            onChange={(note) => set({ size: { ...spec.size, note: note || undefined } })}
          />
        </Block>
      )}

      {on.has('colour') && (
        <ChoiceBlock
          name={`${id}-colour`}
          title={copy.modules.colour}
          choices={rules?.colours ?? []}
          value={spec.colour}
          onChange={(colour) => set({ colour })}
          otherPlaceholder={copy.ownColourPlaceholder}
          language={language}
          priced={priced}
          format={format}
          swatches
        />
      )}

      {on.has('material') && (
        <ChoiceBlock
          name={`${id}-material`}
          title={copy.modules.material}
          choices={rules?.materials ?? []}
          value={spec.material}
          onChange={(material) => set({ material })}
          otherPlaceholder={copy.otherPlaceholder}
          language={language}
          priced={priced}
          format={format}
        />
      )}

      {on.has('parts') && parts.length > 0 && (
        <Block title={copy.modules.parts}>
          <div className='space-y-3'>
            {parts.map((part) => {
              const current = spec.parts?.find((item) => item.part === part.key);
              const selectValue = current?.other !== undefined ? OTHER : current?.choice ?? '';
              const update = (next: { choice?: string; other?: string } | null) => {
                const rest = (spec.parts ?? []).filter((item) => item.part !== part.key);
                const chosen = next?.choice ? part.choices.find((choice) => choice.key === next.choice) : undefined;
                set({
                  parts: next
                    ? [...rest, { part: part.key, partLabel: part.label, choice: next.choice, label: chosen?.label, other: next.other }]
                    : rest,
                });
              };
              return (
                <div key={part.key} className='space-y-2'>
                  <label className='block text-sm text-ink'>
                    {label(part.label, part.key)}
                    <select
                      value={selectValue}
                      onChange={(event) => {
                        const value = event.target.value;
                        if (!value) update(null);
                        else if (value === OTHER) update({ other: '' });
                        else update({ choice: value });
                      }}
                      className='mt-1 w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-ink'
                    >
                      <option value=''>{copy.standard}</option>
                      {part.choices.map((choice) => (
                        <option key={choice.key} value={choice.key}>
                          {label(choice.label, choice.key)}
                          {priced && choice.extraPrice ? ` (+${format(choice.extraPrice)})` : ''}
                        </option>
                      ))}
                      <option value={OTHER}>{copy.other}</option>
                    </select>
                  </label>
                  {selectValue === OTHER && (
                    <TextInput
                      label={copy.otherPlaceholder}
                      hideLabel
                      value={current?.other ?? ''}
                      onChange={(other) => update({ other })}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </Block>
      )}

      {on.has('print') && (
        <Block title={copy.modules.print} hint={copy.mockupHint}>
          <label className='block text-sm text-ink'>
            {copy.printMethod}
            <select
              value={spec.print?.method ?? ''}
              onChange={(event) => {
                const method = event.target.value;
                if (!method) {
                  set({ print: undefined });
                  return;
                }
                const option = printOptions.find((item) => item.key === method);
                set({ print: { ...spec.print, method, label: option?.label, other: method === 'other' ? spec.print?.other ?? '' : undefined } });
              }}
              className='mt-1 w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-ink'
            >
              <option value=''>{copy.noPrint}</option>
              {printOptions.map((option) => (
                <option key={option.key} value={option.key}>
                  {label(option.label, option.key)}
                  {priced && option.extraPrice ? ` (+${format(option.extraPrice)})` : ''}
                </option>
              ))}
              <option value='other'>{copy.other}</option>
            </select>
          </label>
          {spec.print?.method === 'other' && (
            <TextInput
              label={copy.printOtherPlaceholder}
              hideLabel
              value={spec.print.other ?? ''}
              onChange={(other) => set({ print: { ...spec.print!, other } })}
            />
          )}
          {spec.print && (
            <>
              <FilePicker
                label={copy.logo}
                language={language}
                files={spec.print.logo ? [spec.print.logo] : []}
                max={1}
                onChange={(files) => set({ print: { ...spec.print!, logo: files[0] } })}
              />
              <p className='text-xs text-ink-muted'>
                {copy.mockup}: {spec.print.mockupUrl ? copy.mockupAttached : copy.mockupHint}
              </p>
            </>
          )}
        </Block>
      )}

      {on.has('template') && (
        <Block title={copy.modules.template}>
          <p className='text-sm text-ink-muted'>{templateChosen ? copy.templateChosen : copy.templateHint}</p>
        </Block>
      )}

      {on.has('attachment') && (
        <Block title={copy.modules.attachment} hint={copy.attachHint}>
          <FilePicker
            label={copy.addFiles}
            language={language}
            files={spec.attachments ?? []}
            max={MAX_DESIGN_FILES}
            onChange={(attachments) => set({ attachments: attachments.length ? attachments : undefined })}
          />
        </Block>
      )}

      {on.has('requirement') && (
        <Block title={copy.modules.requirement}>
          <textarea
            rows={4}
            maxLength={2000}
            dir='auto'
            aria-label={copy.modules.requirement}
            placeholder={copy.requirementPlaceholder}
            value={spec.requirement ?? ''}
            onChange={(event) => set({ requirement: event.target.value || undefined })}
            className='w-full rounded-xl border border-line bg-transparent px-3 py-2 text-sm leading-6 outline-none focus:border-ink'
          />
        </Block>
      )}

      {on.has('proposal') && (
        <Block title={`${copy.modules.proposal} (EUR)`} hint={copy.proposalHint}>
          <input
            type='number'
            inputMode='decimal'
            min='0'
            step='0.01'
            aria-label={`${copy.modules.proposal} (EUR)`}
            value={spec.proposalPrice ?? ''}
            onChange={(event) => set({ proposalPrice: event.target.value === '' ? undefined : Number(event.target.value) })}
            className='w-40 rounded-xl border border-line bg-transparent px-3 py-2 text-sm outline-none focus:border-ink'
          />
        </Block>
      )}

      {priced && (
        <p className='rounded-xl bg-sand/60 px-3 py-2 text-sm text-ink' aria-live='polite'>
          {extra == null ? copy.onRequest : extra > 0 ? copy.estimate.replace('{price}', format(extra)) : copy.addedSeparately}
        </p>
      )}
      {problem && (
        <p role='alert' className='text-sm text-red-700'>
          {problem}
        </p>
      )}
    </div>
  );
}

function Block({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className='space-y-2 border-t border-line pt-4'>
      <legend className='text-xs uppercase tracking-[0.16em] text-ink-muted'>{title}</legend>
      {hint ? <p className='text-xs leading-5 text-ink-muted'>{hint}</p> : null}
      {children}
    </fieldset>
  );
}

function TextInput({ label, value, onChange, hideLabel = false }: { label: string; value: string; onChange: (value: string) => void; hideLabel?: boolean }) {
  return (
    <label className='block text-xs text-ink-muted'>
      <span className={hideLabel ? 'sr-only' : ''}>{label}</span>
      <input
        type='text'
        dir='auto'
        maxLength={200}
        value={value}
        placeholder={hideLabel ? label : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={`${hideLabel ? '' : 'mt-1 '}w-full rounded-xl border border-line bg-transparent px-3 py-2 text-sm text-ink outline-none focus:border-ink`}
      />
    </label>
  );
}

function ChoiceBlock({
  name,
  title,
  choices,
  value,
  onChange,
  otherPlaceholder,
  language,
  priced,
  format,
  swatches = false,
}: {
  name: string;
  title: string;
  choices: CustomizationChoice[];
  value?: { key?: string; other?: string };
  onChange: (value: { key?: string; label?: Partial<Record<Language, string>>; hex?: string; other?: string } | undefined) => void;
  otherPlaceholder: string;
  language: Language;
  priced: boolean;
  format: (value: number) => string;
  swatches?: boolean;
}) {
  const copy = customizeText(language);
  const isOther = value?.other !== undefined;
  const option = (selected: boolean) =>
    `flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink ${
      selected ? 'border-ink bg-ink text-canvas' : 'border-line text-ink hover:border-ink/40'
    }`;
  return (
    <Block title={title}>
      <div className='flex flex-wrap gap-2'>
        <label className={option(!value)}>
          <input type='radio' name={name} className='sr-only' checked={!value} onChange={() => onChange(undefined)} />
          {copy.standard}
        </label>
        {choices.map((choice) => {
          const selected = value?.key === choice.key && !isOther;
          return (
            <label key={choice.key} className={option(selected)}>
              <input
                type='radio'
                name={name}
                className='sr-only'
                checked={selected}
                onChange={() => onChange({ key: choice.key, label: choice.label, hex: swatches ? choice.hex : undefined })}
              />
              {swatches && choice.hex ? (
                <span aria-hidden className='h-3.5 w-3.5 rounded-full border border-line' style={{ backgroundColor: choice.hex }} />
              ) : null}
              {pickLocalized(choice.label, language) || choice.key}
              {priced && choice.extraPrice ? <span className='opacity-70'>+{format(choice.extraPrice)}</span> : null}
            </label>
          );
        })}
        <label className={option(isOther)}>
          <input type='radio' name={name} className='sr-only' checked={isOther} onChange={() => onChange({ other: '' })} />
          {copy.other}
        </label>
      </div>
      {isOther && <TextInput label={otherPlaceholder} hideLabel value={value?.other ?? ''} onChange={(other) => onChange({ other })} />}
    </Block>
  );
}

function FilePicker({
  label,
  language,
  files,
  max,
  onChange,
}: {
  label: string;
  language: Language;
  files: UploadedFile[];
  max: number;
  onChange: (files: UploadedFile[]) => void;
}) {
  const copy = customizeText(language);
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (list: FileList | null) => {
    const chosen = Array.from(list ?? []);
    if (!chosen.length) return;
    setError(null);
    const room = max === 1 ? 1 : max - files.length;
    if (room <= 0 || (max > 1 && chosen.length > room)) {
      setError(copy.tooManyFiles);
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadDesignFiles(chosen.slice(0, room));
      onChange(max === 1 ? uploaded.slice(0, 1) : [...files, ...uploaded]);
    } catch {
      setError(copy.uploadFailed);
    } finally {
      setUploading(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div className='space-y-2'>
      {files.length > 0 && (
        <ul className='space-y-1'>
          {files.map((file, index) => (
            <li key={`${file.url}-${index}`} className='flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-sm'>
              <span className='min-w-0 truncate'>{file.name || `${label} ${index + 1}`}</span>
              <button
                type='button'
                onClick={() => onChange(files.filter((_, position) => position !== index))}
                className='shrink-0 text-xs uppercase tracking-[0.14em] text-ink-muted hover:text-ink'
              >
                {copy.remove}
              </button>
            </li>
          ))}
        </ul>
      )}
      {(max === 1 || files.length < max) && (
        <label className='inline-flex cursor-pointer items-center gap-2 rounded-full border border-ink px-4 py-2 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink text-xs font-semibold uppercase tracking-[0.14em] text-ink transition hover:bg-ink hover:text-canvas'>
          {uploading ? copy.uploading : max === 1 && files.length ? copy.replace : max === 1 ? `${copy.upload}: ${label}` : label}
          <input
            ref={input}
            type='file'
            className='sr-only'
            accept={DESIGN_FILE_ACCEPT}
            multiple={max > 1}
            disabled={uploading}
            onChange={(event) => void pick(event.target.files)}
          />
        </label>
      )}
      {error && (
        <p role='alert' className='text-sm text-red-700'>
          {error}
        </p>
      )}
    </div>
  );
}
