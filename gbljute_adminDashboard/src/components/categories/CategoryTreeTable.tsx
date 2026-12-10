import { Fragment, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Category } from '@/types';
import { ActionDropdown } from '@/components/ui/ActionDropdown';
import { collectTreeIds, type CategoryNode } from '@/components/categories/categoryTree';

interface CategoryTreeTableProps {
  tree: CategoryNode[];
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: (ids: string[]) => void;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
  onAddChild?: (category: Category) => void;
  onRestore?: (category: Category) => void;
  onToggleStatus: (category: Category, status: boolean) => void;
  disabled?: boolean;
  showRestore?: boolean;
  expandAll?: boolean;
}

const levelLabel = (depth: number) => {
  if (depth === 0) return 'Main';
  if (depth === 1) return 'Subcategory';
  return `Nested · L${depth + 1}`;
};

export function CategoryTreeTable({
  tree,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  onEdit,
  onDelete,
  onAddChild,
  onRestore,
  onToggleStatus,
  disabled,
  showRestore,
  expandAll = false,
}: CategoryTreeTableProps) {
  const allIds = useMemo(() => collectTreeIds(tree), [tree]);
  const expandableIds = useMemo(
    () => collectTreeIds(tree).filter((id) => treeHasChildren(tree, id)),
    [tree],
  );
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setExpanded((current) => {
      const next: Record<string, boolean> = {};
      for (const id of expandableIds) {
        next[id] = expandAll ? true : current[id] ?? true;
      }
      return next;
    });
  }, [expandableIds, expandAll]);

  const allSelected = allIds.length > 0 && allIds.every((id) => selectedIds.includes(id));
  const allExpanded = expandableIds.length > 0 && expandableIds.every((id) => expanded[id]);

  const setAllExpanded = (value: boolean) => {
    setExpanded(Object.fromEntries(expandableIds.map((id) => [id, value])));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-secondaryText">
          {allIds.length} categor{allIds.length === 1 ? 'y' : 'ies'} in this view
        </p>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setAllExpanded(true)}>
            Expand all
          </button>
          <button
            type="button"
            className="btn-secondary px-3 py-1.5 text-xs"
            onClick={() => setAllExpanded(false)}
            disabled={allExpanded === false && expandableIds.every((id) => !expanded[id])}
          >
            Collapse all
          </button>
        </div>
      </div>

      <div className="surface-table !overflow-visible">
        <table className="min-w-full text-sm">
          <thead className="bg-surface-foreground text-left text-secondaryText">
            <tr>
              <th className="px-4 py-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={() => onToggleSelectAll(allIds)}
                  aria-label="Select all categories"
                />
              </th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Slug</th>
              <th className="px-4 py-3 font-medium">Products</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {tree.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-secondaryText">
                  No categories found
                </td>
              </tr>
            ) : (
              tree.map((node) => (
                <CategoryTreeRows
                  key={node._id}
                  node={node}
                  depth={0}
                  expanded={expanded}
                  selectedIds={selectedIds}
                  disabled={disabled}
                  showRestore={showRestore}
                  onToggleExpand={(id) =>
                    setExpanded((current) => ({ ...current, [id]: !current[id] }))
                  }
                  onToggleSelect={onToggleSelect}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onAddChild={onAddChild}
                  onRestore={onRestore}
                  onToggleStatus={onToggleStatus}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function treeHasChildren(nodes: CategoryNode[], id: string): boolean {
  for (const node of nodes) {
    if (node._id === id) return node.children.length > 0;
    if (treeHasChildren(node.children, id)) return true;
  }
  return false;
}

interface CategoryTreeRowsProps {
  node: CategoryNode;
  depth: number;
  expanded: Record<string, boolean>;
  selectedIds: string[];
  disabled?: boolean;
  showRestore?: boolean;
  onToggleExpand: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
  onAddChild?: (category: Category) => void;
  onRestore?: (category: Category) => void;
  onToggleStatus: (category: Category, status: boolean) => void;
}

function CategoryTreeRows({
  node,
  depth,
  expanded,
  selectedIds,
  disabled,
  showRestore,
  onToggleExpand,
  onToggleSelect,
  onEdit,
  onDelete,
  onAddChild,
  onRestore,
  onToggleStatus,
}: CategoryTreeRowsProps) {
  const hasChildren = node.children.length > 0;
  const isExpanded = Boolean(expanded[node._id]);
  const childCount = collectTreeIds(node.children).length;

  return (
    <Fragment>
      <motion.tr
        layout
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        className={`border-t border-borderDefault ${depth > 0 ? 'bg-muted/60' : ''}`}
      >
        <td className="px-4 py-3">
          <input
            type="checkbox"
            checked={selectedIds.includes(node._id)}
            onChange={() => onToggleSelect(node._id)}
            aria-label={`Select ${node.name}`}
          />
        </td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-2" style={{ paddingLeft: `${depth * 1.25}rem` }}>
            {hasChildren ? (
              <button
                type="button"
                className="flex h-6 w-6 items-center justify-center rounded-md border border-borderDefault text-mutedText hover:bg-surface-foreground"
                aria-expanded={isExpanded}
                aria-label={isExpanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
                onClick={() => onToggleExpand(node._id)}
              >
                <motion.span animate={{ rotate: isExpanded ? 90 : 0 }} transition={{ duration: 0.16 }}>
                  ▸
                </motion.span>
              </button>
            ) : (
              <span className="ml-3 h-6 w-6" />
            )}
            <div className={depth > 0 ? 'border-l-2 border-borderDefault pl-3' : ''}>
              <div className="flex flex-wrap items-center gap-2">
                {node.image ? (
                  <img
                    src={node.image}
                    alt=""
                    className="h-8 w-8 rounded object-cover"
                  />
                ) : null}
                <p className="font-medium text-heading">{node.name}</p>
                <span className="rounded-full bg-surface-foreground px-2 py-0.5 text-[11px] text-secondaryText">
                  {levelLabel(depth)}
                </span>
                {hasChildren && (
                  <span className="text-[11px] text-mutedText">
                    {childCount} child{childCount === 1 ? '' : 'ren'}
                  </span>
                )}
              </div>
              <p className="text-xs text-mutedText">
                {(['en', 'es', 'nl', 'de', 'ar'] as const)
                  .map((code) => `${code.toUpperCase()}: ${node.translations?.[code]?.name ?? '—'}`)
                  .join(' · ')}
              </p>
            </div>
          </div>
        </td>
        <td className="px-4 py-3 text-primaryText">{node.slug}</td>
        <td className="px-4 py-3 text-primaryText">{node.productCount ?? 0}</td>
        <td className="px-4 py-3">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onToggleStatus(node, !node.isActive)}
            className={`rounded-full px-2 py-1 text-xs font-medium ${
              node.isActive ? 'bg-accent-muted text-accent' : 'bg-surface-foreground text-mutedText'
            }`}
          >
            {node.isActive ? 'Active' : 'Inactive'}
          </button>
        </td>
        <td className="px-4 py-3">
          <ActionDropdown
            disabled={disabled}
            items={[
              { label: 'Edit', onClick: () => onEdit(node) },
              {
                label: 'Add child',
                hidden: Boolean(node.deletedAt) || !onAddChild,
                onClick: () => onAddChild?.(node),
              },
              {
                label: 'Delete',
                variant: 'danger',
                hidden: Boolean(node.deletedAt),
                onClick: () => onDelete(node),
              },
              {
                label: 'Restore',
                variant: 'success',
                hidden: !showRestore || !node.deletedAt,
                onClick: () => onRestore?.(node),
              },
              {
                label: 'Activate',
                variant: 'success',
                hidden: node.isActive,
                onClick: () => onToggleStatus(node, true),
              },
              {
                label: 'Deactivate',
                hidden: !node.isActive,
                onClick: () => onToggleStatus(node, false),
              },
            ]}
          />
        </td>
      </motion.tr>
      <AnimatePresence initial={false}>
        {hasChildren && isExpanded
          ? node.children.map((child) => (
              <CategoryTreeRows
                key={child._id}
                node={child}
                depth={depth + 1}
                expanded={expanded}
                selectedIds={selectedIds}
                disabled={disabled}
                showRestore={showRestore}
                onToggleExpand={onToggleExpand}
                onToggleSelect={onToggleSelect}
                onEdit={onEdit}
                onDelete={onDelete}
                onAddChild={onAddChild}
                onRestore={onRestore}
                onToggleStatus={onToggleStatus}
              />
            ))
          : null}
      </AnimatePresence>
    </Fragment>
  );
}
