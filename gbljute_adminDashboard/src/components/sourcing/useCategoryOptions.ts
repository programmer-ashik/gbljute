import { useMemo } from 'react';
import { useGetAllCategoriesQuery } from '@/services/api';
import { buildCategoryTree, flattenTree } from '@/components/categories/categoryTree';

/** Categories as indented options ("— Storage baskets"), in tree order. */
export function useCategoryOptions() {
  const { data } = useGetAllCategoriesQuery({ page: 1, limit: 100, includeInactive: false });
  return useMemo(() => {
    const tree = buildCategoryTree((data?.data.data ?? []).map((item) => ({ ...item, _id: String(item._id) })));
    return flattenTree(tree).map((item) => ({
      value: String(item._id),
      label: `${item.depth > 0 ? '— '.repeat(item.depth) : ''}${item.name}`,
    }));
  }, [data]);
}
