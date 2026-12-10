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
  const { data, isLoading } = useGetTemplatesQuery({ includeInactive: true });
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
  };

  const onSave = async () => {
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
      <div>
        <h2 className="text-page-title">Design templates</h2>
        <p className="text-page-subtitle">Print artwork used on customizable products.</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="surface-card overflow-hidden">
          {isLoading ? (
            <p className="p-6 text-sm text-slate-500">Loading…</p>
          ) : templates.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No templates yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {templates.map((template) => (
                <li key={template._id} className="flex items-center gap-4 p-4">
                  {template.previewImage ? (
                    <img src={template.previewImage} alt="" className="h-16 w-16 rounded object-cover" />
                  ) : (
                    <div className="h-16 w-16 rounded bg-slate-100" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{template.name}</p>
                    <p className="truncate text-sm text-slate-500">
                      {template.category || 'Uncategorized'} · {(template.colors ?? []).join(', ') || 'No colours'}
                    </p>
                  </div>
                  <span className={`text-xs ${template.isActive ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {template.isActive ? 'Active' : 'Inactive'}
                  </span>
                  <button type="button" className="btn-secondary" onClick={() => load(template)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="text-sm text-red-600"
                    onClick={async () => {
                      await deleteTemplate(template._id).unwrap();
                      toast.success('Template deleted');
                    }}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form
          className="surface-card space-y-4 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            void onSave();
          }}
        >
          <h3 className="font-semibold">{editing ? 'Edit template' : 'New template'}</h3>
          <FormField label="Name" required>
            <FormInput value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </FormField>
          <FormField label="Category">
            <FormInput value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
          </FormField>
          <FormField label="Description">
            <FormTextarea
              rows={3}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
          </FormField>
          <ImageField
            label="Preview image"
            url={form.previewImage}
            onChange={(previewImage) => setForm({ ...form, previewImage })}
          />
          <FormField label="Design files">
            <ImageUploader
              label="Upload files"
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
            <ul className="mt-2 space-y-1 text-xs text-slate-500">
              {form.designFiles.map((file) => (
                <li key={file.url} className="flex items-center justify-between gap-2">
                  <span>
                    {file.kind.toUpperCase()} · {file.url.slice(-32)}
                  </span>
                  <button
                    type="button"
                    className="text-red-600"
                    onClick={() => {
                      void destroyUploadedMedia([file.url]);
                      setForm((current) => ({
                        ...current,
                        designFiles: current.designFiles.filter((item) => item.url !== file.url),
                      }));
                    }}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </FormField>
          <FormField label="Colours (comma separated)">
            <FormInput
              value={form.colors}
              onChange={(event) => setForm({ ...form, colors: event.target.value })}
            />
          </FormField>
          <div className="flex flex-wrap gap-3 text-sm">
            {(['front', 'back', 'side', 'handle'] as DesignPosition[]).map((position) => (
              <label key={position} className="flex items-center gap-2 capitalize">
                <input
                  type="checkbox"
                  checked={form.positions.includes(position)}
                  onChange={() => togglePosition(position)}
                />
                {position}
              </label>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
            />
            Active
          </label>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary" disabled={creating || updating}>
              {editing ? 'Update' : 'Create'}
            </button>
            {editing ? (
              <button type="button" className="btn-secondary" onClick={reset}>
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  );
}
