import type { CustomSpec, CustomizationModule, Language, PrintOption, Product } from '@/types';
import { pickLocalized } from '@/utils/productDisplay';
import { customizeText } from '@/i18n/customize';

export const ALL_MODULES: CustomizationModule[] = [
  'size', 'colour', 'material', 'parts', 'print', 'template', 'attachment', 'requirement', 'proposal',
];

const PRESET_MODULES: Record<string, CustomizationModule[]> = {
  'jute-bag': ALL_MODULES,
  seagrass: ['colour', 'requirement', 'proposal'],
  'jute-rug': ['size', 'colour', 'attachment', 'requirement', 'proposal'],
};

/** The modules this product opens to buyers (same rule as the server). */
export function productModules(product: Pick<Product, 'isCustomizable' | 'customization'>): CustomizationModule[] {
  const customization = product.customization;
  if (!(product.isCustomizable ?? customization?.enabled)) return [];
  const preset = customization?.preset;
  if (preset && preset !== 'custom' && PRESET_MODULES[preset]) return PRESET_MODULES[preset];
  const ticked = (customization?.modules ?? []).filter((key) => ALL_MODULES.includes(key));
  return ticked.length ? ALL_MODULES.filter((key) => ticked.includes(key)) : ['print'];
}

/** Print methods this product allows, from the shared list. */
export function productPrintOptions(product: Pick<Product, 'customization'>, options: PrintOption[] = []): PrintOption[] {
  const allowed = product.customization?.printOptionKeys ?? [];
  return allowed.length ? options.filter((option) => allowed.includes(option.key)) : options;
}

/** Drops empty parts so an untouched panel sends nothing. */
export function cleanSpec(spec: CustomSpec): CustomSpec {
  const out: CustomSpec = {};
  const size = spec.size;
  if (size && (size.length || size.width || size.height)) out.size = size;
  if (spec.colour && (spec.colour.key || spec.colour.other?.trim())) out.colour = spec.colour;
  if (spec.material && (spec.material.key || spec.material.other?.trim())) out.material = spec.material;
  const parts = (spec.parts ?? []).filter((part) => part.choice || part.other?.trim());
  if (parts.length) out.parts = parts;
  if (spec.print?.method) out.print = spec.print;
  if (spec.template?.id) out.template = spec.template;
  if (spec.attachments?.length) out.attachments = spec.attachments;
  if (spec.requirement?.trim()) out.requirement = spec.requirement.trim();
  if (spec.proposalPrice != null && Number.isFinite(spec.proposalPrice)) out.proposalPrice = spec.proposalPrice;
  return out;
}

export function usedModules(spec: CustomSpec): CustomizationModule[] {
  const used = new Set<CustomizationModule>();
  if (spec.size) used.add('size');
  if (spec.colour) used.add('colour');
  if (spec.material) used.add('material');
  if (spec.parts?.length) used.add('parts');
  if (spec.print) used.add('print');
  if (spec.template) used.add('template');
  if (spec.attachments?.length) used.add('attachment');
  if (spec.requirement) used.add('requirement');
  if (spec.proposalPrice != null) used.add('proposal');
  return ALL_MODULES.filter((key) => used.has(key));
}

/**
 * Extra price per unit from the admin's rules, or null when the team prices the line
 * (the same rule as the server, which has the final word). 0 when nothing priced was chosen.
 */
export function estimateExtra(product: Product, printOptions: PrintOption[], spec: CustomSpec): number | null {
  const modules = usedModules(spec).filter((key) => key !== 'proposal');
  if (!modules.length) return 0;
  const rules = product.customization;
  if (!rules?.estimateEnabled) return null;
  if (spec.size || spec.attachments?.length || spec.requirement) return null;
  let extra = 0;
  const add = (value: number | null | undefined) => {
    if (value == null) return false;
    extra += value;
    return true;
  };
  if (spec.colour) {
    const choice = spec.colour.other ? undefined : rules.colours?.find((item) => item.key === spec.colour?.key);
    if (!choice || !add(choice.extraPrice)) return null;
  }
  if (spec.material) {
    const choice = spec.material.other ? undefined : rules.materials?.find((item) => item.key === spec.material?.key);
    if (!choice || !add(choice.extraPrice)) return null;
  }
  for (const part of spec.parts ?? []) {
    const choice = part.other ? undefined : rules.parts?.find((item) => item.key === part.part)?.choices.find((item) => item.key === part.choice);
    if (!choice || !add(choice.extraPrice)) return null;
  }
  if (spec.print) {
    if (spec.print.method === 'other') return null;
    const option = printOptions.find((item) => item.key === spec.print?.method);
    if (!option || !add(option.extraPrice)) return null;
  }
  return Math.round(extra * 100) / 100;
}

/** A reason the line cannot be added yet, in the current language, or null. */
export function specProblem(product: Product, spec: CustomSpec, language: Language): string | null {
  const copy = customizeText(language);
  const min = product.customization?.sizeLimits?.minCm ?? 0;
  const max = product.customization?.sizeLimits?.maxCm ?? 1000;
  for (const value of [spec.size?.length, spec.size?.width, spec.size?.height]) {
    if (value != null && (!(value > 0) || value < min || value > max)) return copy.sizeInvalid;
  }
  if (spec.print?.method === 'other' && !spec.print.other?.trim()) return copy.printOtherMissing;
  return null;
}

/** Stable text for a set-up, so two different customizations of one product stay two lines. */
export function specKey(spec?: CustomSpec): string {
  if (!spec) return '';
  const sorted = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(sorted);
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value as Record<string, unknown>)
          .filter(([key, item]) => item !== undefined && item !== '' && key !== 'label' && key !== 'partLabel' && key !== 'name')
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, item]) => [key, sorted(item)]),
      );
    }
    return value;
  };
  const text = JSON.stringify(sorted(spec));
  // Short hash keeps line keys readable in storage.
  let hash = 5381;
  for (let index = 0; index < text.length; index += 1) hash = ((hash << 5) + hash + text.charCodeAt(index)) >>> 0;
  return text === '{}' ? '' : hash.toString(36);
}

/** "Colour: Natural · Print: Screen print (front) · 2 files", in the current language. */
export function specSummary(spec: CustomSpec | undefined, language: Language): string {
  if (!spec) return '';
  const copy = customizeText(language);
  const label = (text?: Partial<Record<Language, string>>, fallback = '') => pickLocalized(text, language) || fallback;
  const parts: string[] = [];
  if (spec.size) {
    const dims = [spec.size.length, spec.size.width, spec.size.height].filter((value) => value != null);
    if (dims.length) parts.push(`${copy.modules.size}: ${dims.join(' × ')} ${copy.cm}`);
  }
  if (spec.colour) parts.push(`${copy.modules.colour}: ${spec.colour.other || label(spec.colour.label, spec.colour.key)}`);
  if (spec.material) parts.push(`${copy.modules.material}: ${spec.material.other || label(spec.material.label, spec.material.key)}`);
  for (const part of spec.parts ?? []) {
    parts.push(`${label(part.partLabel, part.part)}: ${part.other || label(part.label, part.choice)}`);
  }
  if (spec.print) {
    const method = spec.print.method === 'other' ? spec.print.other ?? copy.other : label(spec.print.label, spec.print.method);
    parts.push(`${copy.modules.print}: ${method}`);
  }
  if (spec.template) parts.push(copy.modules.template);
  if (spec.attachments?.length) parts.push(`${copy.modules.attachment}: ${spec.attachments.length}`);
  if (spec.requirement) parts.push(copy.modules.requirement);
  return parts.join(' · ');
}
