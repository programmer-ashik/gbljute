import type { Category } from '@/types';

export function parentIdOf(category: Category): string | null {
  const parent = category.parentCategory;
  if (!parent) return null;
  if (typeof parent === 'string') return parent;
  if (typeof parent === 'object' && '_id' in parent) {
    return String((parent as { _id: string })._id);
  }
  return String(parent);
}

export interface CategoryNode extends Category {
  children: CategoryNode[];
}

export function buildCategoryTree(categories: Category[]): CategoryNode[] {
  const nodes = new Map<string, CategoryNode>(
    categories.map((category) => [category._id, { ...category, children: [] }]),
  );

  const roots: CategoryNode[] = [];

  for (const category of categories) {
    const node = nodes.get(category._id);
    if (!node) continue;
    const parentId = parentIdOf(category);
    const parent = parentId ? nodes.get(parentId) : undefined;
    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortNodes = (items: CategoryNode[]) => {
    items.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    items.forEach((item) => sortNodes(item.children));
  };
  sortNodes(roots);
  return roots;
}

export function flattenTree(nodes: CategoryNode[], depth = 0): Array<CategoryNode & { depth: number }> {
  return nodes.flatMap((node) => [
    { ...node, depth },
    ...flattenTree(node.children, depth + 1),
  ]);
}

export function collectTreeIds(nodes: CategoryNode[]): string[] {
  return nodes.flatMap((node) => [node._id, ...collectTreeIds(node.children)]);
}

export function categoryMatchesSearch(category: Category, query: string): boolean {
  const value = query.trim().toLowerCase();
  if (!value) return true;
  return [
    category.name,
    category.slug,
    category.translations?.en?.name,
    category.translations?.es?.name,
    category.translations?.nl?.name,
    category.translations?.de?.name,
    category.translations?.ar?.name,
  ]
    .filter((field): field is string => Boolean(field))
    .some((field) => field.toLowerCase().includes(value));
}

export function filterCategoryTree(nodes: CategoryNode[], query: string): CategoryNode[] {
  const value = query.trim();
  if (!value) return nodes;

  const result: CategoryNode[] = [];
  for (const node of nodes) {
    const childMatches = filterCategoryTree(node.children, value);
    if (categoryMatchesSearch(node, value)) {
      result.push(node);
    } else if (childMatches.length > 0) {
      result.push({ ...node, children: childMatches });
    }
  }
  return result;
}

export function collectDescendantIds(nodes: CategoryNode[], id: string): string[] {
  const findNode = (list: CategoryNode[]): CategoryNode | undefined => {
    for (const node of list) {
      if (node._id === id) return node;
      const nested = findNode(node.children);
      if (nested) return nested;
    }
    return undefined;
  };

  const target = findNode(nodes);
  if (!target) return [];

  const ids: string[] = [];
  const walk = (node: CategoryNode) => {
    for (const child of node.children) {
      ids.push(child._id);
      walk(child);
    }
  };
  walk(target);
  return ids;
}
