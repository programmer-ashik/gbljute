import type { VariantFieldDefinition } from '@/types/variantField.types';
import type { CategoryTreeNode } from '@/types';

const field = (
  key: string,
  label: string,
  type: VariantFieldDefinition['type'],
  extra?: Pick<VariantFieldDefinition, 'placeholder' | 'options'>,
): VariantFieldDefinition => ({
  key,
  label,
  type,
  source: 'category',
  placeholder: extra?.placeholder,
  options: extra?.options,
});

const BAG_FIELDS: VariantFieldDefinition[] = [
  field('handleType', 'Handle type', 'select', {
    options: ['Rope', 'Webbing', 'Leather', 'None'],
    placeholder: 'Select handle type',
  }),
  field('strapLengthCm', 'Strap length (cm)', 'number', {
    placeholder: 'e.g. 60',
  }),
  field('closure', 'Closure', 'select', {
    options: ['Open', 'Zip', 'Magnetic', 'Drawstring'],
    placeholder: 'Select closure',
  }),
  field('printArea', 'Print area', 'text', {
    placeholder: 'e.g. Front 20x15 cm',
  }),
  field('lining', 'Lining', 'select', {
    options: ['Unlined', 'Cotton', 'Laminated'],
    placeholder: 'Select lining',
  }),
];

const PLANTER_FIELDS: VariantFieldDefinition[] = [
  field('innerDiameterCm', 'Inner diameter (cm)', 'number', {
    placeholder: 'e.g. 22',
  }),
  field('fitsPotSize', 'Fits pot size', 'text', {
    placeholder: 'e.g. 18–20 cm pot',
  }),
  field('hasLiner', 'Liner', 'select', {
    options: ['Yes', 'No'],
    placeholder: 'Has liner?',
  }),
  field('hangType', 'Placement', 'select', {
    options: ['Floor', 'Hanging', 'Both'],
    placeholder: 'Select placement',
  }),
  field('weavePattern', 'Weave pattern', 'text', {
    placeholder: 'e.g. Herringbone',
  }),
];

const BASKET_FIELDS: VariantFieldDefinition[] = [
  field('capacityLiters', 'Capacity (L)', 'number', { placeholder: 'e.g. 40' }),
  field('lidType', 'Lid / opening', 'select', {
    options: ['Open', 'Lid', 'Drawstring'],
    placeholder: 'Select opening',
  }),
  field('handleStyle', 'Handles', 'select', {
    options: ['Side', 'Top', 'None'],
    placeholder: 'Select handles',
  }),
];

const RUG_FIELDS: VariantFieldDefinition[] = [
  field('shape', 'Shape', 'select', {
    options: ['Rectangle', 'Round', 'Runner'],
    placeholder: 'Select shape',
  }),
  field('pileHeightMm', 'Pile height (mm)', 'number', { placeholder: 'e.g. 8' }),
  field('backing', 'Backing', 'text', { placeholder: 'e.g. Latex, cotton' }),
];

const GARDEN_FIELDS: VariantFieldDefinition[] = [
  field('lengthM', 'Length (m)', 'number', { placeholder: 'e.g. 50' }),
  field('diameterMm', 'Diameter (mm)', 'number', { placeholder: 'e.g. 4' }),
  field('plyCount', 'Ply count', 'number', { placeholder: 'e.g. 3' }),
];

const DEFAULT_FIELDS: VariantFieldDefinition[] = [
  field('finish', 'Finish', 'text', { placeholder: 'e.g. Natural, dyed, oiled' }),
  field('packingNote', 'Packing note', 'textarea', {
    placeholder: 'Any packing or packing-unit note for this variant',
  }),
];

