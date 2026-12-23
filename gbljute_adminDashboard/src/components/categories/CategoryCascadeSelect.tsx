import { useId } from 'react';
import { HeadlessSelect } from '@/components/ui/HeadlessSelect';

export interface CascadeNode {
  _id: string;
  name: string;
  children?: CascadeNode[];
}

const LEVEL_LABELS = ['Main category', 'Subcategory', 'Child category'];

function pathTo(nodes: CascadeNode[], id: string): CascadeNode[] {
  if (!id) return [];
  for (const node of nodes) {
    if (node._id === id) return [node];
    const rest = pathTo(node.children ?? [], id);
    if (rest.length) return [node, ...rest];
  }
  return [];
}

/**
 * Picks one category step by step: main categories first, then the subcategories of the chosen one,
 * then their child categories. The value is the deepest category chosen ('' = none).
 */
export function CategoryCascadeSelect({
  nodes,
  value,
  onChange,
  noneLabel,
  anyChildLabel = (parent) => `All of ${parent.name}`,
  levelLabels = LEVEL_LABELS,
  disabled,
  error,
  compact,
  className = compact ? 'flex flex-wrap gap-2' : 'grid gap-3 sm:grid-cols-3',
  itemClassName = compact ? 'w-full sm:w-52' : 'min-w-0 space-y-1',
  labelClassName = 'block text-xs font-medium text-secondary-text',
}: {
  nodes: CascadeNode[];
  value: string;
  onChange: (value: string) => void;
  /** First option of the first level, e.g. "All categories". */
  noneLabel: string;
  /** First option of a deeper level: keeps the parent itself chosen. */
  anyChildLabel?: (parent: CascadeNode) => string;
  levelLabels?: string[];
  disabled?: boolean;
  error?: boolean;
  /** Toolbar style: no visible level labels (screen readers still get them). */
  compact?: boolean;
  className?: string;
  /** Class of each level's wrapper. */
  itemClassName?: string;
  /** Class of each level's visible label (not compact). */
  labelClassName?: string;
}) {
  const baseId = useId();
  const path = pathTo(nodes, value);
  const levels: Array<{ parent?: CascadeNode; options: CascadeNode[] }> = [{ options: nodes }];
  path.forEach((node) => {
    if (node.children?.length) levels.push({ parent: node, options: node.children });
  });

  return (
    <div className={className}>
      {levels.map((level, index) => {
        const id = `${baseId}-level-${index}`;
        const label = levelLabels[index] ?? `Level ${index + 1}`;
        return (
          <div key={level.parent?._id ?? 'root'} className={itemClassName}>
            {!compact && <label htmlFor={id} className={labelClassName}>{label}</label>}
            <HeadlessSelect
              id={id}
              aria-label={compact ? label : undefined}
              value={path[index]?._id ?? ''}
              onChange={(next) => onChange(next || level.parent?._id || '')}
              disabled={disabled}
              error={error}
              options={[
                { value: '', label: level.parent ? anyChildLabel(level.parent) : noneLabel },
                ...level.options.map((node) => ({ value: node._id, label: node.name })),
              ]}
            />
          </div>
        );
      })}
    </div>
  );
}
