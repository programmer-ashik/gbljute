import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CategoryTreeNode } from '@/types';
import type {
  IsolatedVariantFieldState,
  VariantAttributeMap,
  VariantFieldDefinition,
  VariantFieldInputType,
} from '@/types/variantField.types';
import {
  getCategoryVariantContext,
  resolveCategoryVariantFields,
  uniqueVariantFieldKey,
} from '@/config/categoryVariantFields';
import type { CreateProductRequest, Product } from '@/types';

export const emptyIsolatedVariantFieldState = (): IsolatedVariantFieldState => ({
  customFields: [],
  valuesByVariantId: {},
  productDefaults: {},
});

interface UseIsolatedVariantFieldsArgs {
  tree: CategoryTreeNode[];
  categoryId?: string;
  subCategoryId?: string;
  variantIds: string[];
  initialState?: IsolatedVariantFieldState;
  attributesByIndex?: VariantAttributeMap[];
}

export function useIsolatedVariantFields({
  tree,
  categoryId,
  subCategoryId,
  variantIds,
  initialState,
  attributesByIndex,
}: UseIsolatedVariantFieldsArgs) {
  const [state, setState] = useState<IsolatedVariantFieldState>(
    () => initialState ?? emptyIsolatedVariantFieldState(),
  );
  const hydratedIds = useRef<Set<string>>(new Set());
  const didHydrateFromProduct = useRef(false);

  useEffect(() => {
    if (didHydrateFromProduct.current) return;
    if (!attributesByIndex?.length || variantIds.length === 0) return;
    didHydrateFromProduct.current = true;
    setState((current) => {
      const valuesByVariantId = { ...current.valuesByVariantId };
      variantIds.forEach((id, index) => {
        hydratedIds.current.add(id);
        valuesByVariantId[id] = {
          ...current.productDefaults,
          ...(attributesByIndex[index] ?? {}),
        };
      });
      return { ...current, valuesByVariantId };
    });
  }, [attributesByIndex, variantIds]);

  const categoryFields = useMemo(
    () =>
      categoryId
        ? resolveCategoryVariantFields(
            getCategoryVariantContext(tree, categoryId, subCategoryId),
          )
        : [],
    [tree, categoryId, subCategoryId],
  );

  const fields = useMemo(() => {
    const seen = new Set(categoryFields.map((item) => item.key));
    const extras = state.customFields.filter((item) => !seen.has(item.key));
    return [...categoryFields, ...extras];
  }, [categoryFields, state.customFields]);

  const valuesFor = useCallback(
    (variantId: string): VariantAttributeMap =>
      state.valuesByVariantId[variantId] ?? state.productDefaults,
    [state.productDefaults, state.valuesByVariantId],
  );

  const setValue = useCallback((variantId: string | null, key: string, value: string) => {
    setState((current) => {
      if (!variantId) {
        return {
          ...current,
          productDefaults: { ...current.productDefaults, [key]: value },
        };
      }
      return {
        ...current,
        valuesByVariantId: {
          ...current.valuesByVariantId,
          [variantId]: {
            ...(current.valuesByVariantId[variantId] ?? current.productDefaults),
            [key]: value,
          },
        },
      };
    });
  }, []);

  const seedVariant = useCallback((variantId: string) => {
    if (hydratedIds.current.has(variantId)) return;
    hydratedIds.current.add(variantId);
    setState((current) => {
      if (current.valuesByVariantId[variantId]) return current;
      return {
        ...current,
        valuesByVariantId: {
          ...current.valuesByVariantId,
          [variantId]: { ...current.productDefaults },
        },
      };
    });
  }, []);

  const addCustomField = useCallback(
    (input: {
      label: string;
      type: VariantFieldInputType;
      placeholder?: string;
      options?: string[];
    }) => {
      const label = input.label.trim();
      if (!label) return false;
      setState((current) => {
        const existingKeys = [
          ...categoryFields.map((item) => item.key),
          ...current.customFields.map((item) => item.key),
        ];
        const key = uniqueVariantFieldKey(label, existingKeys);
        return {
          ...current,
          customFields: [
            ...current.customFields,
            {
              key,
              label,
              type: input.type,
              placeholder: input.placeholder?.trim() || undefined,
              options: input.options?.length ? input.options : undefined,
              source: 'custom',
            },
          ],
        };
      });
      return true;
    },
    [categoryFields],
  );

  const removeCustomField = useCallback((key: string) => {
    setState((current) => ({
      ...current,
      customFields: current.customFields.filter((item) => item.key !== key),
    }));
  }, []);

  return {
    state,
    fields,
    categoryFields,
    valuesFor,
    setValue,
    seedVariant,
    addCustomField,
    removeCustomField,
    variantIds,
  };
}

export const withIsolatedVariantFields = (
  payload: CreateProductRequest,
  state: IsolatedVariantFieldState,
  variantIds: string[],
  fields: VariantFieldDefinition[],
): CreateProductRequest => {
  const keys = fields.map((item) => item.key);
  const pick = (map: VariantAttributeMap | undefined): VariantAttributeMap => {
    const source = map ?? {};
    return Object.fromEntries(
      keys
        .map((key) => [key, (source[key] ?? '').trim()] as const)
        .filter(([, value]) => value.length > 0),
    );
  };

  const customFields = state.customFields.map((item) => ({
    key: item.key,
    label: item.label,
    type: item.type,
    placeholder: item.placeholder,
    options: item.options,
    source: 'custom' as const,
  }));

  const variants = payload.variants?.map((variant, index) => {
    const variantId = variantIds[index];
    const attributes = pick(
      (variantId ? state.valuesByVariantId[variantId] : undefined) ?? state.productDefaults,
    );
    if (!Object.keys(attributes).length) return variant;
    return { ...variant, attributes };
  });

  return {
    ...payload,
    ...(variants ? { variants } : {}),
    variantFieldDefs: customFields,
    variantAttributes: pick(state.productDefaults),
  };
};

export const extractIsolatedVariantState = (
  product: Product,
): {
  initialState: IsolatedVariantFieldState;
  attributesByIndex: VariantAttributeMap[];
} => ({
  initialState: {
    customFields: (product.variantFieldDefs ?? [])
      .filter((item) => item.source !== 'category')
      .map((item) => ({
        key: item.key,
        label: item.label,
        type: item.type,
        placeholder: item.placeholder,
        options: item.options,
        source: 'custom',
      })),
    valuesByVariantId: {},
    productDefaults: product.variantAttributes ?? {},
  },
  attributesByIndex: (product.variants ?? []).map((variant) => variant.attributes ?? {}),
});
