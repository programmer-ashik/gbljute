import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { useAppSelector } from '@/store';
import {
  useAssignStaffRoleMutation,
  useCreateStaffRoleMutation,
  useDeleteStaffRoleMutation,
  useGetPermissionCatalogQuery,
  useGetStaffRolesQuery,
  useGetUsersQuery,
  useInviteStaffMutation,
  useResendStaffInviteMutation,
  useUpdateStaffRoleMutation,
  useUpdateUserMutation,
} from '@/services/api';
import type { Permission, PermissionArea, PermissionAreaInfo, StaffRole, User } from '@/types';
import { getErrorMessage } from '@/utils';
import { EditOnly } from '@/components/auth/ReadOnly';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import {
  ActionDropdown,
  Alert,
  AnimatedSelect,
  Badge,
  Button,
  Card,
  CardBody,
  EmptyState,
  Modal,
  PageHeader,
  SkeletonText,
  TabPanel,
  TableSkeleton,
  Tabs,
  useConfirm,
} from '@/components/ui';

/* ------------------------------------------------------------------ helpers */

type Level = 'none' | 'view' | 'edit';
const levelOf = (permissions: readonly Permission[], area: PermissionArea): Level =>
  permissions.includes(`${area}:edit` as Permission) ? 'edit' : permissions.includes(`${area}:view` as Permission) ? 'view' : 'none';

const toPermissions = (levels: Record<string, Level>): Permission[] =>
  Object.entries(levels).flatMap(([area, level]) =>
    level === 'edit' ? [`${area}:view`, `${area}:edit`] : level === 'view' ? [`${area}:view`] : [],
  ) as Permission[];

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });

/** How an account's access is described in the staff list. */
function accessLabel(user: User, roles: Map<string, StaffRole>): { text: string; tone: 'brand' | 'neutral' | 'warning' | 'jute' } {
  if (user.role === 'super_admin') return { text: 'Super admin · everything', tone: 'brand' };
  if (user.staffRole) return { text: roles.get(user.staffRole)?.name ?? 'Unknown role', tone: 'jute' };
  if (user.role === 'admin') return { text: 'Full access (no role)', tone: 'warning' };
  return { text: 'No access (no role)', tone: 'neutral' };
}

const invitePending = (user: User) => Boolean(user.invitedAt && !user.invitationAcceptedAt);

/* --------------------------------------------------------------------- page */

const tabs = [
  { id: 'staff', label: 'Staff' },
  { id: 'roles', label: 'Roles' },
] as const;
type TabId = (typeof tabs)[number]['id'];

export function StaffPage() {
  const [tab, setTab] = useState<TabId>(() => (window.location.hash === '#roles' ? 'roles' : 'staff'));
  const [inviting, setInviting] = useState(false);
  const [editingRole, setEditingRole] = useState<StaffRole | 'new' | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & roles"
        description="Who can use the admin panel, and what each role may see and change."
        breadcrumbs={[{ label: 'Settings' }, { label: 'Staff & roles' }]}
        actions={
          <EditOnly>
            {tab === 'roles' ? (
              <Button icon="plus" onClick={() => setEditingRole('new')}>New role</Button>
            ) : (
              <Button icon="mail" onClick={() => setInviting(true)}>Invite staff member</Button>
            )}
          </EditOnly>
        }
      />
      <Tabs label="Staff and roles" value={tab} onChange={setTab} tabs={tabs.map(({ id, label }) => ({ id, label }))} />
      <TabPanel id="staff" active={tab === 'staff'}>
        <StaffTab />
      </TabPanel>
      <TabPanel id="roles" active={tab === 'roles'}>
        <RolesTab onEdit={setEditingRole} />
      </TabPanel>

      {inviting && <InviteModal onClose={() => setInviting(false)} />}
      {editingRole && <RoleEditor role={editingRole === 'new' ? null : editingRole} onClose={() => setEditingRole(null)} />}
    </div>
  );
}

/* ---------------------------------------------------------------- staff tab */

