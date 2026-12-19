import { Menu, MenuButton, MenuItem, MenuItems, MenuSeparator } from '@headlessui/react';
import { Icon, type IconName } from './Icon';
import { useReadOnly } from '@/components/auth/ReadOnly';

export interface ActionDropdownItem {
  label: string;
  onClick: () => void;
  variant?: 'default' | 'danger' | 'success';
  hidden?: boolean;
  icon?: IconName;
  /** Allowed on view-only pages. By default only View/Open/Email/Download/Copy/Preview/Print items are. */
  readSafe?: boolean;
}

const READ_SAFE_LABEL = /^(View|Open|Email|Download|Copy|Preview|Print)\b/;

interface ActionDropdownProps {
  items: ActionDropdownItem[];
  disabled?: boolean;
  /** Button text, or the accessible name when `iconOnly` is set. */
  label?: string;
  /** Compact "⋯" trigger for table rows. */
  iconOnly?: boolean;
}

const itemClass: Record<NonNullable<ActionDropdownItem['variant']>, string> = {
  default: 'text-primary-text data-focus:bg-surface-foreground data-focus:text-heading',
  success: 'text-success data-focus:bg-success-muted',
  danger: 'text-error data-focus:bg-error-muted',
};

/**
 * Accessible actions menu (arrow keys, Home/End, type-ahead, Escape).
 * Danger items are separated from the rest so they are not clicked by accident.
 */
export function ActionDropdown({ items, disabled, label = 'Actions', iconOnly }: ActionDropdownProps) {
  // On view-only pages (see PageGate), only actions that change nothing stay in the menu.
  const readOnly = useReadOnly();
  const visible = items.filter(
    (item) => !item.hidden && (!readOnly || (item.readSafe ?? READ_SAFE_LABEL.test(item.label))),
  );
  const regular = visible.filter((item) => item.variant !== 'danger');
  const danger = visible.filter((item) => item.variant === 'danger');

  const renderItem = (item: ActionDropdownItem) => (
    <MenuItem key={item.label}>
      <button
        type="button"
        onClick={item.onClick}
        className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm ${itemClass[item.variant ?? 'default']}`}
      >
        {item.icon && <Icon name={item.icon} size={16} />}
        {item.label}
      </button>
    </MenuItem>
  );

  if (readOnly && visible.length === 0) return null;

  return (
    <Menu>
      <MenuButton
        disabled={disabled || visible.length === 0}
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
        className={
          iconOnly
            ? 'btn-ghost btn-icon btn-sm p-1.5 data-open:bg-surface-foreground'
            : 'btn-secondary btn-sm data-open:bg-surface-foreground'
        }
      >
        {iconOnly ? (
          <Icon name="moreHorizontal" size={18} strokeWidth={2.5} />
        ) : (
          <>
            {label}
            <Icon name="chevronDown" size={14} />
          </>
        )}
      </MenuButton>
      <MenuItems
        anchor={{ to: 'bottom end', gap: 4, padding: 8 }}
        transition
        className="z-[60] min-w-44 rounded-lg border border-border-default bg-surface-card p-1 shadow-popover outline-none transition duration-100 data-closed:scale-95 data-closed:opacity-0"
      >
        {regular.map(renderItem)}
        {regular.length > 0 && danger.length > 0 && <MenuSeparator className="my-1 h-px bg-border-default" />}
        {danger.map(renderItem)}
      </MenuItems>
    </Menu>
  );
}
