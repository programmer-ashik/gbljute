import type { CustomizationModule, CustomizationPreset, ProductCustomization } from '@/types';
import { emptyLabel, rowError, toChoice, toChoiceRow, withKeys, type ChoiceRow, type RowLabel } from './choiceRows';

export const MODULES: Array<{ key: CustomizationModule; label: string; description: string }> = [
  { key: 'size', label: 'Size', description: 'Buyer enters their own size in cm' },
  { key: 'colour', label: 'Colour', description: 'Pick from your colours, or name their own' },
  { key: 'material', label: 'Material / finish', description: 'Pick from your materials, or name their own' },
  { key: 'parts', label: 'Parts', description: 'Handles, lining and zipper' },
  { key: 'print', label: 'Print / logo', description: 'Print method, sides, logo file and 2D mockup' },
  { key: 'template', label: 'Template', description: 'Start from one of your design templates' },
  { key: 'attachment', label: 'Attachment', description: 'Upload their own design or a photo' },
  { key: 'requirement', label: 'Requirement text', description: 'Describe anything else they need' },
  { key: 'proposal', label: 'Target price', description: 'Suggest the unit price they hope for' },
];

const ALL = MODULES.map((item) => item.key);

export const PRESETS: Array<{ key: CustomizationPreset; label: string; description: string; modules: CustomizationModule[] }> = [
  { key: 'jute-bag', label: 'Jute bag', description: 'Every module', modules: ALL },
  { key: 'seagrass', label: 'Seagrass', description: 'Colour, requirement text, target price', modules: ['colour', 'requirement', 'proposal'] },
  { key: 'jute-rug', label: 'Jute rug', description: 'Size, colour, attachment, requirement text, target price', modules: ['size', 'colour', 'attachment', 'requirement', 'proposal'] },
  { key: 'custom', label: 'Choose modules', description: 'Tick the modules one by one', modules: [] },
];

export const PARTS = [
  { key: 'handles', label: { en: 'Handles', es: 'Asas', nl: 'Hengsels', de: 'Henkel', ar: 'المقابض' } },
  { key: 'lining', label: { en: 'Lining', es: 'Forro', nl: 'Voering', de: 'Futter', ar: 'البطانة' } },
  { key: 'zipper', label: { en: 'Zipper', es: 'Cremallera', nl: 'Rits', de: 'Reißverschluss', ar: 'السحاب' } },
] as const;
export type PartKey = (typeof PARTS)[number]['key'];

export interface ModulesFormValue {
  preset: CustomizationPreset;
  /** Ticked modules; used when the preset is "custom". */
  modules: CustomizationModule[];
  colours: ChoiceRow[];
  materials: ChoiceRow[];
  parts: Record<PartKey, ChoiceRow[]>;
  printOptionKeys: string[];
  sizeMin: string;
  sizeMax: string;
  estimateEnabled: boolean;
}

export const activeModules = (value: ModulesFormValue): CustomizationModule[] =>
  value.preset === 'custom' ? ALL.filter((key) => value.modules.includes(key)) : PRESETS.find((p) => p.key === value.preset)!.modules;

export function modulesFromProduct(customization?: Partial<ProductCustomization>): ModulesFormValue {
  const savedModules = (customization?.modules ?? []).filter((key) => ALL.includes(key));
  // Products saved before modules existed offer print only; show them as "custom: print".
  const preset: CustomizationPreset = customization?.preset && customization.preset !== 'custom' ? customization.preset : 'custom';
  const parts = Object.fromEntries(PARTS.map((part) => [part.key, [] as ChoiceRow[]])) as Record<PartKey, ChoiceRow[]>;
  for (const part of customization?.parts ?? []) {
    if (part.key in parts) parts[part.key as PartKey] = part.choices.map(toChoiceRow);
  }
  return {
    preset,
    modules: preset === 'custom' ? (savedModules.length ? savedModules : ['print']) : savedModules,
    colours: (customization?.colours ?? []).map(toChoiceRow),
    materials: (customization?.materials ?? []).map(toChoiceRow),
    parts,
    printOptionKeys: customization?.printOptionKeys ?? [],
    sizeMin: customization?.sizeLimits?.minCm == null ? '' : String(customization.sizeLimits.minCm),
    sizeMax: customization?.sizeLimits?.maxCm == null ? '' : String(customization.sizeLimits.maxCm),
    estimateEnabled: customization?.estimateEnabled ?? false,
  };
}

const cm = (value: string): number | null => (value.trim() === '' ? null : Number(value));

/** Problems that block saving, in reading order. Only checked for modules that are switched on. */
export function modulesErrors(value: ModulesFormValue): string[] {
  const on = new Set(activeModules(value));
  const errors: string[] = [];
  if (on.size === 0) errors.push('Choose at least one module, or turn customization off');
  if (on.has('size')) {
    const min = cm(value.sizeMin);
    const max = cm(value.sizeMax);
    if ((min != null && !(min >= 0 && min <= 1000)) || (max != null && !(max > 0 && max <= 1000))) {
      errors.push('Size limits must be between 0 and 1000 cm');
    } else if (min != null && max != null && min > max) {
      errors.push('The smallest size is larger than the largest');
    }
  }
  const lists: Array<[boolean, ChoiceRow[], boolean, string]> = [
    [on.has('colour'), value.colours, true, 'colours'],
    [on.has('material'), value.materials, false, 'materials'],
    ...PARTS.map((part) => [on.has('parts'), value.parts[part.key], false, part.label.en.toLowerCase()] as [boolean, ChoiceRow[], boolean, string]),
  ];
  for (const [enabled, rows, withHex, name] of lists) {
    if (enabled && rows.some((row) => rowError(row, withHex))) errors.push(`Check the ${name}`);
  }
  return errors;
}

export function modulesToPayload(value: ModulesFormValue): Partial<ProductCustomization> {
  const choices = (rows: ChoiceRow[], withHex = false) => withKeys(rows).map((row) => toChoice(row, withHex));
  return {
    preset: value.preset,
    modules: activeModules(value),
    colours: choices(value.colours, true),
    materials: choices(value.materials),
    parts: PARTS.filter((part) => value.parts[part.key].length).map((part) => ({
      key: part.key,
      label: { ...part.label },
      choices: choices(value.parts[part.key]),
    })),
    printOptionKeys: value.printOptionKeys,
    sizeLimits: { minCm: cm(value.sizeMin), maxCm: cm(value.sizeMax) },
    estimateEnabled: value.estimateEnabled,
  };
}

export type { ChoiceRow, RowLabel };
export { emptyLabel };
