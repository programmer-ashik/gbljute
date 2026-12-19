import {
  CUSTOMIZATION_MODULES,
  CUSTOM_SPEC_LIMITS,
  PRESET_MODULES,
  type CustomizationModule,
} from "../constants/customization.js";
import { env } from "../config/env.js";
import { ApiError } from "./api-error.js";
import { roundMoney, type CustomizationChoice, type CustomizationOptions } from "./pricing.js";

type Label = { en: string; es?: string; nl?: string; de?: string; ar?: string };

export interface PrintOptionRule {
  key: string;
  label: Label;
  extraPrice?: number | null;
  active?: boolean;
}

export interface CustomFile {
  url: string;
  name?: string;
}

/** What a buyer sends for one quote line. */
export interface CustomSpecInput {
  size?: { length?: number; width?: number; height?: number; note?: string };
  colour?: { key?: string; other?: string };
  material?: { key?: string; other?: string };
  parts?: Array<{ part: string; choice?: string; other?: string }>;
  print?: { method: string; other?: string; sides?: string[]; logo?: CustomFile; mockupUrl?: string };
  template?: { id: string; previewUrl?: string };
  attachments?: CustomFile[];
  requirement?: string;
  proposalPrice?: number;
}

/** What is stored on the quote line: the buyer's choices plus a snapshot of their labels. */
export interface CustomSpec {
  size?: { length?: number; width?: number; height?: number; note?: string };
  colour?: { key?: string; label?: Label; hex?: string; other?: string };
  material?: { key?: string; label?: Label; other?: string };
  parts?: Array<{ part: string; partLabel?: Label; choice?: string; label?: Label; other?: string }>;
  print?: { method: string; label?: Label; other?: string; sides: string[]; logo?: CustomFile; mockupUrl?: string };
  template?: { id: string; previewUrl?: string };
  attachments?: CustomFile[];
  requirement?: string;
  proposalPrice?: number;
}

export interface NormalizedCustomization {
  spec: CustomSpec;
  /** Modules the buyer used, in a fixed order (shown to staff as badges). */
  modules: CustomizationModule[];
  /** True when something other than a target price was customized. */
  customized: boolean;
  /** Extra per unit from the admin's price rules; null when any choice has no rule. */
  extraPerUnit: number | null;
  /** Print or template chosen: the product's branded surcharge and side prices apply. */
  branded: boolean;
}

const invalid = (message: string) => new ApiError(400, message, "CUSTOMIZATION_INVALID");

/** The modules a product opens to buyers. Products saved before modules existed keep print only. */
export function effectiveModules(product: {
  isCustomizable?: boolean;
  customization?: Partial<CustomizationOptions> | null;
}): CustomizationModule[] {
  const customization = product.customization;
  // Raw database reads skip the model's defaults: older products only have customization.enabled.
  if (!(product.isCustomizable ?? customization?.enabled)) return [];
  const preset = customization?.preset;
  if (preset && preset !== "custom" && preset in PRESET_MODULES) {
    return [...PRESET_MODULES[preset as keyof typeof PRESET_MODULES]];
  }
  const ticked = (customization?.modules ?? []).filter((key): key is CustomizationModule =>
    (CUSTOMIZATION_MODULES as readonly string[]).includes(key),
  );
  if (ticked.length) return CUSTOMIZATION_MODULES.filter((key) => ticked.includes(key));
  return ["print"];
}

/** Files must be ones our own upload service stored (no links to other sites). */
export function isOwnUploadUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com") return false;
  const cloud = env.CLOUDINARY_CLOUD_NAME?.trim();
  return cloud ? url.pathname.startsWith(`/${cloud}/`) : false;
}

const cleanText = (value: string | undefined, max: number): string | undefined => {
  // eslint-disable-next-line no-control-regex
  const text = value?.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  return text ? text.slice(0, max) : undefined;
};

const cleanFile = (file: CustomFile | undefined, what: string): CustomFile | undefined => {
  if (!file?.url) return undefined;
  if (!isOwnUploadUrl(file.url)) throw invalid(`${what} must be uploaded through the website`);
  return { url: file.url, name: cleanText(file.name, 200) };
};

const pickChoice = (
  choices: CustomizationChoice[] | undefined,
  key: string | undefined,
  what: string,
): CustomizationChoice | undefined => {
  if (!key) return undefined;
  const choice = choices?.find((item) => item.key === key);
  if (!choice) throw invalid(`${what} "${key}" is not offered on this product`);
  return choice;
};

/**
 * Checks a buyer's customization against what the product and the shared print list allow,
 * and works out the extra price from the admin's rules. Returns null when nothing was customized.
 */
