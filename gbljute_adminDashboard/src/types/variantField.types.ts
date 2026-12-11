export type VariantFieldInputType = 'text' | 'number' | 'textarea' | 'select';

export type VariantFieldSource = 'category' | 'custom';

export interface VariantFieldDefinition {
  key: string;
  label: string;
  type: VariantFieldInputType;
  placeholder?: string;
  options?: string[];
  source: VariantFieldSource;
  buyerVisible?: boolean;
  required?: boolean;
  filterable?: boolean;
  variantDefining?: boolean;
}

export type VariantAttributeMap = Record<string, string>;

export interface IsolatedVariantFieldState {
  customFields: VariantFieldDefinition[];
  /** Values keyed by react-hook-form field array id so existing variant rows stay untouched. */
  valuesByVariantId: Record<string, VariantAttributeMap>;
  /** Used when no variant rows exist yet; copied onto a new row when it is added. */
  productDefaults: VariantAttributeMap;
}
