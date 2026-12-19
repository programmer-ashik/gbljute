import { useState } from 'react';
import { toast } from 'react-toastify';
import {
  useCreateTemplateMutation,
  useDeleteTemplateMutation,
  useGetTemplatesQuery,
  useUpdateTemplateMutation,
} from '@/services/api';
import { ImageUploader } from '@/components/products/ImageUploader';
import { ImageField } from '@/components/media/ImageField';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import { getErrorMessage } from '@/utils';
import type { DesignPosition, DesignTemplate } from '@/types';
import { useDestroyUploadedMedia } from '@/hooks/useDestroyUploadedMedia';
import {
  ActionDropdown,
  Alert,
  Badge,
  Button,
  EmptyState,
  Icon,
  IconButton,
  LoadingRegion,
  Modal,
  PageHeader,
  Skeleton,
  useConfirm,
} from '@/components/ui';
import { EditOnly } from '@/components/auth/ReadOnly';

const POSITIONS: DesignPosition[] = ['front', 'back', 'side', 'handle'];

/** True when the browser understands the text as a colour (e.g. "natural", "#c4a574"). */
const isCssColour = (value: string) => typeof CSS !== 'undefined' && CSS.supports('color', value);

const emptyForm = {
  name: '',
  description: '',
  category: '',
  previewImage: '',
  designFiles: [] as Array<{ url: string; kind: 'svg' | 'png' | 'ai' | 'pdf'; name?: string }>,
  colors: '',
  positions: ['front'] as DesignPosition[],
  isActive: true,
};