export function normalizeCustomSpec(
  product: { isCustomizable?: boolean; customization?: Partial<CustomizationOptions> | null },
  printOptions: PrintOptionRule[],
  input: CustomSpecInput | undefined | null,
): NormalizedCustomization | null {
  if (!input) return null;
  const allowed = new Set(effectiveModules(product));
  const rules = product.customization ?? {};
  const used = new Set<CustomizationModule>();
  const spec: CustomSpec = {};
  let extra = 0;
  let priced = true;
  let branded = false;

  const need = (module: CustomizationModule) => {
    if (!allowed.has(module)) throw invalid(`This product does not offer "${module}" customization`);
    used.add(module);
  };
  const addPrice = (value: number | null | undefined) => {
    if (value == null) priced = false;
    else extra += value;
  };

  if (input.size && (input.size.length || input.size.width || input.size.height)) {
    need("size");
    const { minCm, maxCm } = rules.sizeLimits ?? {};
    const size: CustomSpec["size"] = {};
    for (const side of ["length", "width", "height"] as const) {
      const value = input.size[side];
      if (value == null) continue;
      if (!(value > 0) || value > CUSTOM_SPEC_LIMITS.dimensionCm) throw invalid("Enter each size in centimetres");
      if (minCm != null && value < minCm) throw invalid(`The smallest size offered is ${minCm} cm`);
      if (maxCm != null && value > maxCm) throw invalid(`The largest size offered is ${maxCm} cm`);
      size[side] = Math.round(value * 10) / 10;
    }
    size.note = cleanText(input.size.note, CUSTOM_SPEC_LIMITS.other);
    spec.size = size;
    priced = false; // A buyer's own size always needs a price from the team.
  }

  if (input.colour && (input.colour.key || input.colour.other)) {
    need("colour");
    const other = cleanText(input.colour.other, CUSTOM_SPEC_LIMITS.other);
    const choice = other ? undefined : pickChoice(rules.colours, input.colour.key, "Colour");
    spec.colour = choice ? { key: choice.key, label: choice.label, hex: choice.hex || undefined } : { other };
    if (choice) addPrice(choice.extraPrice);
    else priced = false;
  }

  if (input.material && (input.material.key || input.material.other)) {
    need("material");
    const other = cleanText(input.material.other, CUSTOM_SPEC_LIMITS.other);
    const choice = other ? undefined : pickChoice(rules.materials, input.material.key, "Material");
    spec.material = choice ? { key: choice.key, label: choice.label } : { other };
    if (choice) addPrice(choice.extraPrice);
    else priced = false;
  }

  const parts = (input.parts ?? []).filter((part) => part.choice || part.other);
  if (parts.length) {
    need("parts");
    const seen = new Set<string>();
    spec.parts = parts.map((part) => {
      const option = rules.parts?.find((item) => item.key === part.part);
      if (!option) throw invalid(`Part "${part.part}" is not offered on this product`);
      if (seen.has(option.key)) throw invalid(`Part "${part.part}" was chosen twice`);
      seen.add(option.key);
      const other = cleanText(part.other, CUSTOM_SPEC_LIMITS.other);
      const choice = other ? undefined : pickChoice(option.choices, part.choice, option.label?.en || option.key);
      if (choice) addPrice(choice.extraPrice);
      else priced = false;
      return choice
        ? { part: option.key, partLabel: option.label, choice: choice.key, label: choice.label }
        : { part: option.key, partLabel: option.label, other };
    });
  }

  if (input.print?.method) {
    need("print");
    branded = true;
    const sides = [...new Set(input.print.sides ?? [])];
    const sideKeys = new Set((rules.sides ?? []).map((side) => side.key));
    for (const side of sides) if (!sideKeys.has(side)) throw invalid(`Print side "${side}" is not offered`);
    const logo = cleanFile(input.print.logo, "The logo");
    const mockupUrl = input.print.mockupUrl ? cleanFile({ url: input.print.mockupUrl }, "The mockup")?.url : undefined;
    if (input.print.method === "other") {
      const other = cleanText(input.print.other, CUSTOM_SPEC_LIMITS.other);
      if (!other) throw invalid("Describe the print or finish you need");
      spec.print = { method: "other", other, sides, logo, mockupUrl };
      priced = false;
    } else {
      const allowedKeys = rules.printOptionKeys ?? [];
      const option = printOptions.find(
        (item) => item.key === input.print!.method && item.active !== false && (!allowedKeys.length || allowedKeys.includes(item.key)),
      );
      if (!option) throw invalid(`Print or finish "${input.print.method}" is not offered on this product`);
      spec.print = { method: option.key, label: option.label, sides, logo, mockupUrl };
      addPrice(option.extraPrice);
    }
  }

  if (input.template?.id) {
    need("template");
    branded = true;
    const previewUrl = input.template.previewUrl
      ? cleanFile({ url: input.template.previewUrl }, "The design preview")?.url
      : undefined;
    spec.template = { id: input.template.id, previewUrl };
  }

  const attachments = input.attachments ?? [];
  if (attachments.length) {
    need("attachment");
    if (attachments.length > CUSTOM_SPEC_LIMITS.attachments) {
      throw invalid(`Attach up to ${CUSTOM_SPEC_LIMITS.attachments} files`);
    }
    spec.attachments = attachments.map((file) => cleanFile(file, "Each attachment")!).filter(Boolean);
    priced = false; // An own design or photo is reviewed and priced by the team.
  }

  const requirement = cleanText(input.requirement, CUSTOM_SPEC_LIMITS.text);
  if (requirement) {
    need("requirement");
    spec.requirement = requirement;
    priced = false; // Free text can ask for anything, so the team prices it.
  }

  if (input.proposalPrice != null) {
    need("proposal");
    if (!(input.proposalPrice >= 0) || input.proposalPrice > 1_000_000) throw invalid("Enter a valid target price");
    spec.proposalPrice = roundMoney(input.proposalPrice);
  }

  if (!used.size) return null;
  const modules = CUSTOMIZATION_MODULES.filter((key) => used.has(key));
  const customized = modules.some((key) => key !== "proposal");
  return {
    spec,
    modules,
    customized,
    extraPerUnit: customized && rules.estimateEnabled && priced ? roundMoney(extra) : customized ? null : 0,
    branded,
  };
}
