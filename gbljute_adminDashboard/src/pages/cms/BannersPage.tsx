import { useState } from 'react';
import { toast } from 'react-toastify';
import { Modal } from '@/components/ui/Modal';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { getErrorMessage } from '@/utils';
import {
  useCreateBannerMutation,
  useDeleteBannerMutation,
  useGetBannersQuery,
  useUpdateBannerMutation,
} from '@/services/api';
import type { HeroBanner, LocalizedText } from '@/types/cms.types';
import { ImageUploader } from '@/components/products/ImageUploader';
import { BilingualInput, CmsPageHeader, ImageField, emptyText } from './cmsForm';

type BannerDraft = {
  image: string;
  leftImage: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  kicker: LocalizedText;
  ctaLabel: LocalizedText;
  ctaHref: string;
  secondaryCtaLabel: LocalizedText;
  secondaryCtaHref: string;
  sortOrder: number;
  isActive: boolean;
};

const emptyDraft = (): BannerDraft => ({
  image: '',
  leftImage: '',
  title: emptyText(),
  subtitle: emptyText(),
  kicker: emptyText(),
  ctaLabel: emptyText(),
  ctaHref: '/products',
  secondaryCtaLabel: emptyText(),
  secondaryCtaHref: '',
  sortOrder: 0,
  isActive: true,
});

const fromBanner = (item: HeroBanner): BannerDraft => ({
  image: item.image,
  leftImage: item.leftImage || '',
  title: item.title ?? emptyText(),
  subtitle: item.subtitle ?? emptyText(),
  kicker: item.kicker ?? emptyText(),
  ctaLabel: item.ctaLabel ?? emptyText(),
  ctaHref: item.ctaHref || '/products',
  secondaryCtaLabel: item.secondaryCtaLabel ?? emptyText(),
  secondaryCtaHref: item.secondaryCtaHref || '',
  sortOrder: item.sortOrder ?? 0,
  isActive: item.isActive !== false,
});

export function BannersPage() {
  const { data, isLoading } = useGetBannersQuery();
  const [createBanner] = useCreateBannerMutation();
  const [updateBanner] = useUpdateBannerMutation();
  const [deleteBanner] = useDeleteBannerMutation();
  const items = data?.data ?? [];
  const [editing, setEditing] = useState<{ id?: string; draft: BannerDraft } | null>(null);

  const save = async () => {
    if (!editing) return;
    if (!editing.draft.image) {
      toast.error('Upload a banner image');
      return;
    }
    try {
      if (editing.id) {
        await updateBanner({ id: editing.id, body: editing.draft }).unwrap();
      } else {
        await createBanner(editing.draft).unwrap();
      }
      toast.success('Banner saved');
      setEditing(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save banner'));
    }
  };

  return (
    <div className="space-y-6">
      <CmsPageHeader
        title="Hero banners"
        hint="The first active banner supplies fixed left text and its optional left image. Active banner images rotate on the right. Edit the images, localized copy, links and order here."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ImageUploader
              label="Upload multiple banners"
              multiple
              onUploaded={(urls) => {
                void (async () => {
                  try {
                    const start = items.length;
                    await Promise.all(
                      urls.map((image, index) =>
                        createBanner({
                          ...emptyDraft(),
                          image,
                          sortOrder: start + index,
                          title: { en: 'New banner', es: 'Nuevo banner' },
                          ctaLabel: { en: 'Shop the collection', es: 'Ver la colección' },
                          ctaHref: '/products',
                        }).unwrap(),
                      ),
                    );
                    toast.success(`${urls.length} banner${urls.length === 1 ? '' : 's'} added`);
                  } catch (error) {
                    toast.error(getErrorMessage(error, 'Could not create banners'));
                  }
                })();
              }}
            />
            <button type="button" className="btn-primary" onClick={() => setEditing({ draft: emptyDraft() })}>
              Add banner
            </button>
          </div>
        }
      />
      {isLoading ? <p className="text-sm text-slate-500">Loading…</p> : null}
      <div className="grid gap-4 md:grid-cols-2">
        {items.map((item) => (
          <article key={item._id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {item.image ? <img src={item.image} alt="" className="h-40 w-full object-cover" /> : null}
            <div className="space-y-2 p-4">
              <p className="font-semibold">{item.title?.en || item.title?.es || 'Untitled'}</p>
              <p className="text-sm text-slate-500">{item.ctaLabel?.en} → {item.ctaHref}</p>
              <div className="flex gap-3 text-sm">
                <button type="button" className="text-primary-600" onClick={() => setEditing({ id: item._id, draft: fromBanner(item) })}>
                  Edit
                </button>
                <button
                  type="button"
                  className="text-red-600"
                  onClick={() => {
                    void deleteBanner(item._id);
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      <Modal open={Boolean(editing)} title={editing?.id ? 'Edit banner' : 'Add banner'} onClose={() => setEditing(null)} size="lg">
        {editing ? (
          <div className="space-y-4">
            <ImageField
              label="Banner image"
              url={editing.draft.image}
              onChange={(image) => setEditing({ ...editing, draft: { ...editing.draft, image } })}
            />
            <ImageField
              label="Left hero image (first active banner only)"
              url={editing.draft.leftImage}
              onChange={(leftImage) => setEditing({ ...editing, draft: { ...editing.draft, leftImage } })}
            />
            <BilingualInput
              label="Kicker"
              value={editing.draft.kicker}
              onChange={(kicker) => setEditing({ ...editing, draft: { ...editing.draft, kicker } })}
            />
            <BilingualInput
              label="Title"
              required
              value={editing.draft.title}
              onChange={(title) => setEditing({ ...editing, draft: { ...editing.draft, title } })}
            />
            <BilingualInput
              label="Subtitle"
              textarea
              value={editing.draft.subtitle}
              onChange={(subtitle) => setEditing({ ...editing, draft: { ...editing.draft, subtitle } })}
            />
            <BilingualInput
              label="Button title"
              value={editing.draft.ctaLabel}
              onChange={(ctaLabel) => setEditing({ ...editing, draft: { ...editing.draft, ctaLabel } })}
            />
            <FormField label="Button path">
              <FormInput
                value={editing.draft.ctaHref}
                placeholder="/products"
                onChange={(event) =>
                  setEditing({ ...editing, draft: { ...editing.draft, ctaHref: event.target.value } })
                }
              />
            </FormField>
            <BilingualInput
              label="Second button title"
              value={editing.draft.secondaryCtaLabel}
              onChange={(secondaryCtaLabel) =>
                setEditing({ ...editing, draft: { ...editing.draft, secondaryCtaLabel } })
              }
            />
            <FormField label="Second button path">
              <FormInput
                value={editing.draft.secondaryCtaHref}
                placeholder="/wholesale"
                onChange={(event) =>
                  setEditing({
                    ...editing,
                    draft: { ...editing.draft, secondaryCtaHref: event.target.value },
                  })
                }
              />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Sort order">
                <FormInput
                  type="number"
                  value={editing.draft.sortOrder}
                  onChange={(event) =>
                    setEditing({
                      ...editing,
                      draft: { ...editing.draft, sortOrder: Number(event.target.value) || 0 },
                    })
                  }
                />
              </FormField>
              <label className="flex items-center gap-2 pt-7 text-sm">
                <input
                  type="checkbox"
                  checked={editing.draft.isActive}
                  onChange={(event) =>
                    setEditing({ ...editing, draft: { ...editing.draft, isActive: event.target.checked } })
                  }
                />
                Active
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="button" className="btn-primary" onClick={() => void save()}>
                Save
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