export function TemplatesPage() {
  const { data, isLoading, isError, refetch } = useGetTemplatesQuery({ includeInactive: true });
  const confirm = useConfirm();
  const [formOpen, setFormOpen] = useState(false);
  const [nameError, setNameError] = useState('');
  const [createTemplate, { isLoading: creating }] = useCreateTemplateMutation();
  const [updateTemplate, { isLoading: updating }] = useUpdateTemplateMutation();
  const [deleteTemplate] = useDeleteTemplateMutation();
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const templates = data?.data ?? [];
  const destroyUploadedMedia = useDestroyUploadedMedia();

  const reset = () => {
    setEditing(null);
    setForm(emptyForm);
    setNameError('');
    setFormOpen(false);
  };

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setNameError('');
    setFormOpen(true);
  };

  const remove = async (template: DesignTemplate) => {
    const ok = await confirm({
      title: `Delete “${template.name}”?`,
      message: 'Buyers can no longer choose this template when customising a product.',
      confirmLabel: 'Delete template',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteTemplate(template._id).unwrap();
      toast.success('Template deleted');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete template'));
    }
  };

  const onSave = async () => {
    if (!form.name.trim()) {
      setNameError('Give the template a name');
      return;
    }
    const payload = {
      name: form.name.trim(),
      description: form.description,
      category: form.category,
      previewImage: form.previewImage,
      designFiles: form.designFiles,
      colors: form.colors
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      positions: form.positions,
      isActive: form.isActive,
    };
    try {
      if (editing) {
        await updateTemplate({ id: editing, body: payload }).unwrap();
        toast.success('Template updated');
      } else {
        await createTemplate(payload).unwrap();
        toast.success('Template created');
      }
      reset();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save template'));
    }
  };

  const load = (template: DesignTemplate) => {
    setEditing(template._id);
    setForm({
      name: template.name,
      description: template.description ?? '',
      category: template.category ?? '',
      previewImage: template.previewImage ?? '',
      designFiles: template.designFiles ?? [],
      colors: (template.colors ?? []).join(', '),
      positions: template.positions?.length ? template.positions : ['front'],
      isActive: template.isActive,
    });
    setNameError('');
    setFormOpen(true);
  };

  const togglePosition = (position: DesignPosition) => {
    setForm((current) => ({
      ...current,
      positions: current.positions.includes(position)
        ? current.positions.filter((item) => item !== position)
        : [...current.positions, position],
    }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Design templates"
        description="Print artwork buyers can pick when they customise a product."
        actions={
          <EditOnly>
          <Button icon="plus" onClick={openNew}>
            New template
          </Button>
          </EditOnly>
        }
      />

      {isLoading ? (
        <LoadingRegion label="Loading templates…">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="surface-card overflow-hidden">
                <Skeleton className="aspect-square w-full rounded-none" />
                <div className="space-y-2 p-4">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        </LoadingRegion>
      ) : isError ? (
        <Alert
          tone="danger"
          title="Templates could not be loaded"
          action={
            <Button variant="secondary" size="sm" icon="refresh" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        />
      ) : templates.length === 0 ? (
        <div className="surface-card">
          <EmptyState
            icon="palette"
            title="No design templates yet"
            description="Add logos, patterns or prints that buyers can place on customisable bags."
            action={<EditOnly><Button size="sm" icon="plus" onClick={openNew}>New template</Button></EditOnly>}
          />
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {templates.map((template) => (
            <li key={template._id} className="surface-card group flex flex-col overflow-hidden">
              <button
                type="button"
                onClick={() => load(template)}
                className="relative block aspect-square w-full overflow-hidden bg-surface-foreground"
                aria-label={`Edit ${template.name}`}
              >
                {template.previewImage ? (
                  <img src={template.previewImage} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-muted-text">
                    <Icon name="image" size={28} />
                  </span>
                )}
                <span className="absolute left-3 top-3">
                  <Badge tone={template.isActive ? 'success' : 'neutral'} dot>
                    {template.isActive ? 'Active' : 'Hidden'}
                  </Badge>
                </span>
              </button>
              <div className="flex flex-1 flex-col gap-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-heading">{template.name}</p>
                    <p className="truncate text-xs text-muted-text">
                      {template.category || 'No category'} · {template.designFiles?.length ?? 0}{' '}
                      {(template.designFiles?.length ?? 0) === 1 ? 'file' : 'files'}
                    </p>
                  </div>
                  <ActionDropdown
                    iconOnly
                    label={`Actions for ${template.name}`}
                    items={[
                      { label: 'Edit', icon: 'pencil', onClick: () => load(template) },
                      { label: 'Delete', icon: 'trash', variant: 'danger', onClick: () => void remove(template) },
                    ]}
                  />
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-1.5">
                  {(template.positions ?? []).map((position) => (
                    <Badge key={position} className="capitalize">{position}</Badge>
                  ))}
                  {(template.colors ?? []).slice(0, 6).map((colour) =>
                    isCssColour(colour) ? (
                      <span
                        key={colour}
                        title={colour}
                        className="h-4 w-4 rounded-full ring-1 ring-border-strong"
                        style={{ backgroundColor: colour }}
                      >
                        <span className="sr-only">{colour}</span>
                      </span>
                    ) : (
                      <Badge key={colour} tone="jute">{colour}</Badge>
                    ),
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={formOpen}
        title={editing ? `Edit “${form.name || 'template'}”` : 'New design template'}
        onClose={reset}
        size="lg"
        closeOnBackdrop={false}
        footer={
          <>
            <Button variant="ghost" onClick={reset}>
              Cancel
            </Button>
            <Button type="submit" form="template-form" loading={creating || updating} loadingText="Saving…">
              {editing ? 'Save changes' : 'Create template'}
            </Button>
          </>
        }
      >
        <form
          id="template-form"
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            void onSave();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Name" htmlFor="tpl-name" required error={nameError}>
              <FormInput
                id="tpl-name"
                value={form.name}
                error={Boolean(nameError)}
                onChange={(event) => {
                  setForm({ ...form, name: event.target.value });
                  if (nameError) setNameError('');
                }}
              />
            </FormField>
            <FormField label="Category" htmlFor="tpl-category" hint="For example: Logos, Floral, Christmas">
              <FormInput id="tpl-category" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
            </FormField>
          </div>
          <FormField label="Description" htmlFor="tpl-desc">
            <FormTextarea id="tpl-desc" rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          </FormField>
          <ImageField
            label="Preview image"
            guide="templatePreview"
            url={form.previewImage}
            onChange={(previewImage) => setForm({ ...form, previewImage })}
          />
          <FormField label="Design files">
            <ImageUploader
              label="Upload files"
              guide="templateDesignFile"
              onUploaded={(urls) =>
                setForm((current) => ({
                  ...current,
                  designFiles: [
                    ...current.designFiles,
                    ...urls.map((url) => ({
                      url,
                      kind: (url.toLowerCase().includes('.svg')
                        ? 'svg'
                        : url.toLowerCase().includes('.pdf')
                          ? 'pdf'
                          : url.toLowerCase().includes('.ai')
                            ? 'ai'
                            : 'png') as 'svg' | 'png' | 'ai' | 'pdf',
                    })),
                  ],
                }))
              }
            />
            {form.designFiles.length > 0 && (
              <ul className="mt-3 divide-y divide-border-default rounded-lg border border-border-default">
                {form.designFiles.map((file) => (
                  <li key={file.url} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <Badge tone="info">{file.kind.toUpperCase()}</Badge>
                    <a href={file.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-secondary-text hover:text-heading hover:underline" title={file.url}>
                      {file.name || decodeURIComponent(file.url.split('/').pop() ?? file.url)}
                    </a>
                    <IconButton
                      icon="trash"
                      size="sm"
                      label="Remove file (deletes it from storage)"
                      className="hover:!bg-error-muted hover:!text-error"
                      onClick={() => {
                        void destroyUploadedMedia([file.url]);
                        setForm((current) => ({
                          ...current,
                          designFiles: current.designFiles.filter((item) => item.url !== file.url),
                        }));
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </FormField>
          <FormField label="Colours" htmlFor="tpl-colours" hint="Separate with commas, for example: natural, black, #1f3d2b">
            <FormInput id="tpl-colours" value={form.colors} onChange={(event) => setForm({ ...form, colors: event.target.value })} />
          </FormField>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-heading">Where it can be printed</legend>
            <div className="flex flex-wrap gap-2">
              {POSITIONS.map((position) => {
                const checked = form.positions.includes(position);
                return (
                  <label
                    key={position}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm capitalize transition-colors ${
                      checked ? 'border-accent bg-accent-muted text-heading' : 'border-border-default text-secondary-text hover:border-border-strong'
                    }`}
                  >
                    <input type="checkbox" checked={checked} onChange={() => togglePosition(position)} />
                    {position}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <label className="flex items-center gap-2 text-sm text-primary-text">
            <input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />
            Show this template to buyers
          </label>
        </form>
      </Modal>
    </div>
  );
}
