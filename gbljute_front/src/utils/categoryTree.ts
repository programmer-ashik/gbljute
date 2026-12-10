import type { Category } from '@/types';

export function flattenCategoryDescendants(
  nodes: Category[],
  depth = 1,
): Array<Category & { depth: number }> {
  return nodes.flatMap((node) => [
    { ...node, depth },
    ...flattenCategoryDescendants(node.children ?? [], depth + 1),
  ]);
}