function StaffTab() {
  const me = useAppSelector((state) => state.auth.user);
  const { data, isLoading, isError, refetch } = useGetUsersQuery({ staff: true, limit: 100 });
  const { data: rolesData } = useGetStaffRolesQuery();
  const roles = useMemo(() => new Map((rolesData?.data ?? []).map((role) => [role._id, role])), [rolesData]);
  const [resend] = useResendStaffInviteMutation();
  const [updateUser] = useUpdateUserMutation();
  const confirm = useConfirm();
  const [changing, setChanging] = useState<User | null>(null);
  const staff = data?.data.data ?? [];

  const resendInvite = async (user: User) => {
    try {
      const response = await resend(user._id).unwrap();
      if (response.data.emailed) toast.success(`New invitation sent to ${user.email}. The old link no longer works.`);
      else toast.warning('The invitation could not be emailed. Check the email settings, then try again.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not resend the invitation'));
    }
  };

  const toggleActive = async (user: User) => {
    const deactivate = user.isActive;
    if (deactivate) {
      const ok = await confirm({
        title: `Deactivate ${user.name || user.email}?`,
        message: 'They are signed out and cannot sign in until you activate the account again.',
        confirmLabel: 'Deactivate',
        danger: true,
      });
      if (!ok) return;
    }
    try {
      await updateUser({ id: user._id, body: { isActive: !user.isActive } }).unwrap();
      toast.success(deactivate ? 'Account deactivated' : 'Account activated');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not change the account'));
    }
  };

  if (isLoading) return <TableSkeleton rows={5} columns={5} />;
  if (isError) {
    return (
      <Alert tone="danger" title="Could not load staff" action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}>
        You may not have permission to see staff accounts.
      </Alert>
    );
  }
  if (staff.length === 0) {
    return <EmptyState icon="users" title="No staff accounts yet" description="Invite colleagues to give them access to the admin panel." />;
  }

  return (
    <>
      <div className="surface-table">
        <div role="region" aria-label="Staff" tabIndex={0} className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Role</th>
                <th scope="col">2-step</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {staff.map((user) => {
                const access = accessLabel(user, roles);
                const isSelf = user._id === me?._id;
                const pending = invitePending(user);
                return (
                  <tr key={user._id}>
                    <td className="min-w-56">
                      <span className="block font-medium text-heading">
                        {user.name}
                        {isSelf && <span className="ml-1.5 text-xs font-normal text-muted-text">(you)</span>}
                      </span>
                      <span className="block text-xs text-muted-text">{user.email}</span>
                    </td>
                    <td><Badge tone={access.tone}>{access.text}</Badge></td>
                    <td>
                      <Badge tone={user.twoFactorEnabled ? 'success' : 'neutral'} dot>{user.twoFactorEnabled ? 'On' : 'Off'}</Badge>
                    </td>
                    <td className="whitespace-nowrap">
                      {pending ? (
                        <Badge tone="warning" dot>Invited {user.invitedAt ? dateFormat.format(new Date(user.invitedAt)) : ''}</Badge>
                      ) : (
                        <Badge tone={user.isActive ? 'success' : 'neutral'} dot>{user.isActive ? 'Active' : 'Inactive'}</Badge>
                      )}
                    </td>
                    <td className="text-right">
                      <ActionDropdown
                        iconOnly
                        label={`Actions for ${user.name || user.email}`}
                        disabled={isSelf || user.role === 'super_admin'}
                        items={[
                          { label: 'Change role', icon: 'shield', onClick: () => setChanging(user) },
                          { label: 'Resend invitation', icon: 'mail', hidden: !pending, onClick: () => void resendInvite(user) },
                          {
                            label: user.isActive ? 'Deactivate' : 'Activate',
                            icon: user.isActive ? 'lock' : 'checkCircle',
                            variant: user.isActive ? 'danger' : 'success',
                            onClick: () => void toggleActive(user),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-text">
        You cannot change your own access or a super admin&apos;s. Accounts marked &ldquo;Full access (no role)&rdquo; are from before roles existed: give them a role to limit what they can do.
      </p>
      {changing && <ChangeRoleModal user={changing} roles={rolesData?.data ?? []} onClose={() => setChanging(null)} />}
    </>
  );
}

function ChangeRoleModal({ user, roles, onClose }: { user: User; roles: StaffRole[]; onClose: () => void }) {
  const myRole = useAppSelector((state) => state.auth.user?.role);
  const [assign, { isLoading }] = useAssignStaffRoleMutation();
  const [value, setValue] = useState<string>(user.staffRole ?? '');
  const canGiveFullAccess = myRole === 'super_admin' && user.role === 'admin';

  const options = [
    ...roles.map((role) => ({ value: role._id, label: role.name })),
    ...(canGiveFullAccess ? [{ value: '', label: 'Full access (no role)' }] : []),
  ];

  const save = async () => {
    try {
      await assign({ userId: user._id, staffRoleId: value || null }).unwrap();
      toast.success('Role changed. It applies from their next action.');
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not change the role'));
    }
  };

  return (
    <Modal
      open
      title={`Change role for ${user.name || user.email}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={isLoading} loadingText="Saving…" disabled={!canGiveFullAccess && !value} onClick={() => void save()}>Save role</Button>
        </>
      }
    >
      <div className="space-y-3">
        <FormField label="Role" htmlFor="change-role">
          <AnimatedSelect aria-label="Role" value={value} onChange={setValue} options={options} placeholder="Choose a role" />
        </FormField>
        <p className="text-sm text-secondary-text">You can only give roles whose rights you have yourself.</p>
      </div>
    </Modal>
  );
}

function InviteModal({ onClose }: { onClose: () => void }) {
  const { data: rolesData, isLoading: rolesLoading } = useGetStaffRolesQuery();
  const [invite, { isLoading }] = useInviteStaffMutation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState('');
  const roles = rolesData?.data ?? [];
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const valid = name.trim().length >= 2 && emailValid && Boolean(roleId);

  const submit = async () => {
    try {
      const response = await invite({ name: name.trim(), email: email.trim(), staffRoleId: roleId }).unwrap();
      if (response.data.emailed) toast.success(`Invitation sent to ${email.trim()}.`);
      else toast.warning('The account was created, but the invitation email could not be sent. Use “Resend invitation” once email works.');
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not invite this person'));
    }
  };

  return (
    <Modal
      open
      title="Invite a staff member"
      description="They get an email with a link to choose their own password. The link works once and expires in 7 days."
      onClose={onClose}
      closeOnBackdrop={false}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button icon="mail" loading={isLoading} loadingText="Sending…" disabled={!valid} onClick={() => void submit()}>Send invitation</Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) void submit();
        }}
      >
        <FormField label="Full name" htmlFor="invite-name" required>
          <FormInput id="invite-name" autoFocus autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
        </FormField>
        <FormField label="Work email" htmlFor="invite-email" required error={email && !emailValid ? 'Enter a valid email address' : undefined}>
          <FormInput id="invite-email" type="email" autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} />
        </FormField>
        <FormField label="Role" htmlFor="invite-role" required hint="Sets what they can see and change. You can change it later.">
          {rolesLoading ? (
            <SkeletonText lines={1} />
          ) : (
            <AnimatedSelect
              aria-label="Role"
              value={roleId}
              onChange={setRoleId}
              placeholder="Choose a role"
              options={roles.map((role) => ({ value: role._id, label: role.name }))}
            />
          )}
        </FormField>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

/* ---------------------------------------------------------------- roles tab */

function RolesTab({ onEdit }: { onEdit: (role: StaffRole) => void }) {
  const { data, isLoading, isError, refetch } = useGetStaffRolesQuery();
  const { data: catalogData } = useGetPermissionCatalogQuery();
  const [remove] = useDeleteStaffRoleMutation();
  const confirm = useConfirm();
  const roles = data?.data ?? [];
  const areas = catalogData?.data ?? [];

  const deleteRole = async (role: StaffRole) => {
    const ok = await confirm({
      title: `Delete the role “${role.name}”?`,
      message: 'This cannot be undone. Roles that are still assigned to someone cannot be deleted.',
      confirmLabel: 'Delete role',
      danger: true,
    });
    if (!ok) return;
    try {
      await remove(role._id).unwrap();
      toast.success('Role deleted');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete the role'));
    }
  };

  if (isLoading) return <SkeletonText lines={8} />;
  if (isError) {
    return (
      <Alert tone="danger" title="Could not load roles" action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}>
        You may not have permission to see roles.
      </Alert>
    );
  }
  if (roles.length === 0) {
    return <EmptyState icon="shield" title="No roles yet" description="Create a role to decide what staff can see and change." />;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {roles.map((role) => (
        <Card key={role._id}>
          <CardBody className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-heading">{role.name}</h2>
                {role.description && <p className="mt-0.5 text-sm text-secondary-text">{role.description}</p>}
                <p className="mt-1 text-xs text-muted-text">
                  {role.memberCount === 0 ? 'Nobody has this role' : `${role.memberCount} staff member${role.memberCount === 1 ? '' : 's'}`}
                </p>
              </div>
              <ActionDropdown
                iconOnly
                label={`Actions for ${role.name}`}
                items={[
                  { label: 'Edit', icon: 'pencil', onClick: () => onEdit(role) },
                  { label: 'Delete', icon: 'trash', variant: 'danger', onClick: () => void deleteRole(role) },
                ]}
              />
            </div>
            <ul className="flex flex-wrap gap-1.5" aria-label={`Permissions of ${role.name}`}>
              {areas
                .map((area) => [area, levelOf(role.permissions, area.key)] as const)
                .filter(([, level]) => level !== 'none')
                .map(([area, level]) => (
                  <li key={area.key}>
                    <Badge tone={level === 'edit' ? 'brand' : 'neutral'}>
                      {area.label} · {level === 'edit' ? 'edit' : 'view'}
                    </Badge>
                  </li>
                ))}
              {role.permissions.length === 0 && <li className="text-sm text-muted-text">No permissions</li>}
            </ul>
          </CardBody>
        </Card>
      ))}
    </div>
  );
}

function RoleEditor({ role, onClose }: { role: StaffRole | null; onClose: () => void }) {
  const myPermissions = useAppSelector((state) => state.auth.user?.permissions);
  const { data: catalogData, isLoading: catalogLoading } = useGetPermissionCatalogQuery();
  const [create, { isLoading: creating }] = useCreateStaffRoleMutation();
  const [update, { isLoading: updating }] = useUpdateStaffRoleMutation();
  const areas: PermissionAreaInfo[] = catalogData?.data ?? [];
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [levels, setLevels] = useState<Record<string, Level>>(() =>
    Object.fromEntries(
      (['dashboard', 'products', 'orders', 'quotations', 'customers', 'reviews', 'content', 'settings', 'staff'] as PermissionArea[]).map((area) => [
        area,
        levelOf(role?.permissions ?? [], area),
      ]),
    ),
  );

  // Without the list (older session), the server still refuses anything beyond your rights.
  const canGrant = (area: PermissionArea, level: Level) =>
    level === 'none' || !myPermissions || myPermissions.includes(`${area}:${level}` as Permission);

  const save = async () => {
    const body = { name: name.trim(), description: description.trim(), permissions: toPermissions(levels) };
    try {
      if (role) await update({ id: role._id, ...body }).unwrap();
      else await create(body).unwrap();
      toast.success(role ? 'Role saved. Changes apply to its members right away.' : 'Role created');
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save the role'));
    }
  };

  const valid = name.trim().length >= 2;

  return (
    <Modal
      open
      size="lg"
      title={role ? `Edit role: ${role.name}` : 'New role'}
      description={role?.memberCount ? `Changes apply right away to ${role.memberCount} staff member${role.memberCount === 1 ? '' : 's'}.` : undefined}
      onClose={onClose}
      closeOnBackdrop={false}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={creating || updating} loadingText="Saving…" disabled={!valid} onClick={() => void save()}>
            {role ? 'Save role' : 'Create role'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Name" htmlFor="role-name" required>
            <FormInput id="role-name" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
          </FormField>
          <FormField label="Description" htmlFor="role-description">
            <FormTextarea id="role-description" rows={1} maxLength={300} value={description} onChange={(event) => setDescription(event.target.value)} />
          </FormField>
        </div>

        {catalogLoading ? (
          <SkeletonText lines={9} />
        ) : (
          <fieldset>
            <legend className="text-eyebrow">Permissions</legend>
            <div className="mt-2 overflow-x-auto rounded-lg border border-border-default">
              <table className="table-base">
                <thead>
                  <tr>
                    <th scope="col">Area</th>
                    {(['none', 'view', 'edit'] as Level[]).map((level) => (
                      <th key={level} scope="col" className="w-20 text-center capitalize">{level === 'none' ? 'No access' : level}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {areas.map((area) => (
                    <tr key={area.key}>
                      <th scope="row" className="text-left font-normal">
                        <span className="block font-medium text-heading">{area.label}</span>
                        <span className="block text-xs text-muted-text">{area.description}</span>
                      </th>
                      {(['none', 'view', 'edit'] as Level[]).map((level) => {
                        const offered = level === 'none' || area.levels.includes(level);
                        const allowed = canGrant(area.key, level);
                        return (
                          <td key={level} className="text-center">
                            {offered ? (
                              <input
                                type="radio"
                                name={`perm-${area.key}`}
                                className="h-4 w-4"
                                aria-label={`${area.label}: ${level === 'none' ? 'no access' : level}`}
                                checked={levels[area.key] === level}
                                disabled={!allowed}
                                title={allowed ? undefined : 'You do not have this permission yourself'}
                                onChange={() => setLevels((current) => ({ ...current, [area.key]: level }))}
                              />
                            ) : (
                              <span className="text-muted-text" aria-hidden>—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-muted-text">Edit includes view. Greyed-out options are rights you do not have, so you cannot grant them.</p>
          </fieldset>
        )}
      </div>
    </Modal>
  );
}
