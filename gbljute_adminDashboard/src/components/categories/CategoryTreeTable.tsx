import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Category } from '@/types';
import { ActionDropdown, Badge, Button, EmptyState, Icon, IconButton, TableContainer } from '@/components/ui';
import { collectTreeIds, type CategoryNode } from '@/components/categories/categoryTree';
import { EditOnly } from '@/components/auth/ReadOnly';

const LANGUAGES = ['en', 'es', 'nl', 'de', 'ar'] as const;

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
  /** Search / bulk controls shown above the table. */
  toolbar?: ReactNode;
  footer?: ReactNode;
  /** Shown when the tree is empty. */
  empty?: ReactNode;
}

const levelLabel = (depth: number) => {
  if (depth === 0) return 'Main';
  if (depth === 1) return 'Sub';
  return `Level ${depth + 1}`;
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
  toolbar,
  footer,
  empty,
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
  const someExpanded = expandableIds.some((id) => expanded[id]);
  const allExpanded = expandableIds.length > 0 && expandableIds.every((id) => expanded[id]);

  const setAllExpanded = (value: boolean) => {
    setExpanded(Object.fromEntries(expandableIds.map((id) => [id, value])));
  };

  return (
    <TableContainer
      label="Categories"
      toolbar={
        <div className="flex w-full flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">{toolbar}</div>
          <div className="flex items-center gap-1">
            <span className="mr-2 text-xs text-muted-text">
              {allIds.length} {allIds.length === 1 ? 'category' : 'categories'}
            </span>
            <Button variant="ghost" size="sm" disabled={allExpanded || expandableIds.length === 0} onClick={() => setAllExpanded(true)}>
              Expand all
            </Button>
            <Button variant="ghost" size="sm" disabled={!someExpanded} onClick={() => setAllExpanded(false)}>
              Collapse all
            </Button>
          </div>
        </div>
      }
      footer={footer}
    >
      <table className="table-base">
        <thead>
          <tr>
            <th scope="col" className="w-10">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => onToggleSelectAll(allIds)}
                aria-label="Select all categories"
              />
            </th>
            <th scope="col">Category</th>
            <th scope="col">Slug</th>
            <th scope="col" className="text-right">Products</th>
            <th scope="col">Languages</th>
            <th scope="col">Status</th>
            <th scope="col" className="text-right">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {tree.length === 0 ? (
            <tr>
              <td colSpan={7} className="!p-0">
                {empty ?? <EmptyState compact icon="tag" title="No categories found" />}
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
                onToggleExpand={(id) => setExpanded((current) => ({ ...current, [id]: !current[id] }))}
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
    </TableContainer>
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
  const selected = selectedIds.includes(node._id);
  const deleted = Boolean(node.deletedAt);
  const missingLanguages = LANGUAGES.filter((code) => !node.translations?.[code]?.name?.trim());
  const translated = LANGUAGES.length - missingLanguages.length;

  return (
    <Fragment>
      <tr className={selected ? '[&>td]:!bg-accent-muted/60' : depth > 0 ? '[&>td]:bg-muted/50' : ''}>
        <td>
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggleSelect(node._id)}
            aria-label={`Select ${node.name}`}
          />
        </td>
        <td className="min-w-64">
          <div className="flex items-center gap-2" style={{ paddingLeft: `${depth * 1.75}rem` }}>
            {hasChildren ? (
              <button
                type="button"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-text hover:bg-surface-foreground hover:text-heading"
                aria-expanded={isExpanded}
                aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${node.name} (${childCount} inside)`}
                onClick={() => onToggleExpand(node._id)}
              >
                <Icon name="chevronRight" size={16} className={`transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
              </button>
            ) : (
              <span aria-hidden="true" className="h-7 w-7 shrink-0" />
            )}
            {node.image ? (
              <img src={node.image} alt="" loading="lazy" className="h-10 w-8 shrink-0 rounded-md border border-border-default object-cover" />
            ) : (
              <span
                className={`flex h-10 w-8 shrink-0 items-center justify-center rounded-md ${depth === 0 ? 'bg-warning-muted text-warning' : 'bg-surface-foreground text-muted-text'}`}
                title={depth === 0 ? 'Main categories need an image for the shop menu' : 'No image'}
              >
                <Icon name="image" size={14} />
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onEdit(node)}
                  className="truncate text-left font-medium text-heading hover:underline"
                >
                  {node.name}
                </button>
                <Badge tone={depth === 0 ? 'brand' : 'neutral'}>{levelLabel(depth)}</Badge>
              </div>
              {hasChildren && (
                <p className="text-xs text-muted-text">
                  {childCount} {childCount === 1 ? 'subcategory' : 'subcategories'}
                </p>
              )}
            </div>
          </div>
        </td>
        <td className="max-w-48 truncate font-mono text-xs text-secondary-text">{node.slug}</td>
        <td className="text-right tabular-nums">{node.productCount ?? 0}</td>
        <td>
          <span
            title={
              missingLanguages.length
                ? `Missing: ${missingLanguages.map((code) => code.toUpperCase()).join(', ')}`
                : 'Translated into all 5 languages'
            }
          >
            <Badge tone={missingLanguages.length ? 'warning' : 'neutral'}>
              {translated}/{LANGUAGES.length}
              <span className="sr-only">
                {' '}
                languages
                {missingLanguages.length ? `, missing ${missingLanguages.map((code) => code.toUpperCase()).join(', ')}` : ''}
              </span>
            </Badge>
          </span>
        </td>
        <td>
          {deleted ? (
            <Badge tone="danger" dot>
              Deleted
            </Badge>
          ) : (
            <StatusSwitch
              checked={node.isActive}
              disabled={disabled}
              label={`${node.name} visible on the website`}
              onChange={(next) => onToggleStatus(node, next)}
            />
          )}
        </td>
        <td>
          <div className="flex items-center justify-end gap-0.5">
            {deleted && showRestore ? (
              <EditOnly>
              <Button variant="secondary" size="sm" icon="refresh" disabled={disabled} onClick={() => onRestore?.(node)}>
                Restore
              </Button>
              </EditOnly>
            ) : (
              <>
                <EditOnly>
                <IconButton icon="pencil" size="sm" label={`Edit ${node.name}`} disabled={disabled} onClick={() => onEdit(node)} />
                {onAddChild && (
                  <IconButton
                    icon="plus"
                    size="sm"
                    label={`Add subcategory to ${node.name}`}
                    disabled={disabled}
                    onClick={() => onAddChild(node)}
                  />
                )}
                </EditOnly>
              </>
            )}
            <ActionDropdown
              iconOnly
              label={`More actions for ${node.name}`}
              disabled={disabled}
              items={[
                { label: 'Edit', icon: 'pencil', onClick: () => onEdit(node) },
                { label: 'Activate', icon: 'checkCircle', hidden: node.isActive || deleted, onClick: () => onToggleStatus(node, true) },
                { label: 'Deactivate', icon: 'eye', hidden: !node.isActive || deleted, onClick: () => onToggleStatus(node, false) },
                { label: 'Restore', icon: 'refresh', variant: 'success', hidden: !showRestore || !deleted, onClick: () => onRestore?.(node) },
                { label: 'Delete', icon: 'trash', variant: 'danger', hidden: deleted, onClick: () => onDelete(node) },
              ]}
            />
          </div>
        </td>
      </tr>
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
    </Fragment>
  );
}

function StatusSwitch({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="group inline-flex items-center gap-2 rounded-full disabled:opacity-50"
    >
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-border-strong'}`}>
        <span
          className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-4' : ''}`}
        />
      </span>
      <span className={`text-xs font-medium ${checked ? 'text-success' : 'text-muted-text'}`}>{checked ? 'Active' : 'Inactive'}</span>
    </button>
  );
}
