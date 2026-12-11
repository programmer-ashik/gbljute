export type FamilyField = {
  key: string;
  label: string;
  type: "number" | "text" | "select";
  options?: string[];
  source: "category";
  buyerVisible: boolean;
  required?: boolean;
  filterable?: boolean;
  variantDefining?: boolean;
};

const field = (key: string, label: string, type: FamilyField["type"], options?: string[]): FamilyField =>
  ({ key, label, type, options, source: "category", buyerVisible: true, required: false, filterable: true, variantDefining: true });

const bag = [
  field("handleType", "Handle type", "select", ["Rope", "Webbing", "Leather", "None"]),
  field("strapLengthCm", "Strap length (cm)", "number"),
  field("closure", "Closure", "select", ["Open", "Zip", "Magnetic", "Drawstring"]),
  field("printArea", "Print area", "text"),
  field("lining", "Lining", "select", ["Unlined", "Cotton", "Laminated"]),
];
const decor = [
  field("shape", "Shape", "text"), field("capacityLiters", "Capacity (L)", "number"),
  field("handleStyle", "Handles", "text"), field("lidType", "Lid or opening", "text"),
];
export const families = [
  { slug: "bags", name: "Bags", es: "Bolsos", fields: bag },
  { slug: "tote-bags", name: "Tote Bags", es: "Bolsos tote", fields: bag },
  { slug: "rugs", name: "Rugs", es: "Alfombras", fields: [
    field("shape", "Shape", "select", ["Rectangle", "Round", "Runner"]),
    field("pileHeightMm", "Pile height (mm)", "number"), field("backing", "Backing", "text"),
  ] },
  { slug: "seagrass-home-decor", name: "Seagrass Home Decor", es: "Decoración de hierba marina", fields: decor },
  { slug: "jute-home-decor", name: "Jute Made Home Decor", es: "Decoración de yute", fields: decor },
];

export interface PlacementNode {
  _id: unknown;
  slug: string;
  parentCategory?: unknown;
  isActive: boolean;
  deletedAt?: unknown;
  attributeDefinitions?: FamilyField[];
}

export function categoryPath(id: string, nodes: Map<string, PlacementNode>) {
  const path: PlacementNode[] = [];
  const seen = new Set<string>();
  while (id) {
    const node = nodes.get(id);
    if (!node || !node.isActive || node.deletedAt || seen.has(id)) return [];
    path.push(node);
    seen.add(id);
    id = node.parentCategory ? String(node.parentCategory) : "";
  }
  return path;
}

export function familyOf(path: PlacementNode[]) {
  for (const node of path) {
    if (node.slug === "jute-bags") return "bags";
    if (node.slug === "jute-area-rugs") return "rugs";
    if (families.some(family => family.slug === node.slug)) return node.slug;
  }
  return undefined;
}

export function validateAttributeValues(fields: FamilyField[], values?: Record<string, string | number | boolean>) {
  for (const def of fields) {
    const raw = String(values?.[def.key] ?? "").trim();
    if (!raw && def.required) return def.label;
    if (!raw) continue;
    if (def.type === "number" && (!Number.isFinite(Number(raw)) || Number(raw) < 0)) return def.label;
    if (def.type === "select" && !def.options?.includes(raw)) return def.label;
  }
  return undefined;
}

export function fieldsOf(path: PlacementNode[], canonical?: Map<string, PlacementNode>) {
  return path.find(node => node.attributeDefinitions?.length)?.attributeDefinitions
    ?? canonical?.get(familyOf(path) ?? "")?.attributeDefinitions
    ?? families.find(family => family.slug === familyOf(path))?.fields ?? [];
}