/** Maps category (or parent) slugs to extra variant attribute fields. */
export const CATEGORY_VARIANT_FIELD_MAP: Record<string, VariantFieldDefinition[]> = {
  'jute-bags': BAG_FIELDS,
  'fashion-personal-use': BAG_FIELDS,
  'ladies-handbags': BAG_FIELDS,
  'tote-bags': BAG_FIELDS,
  'beach-bags': BAG_FIELDS,
  'backpacks-sling-bags': BAG_FIELDS,
  'cosmetic-pouches': BAG_FIELDS,
  'professional-utility': BAG_FIELDS,
  'laptop-bags': BAG_FIELDS,
  'messenger-bags-briefcases': BAG_FIELDS,
  'shopping-retail': BAG_FIELDS,
  'market-totes': BAG_FIELDS,
  'planter-baskets': PLANTER_FIELDS,
  'storage-organization': BASKET_FIELDS,
  'laundry-baskets': BASKET_FIELDS,
  'storage-bins': BASKET_FIELDS,
  'jute-area-rugs': RUG_FIELDS,
  'welcome-mats-doormats': RUG_FIELDS,
  'gardening-industrial-supplies': GARDEN_FIELDS,
  'jute-twine-rope': GARDEN_FIELDS,
};

const findNode = (
  nodes: CategoryTreeNode[],
  id: string,
): CategoryTreeNode | undefined => {
  for (const node of nodes) {
    if (node._id === id) return node;
    const nested = findNode(node.children ?? [], id);
    if (nested) return nested;
  }
  return undefined;
};

const parentOf = (
  nodes: CategoryTreeNode[],
  id: string,
  parent?: CategoryTreeNode,
): CategoryTreeNode | undefined => {
  for (const node of nodes) {
    if (node._id === id) return parent;
    const nested = parentOf(node.children ?? [], id, node);
    if (nested) return nested;
  }
  return undefined;
};

export interface CategoryVariantContext {
  definitions?: VariantFieldDefinition[];
  slugs: string[];
  names: string[];
}

export const getCategoryVariantContext = (
  tree: CategoryTreeNode[],
  categoryId?: string,
  subCategoryId?: string,
): CategoryVariantContext => {
  let definitions: VariantFieldDefinition[] | undefined;
  const slugs: string[] = [];
  const names: string[] = [];
  const push = (node?: CategoryTreeNode) => {
    if (!node) return;
    const inherited = node.effectiveAttributeDefinitions ?? node.attributeDefinitions;
    if (!definitions && inherited?.length) definitions = inherited;
    if (node.slug && !slugs.includes(node.slug)) slugs.push(node.slug);
    if (node.name && !names.includes(node.name)) names.push(node.name);
  };

  if (subCategoryId) {
    const sub = findNode(tree, subCategoryId);
    push(sub);
    push(parentOf(tree, subCategoryId));
  }

  if (categoryId) {
    push(findNode(tree, categoryId));
    push(parentOf(tree, categoryId));
  }

  return { slugs, names, definitions };
};

const legacyCategoryFields = (
  context: CategoryVariantContext,
): VariantFieldDefinition[] => {
  for (const slug of context.slugs) {
    const mapped = CATEGORY_VARIANT_FIELD_MAP[slug];
    if (mapped) return mapped;
  }

  const haystack = [...context.slugs, ...context.names].join(' ').toLowerCase();
  if (haystack.includes('planter')) return PLANTER_FIELDS;
  if (haystack.includes('laundry')) return BASKET_FIELDS;
  if (haystack.includes('basket') || haystack.includes('bin')) return BASKET_FIELDS;
  if (haystack.includes('rug') || haystack.includes('mat')) return RUG_FIELDS;
  if (haystack.includes('twine') || haystack.includes('rope') || haystack.includes('garden')) {
    return GARDEN_FIELDS;
  }
  if (
    haystack.includes('bag') ||
    haystack.includes('tote') ||
    haystack.includes('pouch') ||
    haystack.includes('handbag')
  ) {
    return BAG_FIELDS;
  }

  return DEFAULT_FIELDS;
};

export const resolveCategoryVariantFields = (context: CategoryVariantContext): VariantFieldDefinition[] => {
  const legacy = legacyCategoryFields(context);
  const definitions = context.definitions ?? [];
  return [...definitions, ...legacy.filter(f => !definitions.some(d => d.key === f.key))];
};

export const toVariantFieldKey = (label: string): string =>
  label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);

export const uniqueVariantFieldKey = (
  label: string,
  existingKeys: string[],
): string => {
  const base = toVariantFieldKey(label) || 'custom_field';
  if (!existingKeys.includes(base)) return base;
  let index = 2;
  while (existingKeys.includes(`${base}_${index}`)) {
    index += 1;
  }
  return `${base}_${index}`;
};
