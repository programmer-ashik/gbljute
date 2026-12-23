import { useMemo } from 'react';
import { useGetAllCategoriesQuery } from '@/services/api';
import { buildCategoryTree, flattenTree } from '@/components/categories/categoryTree';

/** Active categories as a tree (for CategoryCascadeSelect) and as flat options in tree order. */
export function useCategoryTree() {
  const { data } = useGetAllCategoriesQuery({ page: 1, limit: 100, includeInactive: false });
  return useMemo(() => {
    const tree = buildCategoryTree((data?.data.data ?? []).map((item) => ({ ...item, _id: String(item._id) })));
    const options = flattenTree(tree).map((item) => ({ value: String(item._id), label: item.name, depth: item.depth }));
    return { tree, options };
  }, [data]);
}

/** Flat options; the dropdown indents sub levels by `depth`, no dashes in the names. */
export function useCategoryOptions() {
  return useCategoryTree().options;
}
