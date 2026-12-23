import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Icon,
  IconButton,
  HeadlessSelect,
  Modal,
  Skeleton,
  useConfirm,
} from '@/components/ui';
import { getErrorMessage } from '@/utils';
import {
  useCreateBannerMutation,
  useDeleteBannerMutation,
  useGetBannersQuery,
  useUpdateBannerMutation,
} from '@/services/api';
import type { HeroAppearance, HeroBanner, HeroLayout, LocalizedText } from '@/types/cms.types';
import { ImageUploader } from '@/components/products/ImageUploader';
import { BilingualInput, CmsPageHeader, ImageField } from './cmsForm';
import { emptyText, isSafeLink } from './cmsUtils';

type BannerDraft = {
  image: string;
  leftImage: string;
  leftBottomImage: string;
  leftTopHref: string;
  leftBottomHref: string;
  tabletImage: string;
  mobileImage: string;
  layout: HeroLayout;
  appearance: HeroAppearance;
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

const defaultLayout: HeroLayout = {
  desktopHeight: 720, tabletHeight: 560, mobileCardHeight: 300,
  desktopWidth: 100, tabletWidth: 100, mobileWidth: 100,
  leftColumnWidth: 34, gap: 24, autoplayMs: 5500,
  showArrows: true, showDots: true,
};
const defaultAppearance: HeroAppearance = {
  showCopy: true, titleSize: 64, tabletTitleSize: 48, mobileTitleSize: 30,
  subtitleSize: 20, mobileSubtitleSize: 16,
  titleColor: '#ffffff', subtitleColor: '#ffffff', kickerColor: '#f4e8d4',
  buttonBackground: '#ffffff', buttonColor: '#17221d', secondaryButtonColor: '#ffffff',
  overlayOpacity: 30, contentX: 6, contentY: 8, buttonX: 6, buttonY: 8,
  textAlign: 'left', imageFit: 'cover', imagePositionX: 50, imagePositionY: 50,
};

const emptyDraft = (sortOrder = 0): BannerDraft => ({
  image: '',
  leftImage: '',
  leftBottomImage: '',
  leftTopHref: '',
  leftBottomHref: '',
  tabletImage: '',
  mobileImage: '',
  layout: { ...defaultLayout },
  appearance: { ...defaultAppearance },
  title: emptyText(),
  subtitle: emptyText(),
  kicker: emptyText(),
  ctaLabel: emptyText(),
  ctaHref: '/products',
  secondaryCtaLabel: emptyText(),
  secondaryCtaHref: '',
  sortOrder,
  isActive: true,
});

const fromBanner = (item: HeroBanner): BannerDraft => ({
  image: item.image,
  leftImage: item.leftImage || '',
  leftBottomImage: item.leftBottomImage || '',
  leftTopHref: item.leftTopHref || '',
  leftBottomHref: item.leftBottomHref || '',
  tabletImage: item.tabletImage || '',
  mobileImage: item.mobileImage || '',
  layout: { ...defaultLayout, ...item.layout },
  appearance: { ...defaultAppearance, ...item.appearance },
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

function validate(draft: BannerDraft) {
  const errors: Partial<Record<'image' | 'title' | 'ctaHref' | 'secondaryCtaHref', string>> = {};
  if (!draft.image) errors.image = 'Upload a banner image';
  if (!draft.title.en.trim()) errors.title = 'Enter the English title';
  if (!isSafeLink(draft.ctaHref)) errors.ctaHref = 'Use a path starting with / or an https:// address';
  if (draft.secondaryCtaHref.trim() && !isSafeLink(draft.secondaryCtaHref)) {
    errors.secondaryCtaHref = 'Use a path starting with / or an https:// address';
  } else if (draft.secondaryCtaLabel.en.trim() && !draft.secondaryCtaHref.trim()) {
    errors.secondaryCtaHref = 'Add a link for the second button, or clear its label';
  }
  return errors;
}

export function BannersPage() {
  const { data, isLoading, isError, refetch } = useGetBannersQuery();
  const [createBanner, { isLoading: creating }] = useCreateBannerMutation();
  const [updateBanner, { isLoading: updating }] = useUpdateBannerMutation();
  const [deleteBanner] = useDeleteBannerMutation();
  const confirm = useConfirm();
  const items = useMemo(
    () => [...(data?.data ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [data],
  );
  const [editing, setEditing] = useState<{ id?: string; draft: BannerDraft } | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);

  const activeCount = items.filter((item) => item.isActive !== false).length;
  const nextOrder = items.length ? Math.max(...items.map((item) => item.sortOrder ?? 0)) + 1 : 0;
  const errors = editing ? validate(editing.draft) : {};
  const shownErrors = submitted ? errors : {};

  const patch = (next: Partial<BannerDraft>) =>
    setEditing((current) => current && { ...current, draft: { ...current.draft, ...next } });

  const open = (value: { id?: string; draft: BannerDraft }) => {
    setSubmitted(false);
    setEditing(value);
  };

  const save = async () => {
    if (!editing) return;
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    const body = {
      ...editing.draft,
      ctaHref: editing.draft.ctaHref.trim(),
      secondaryCtaHref: editing.draft.secondaryCtaHref.trim(),
    };
    try {
      if (editing.id) await updateBanner({ id: editing.id, body }).unwrap();
      else await createBanner(body).unwrap();
      toast.success('Banner saved');
      setEditing(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save banner'));
    }
  };

  const bulkCreate = async (urls: string[]) => {
    const results = await Promise.allSettled(
      urls.map((image, index) =>
        createBanner({
          ...emptyDraft(nextOrder + index),
          image,
          title: { ...emptyText(), en: 'New banner' },
          ctaLabel: { ...emptyText(), en: 'Explore the collection' },
          // Hidden until the text is written, so placeholder banners never go live.
          isActive: false,
        }).unwrap(),
      ),
    );
    const added = results.filter((result) => result.status === 'fulfilled').length;
    const failed = results.length - added;
    if (added) toast.success(`${added} banner${added === 1 ? '' : 's'} added as hidden. Edit the text, then show ${added === 1 ? 'it' : 'them'}.`);
    if (failed) toast.error(`${failed} banner${failed === 1 ? '' : 's'} could not be created`);
  };

  const toggleActive = async (item: HeroBanner) => {
    setToggling(item._id);
    try {
      await updateBanner({ id: item._id, body: { isActive: item.isActive === false } }).unwrap();
      toast.success(item.isActive === false ? 'Banner shown on the home page' : 'Banner hidden');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update banner'));
    } finally {
      setToggling(null);
    }
  };

  const remove = async (item: HeroBanner) => {
    const ok = await confirm({
      title: 'Delete this banner?',
      message: `“${item.title?.en || 'Untitled'}” is removed from the home page and cannot be restored. To take it down for now, hide it instead.`,
      confirmLabel: 'Delete banner',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteBanner(item._id).unwrap();
      toast.success('Banner deleted');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete banner'));
    }
  };

  const draft = editing?.draft;

  return (
    <div className="space-y-6">
      <CmsPageHeader
        title="Hero banners"
        hint="Shown banners rotate in the hero at the top of the home page, in order. Each has a landscape image for wide screens and an optional portrait image for phones."
        action={
          <>
            <ImageUploader
              label="Upload several"
              guide="heroBanner"
              multiple
              onUploaded={(urls) => void bulkCreate(urls)}
            />
            <Button icon="plus" onClick={() => open({ draft: emptyDraft(nextOrder) })}>
              Add banner
            </Button>
          </>
        }
      />

      {isError && (
        <Alert
          tone="danger"
          title="Could not load banners"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        />
      )}

      {!isLoading && items.length > 0 && activeCount === 0 && (
        <Alert tone="warning" title="No banner is shown">
          The home page hero has nothing to display. Show at least one banner.
        </Alert>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="surface-card overflow-hidden">
              <Skeleton className="aspect-[16/7] w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="surface-card">
          <EmptyState
            icon="image"
            title="No banners yet"
            description="Add a banner with a landscape image and a short headline for the home page hero."
            action={<Button icon="plus" onClick={() => open({ draft: emptyDraft(0) })}>Add banner</Button>}
          />
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item, position) => {
            const shown = item.isActive !== false;
            const title = item.title?.en || 'Untitled';
            return (
              <li key={item._id} className={`surface-card flex flex-col overflow-hidden ${shown ? '' : 'opacity-80'}`}>
                <div className="relative aspect-[16/7] bg-surface-foreground">
                  {item.image ? (
                    <img src={item.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-text">
                      <Icon name="image" size={28} />
                    </div>
                  )}
                  <span className="absolute left-3 top-3 rounded-md bg-ink/75 px-2 py-0.5 text-xs font-medium tabular-nums text-white">
                    #{position + 1}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={shown ? 'success' : 'neutral'} dot>{shown ? 'Shown' : 'Hidden'}</Badge>
                      {item.leftImage ? (
                        <Badge tone="info">Mobile image</Badge>
                      ) : (
                        <Badge tone="warning">No mobile image</Badge>
                      )}
                    </div>
                    <p className="mt-2 truncate font-semibold text-heading" title={title}>{title}</p>
                    {item.ctaLabel?.en && (
                      <p className="mt-0.5 truncate text-sm text-secondary-text">
                        {item.ctaLabel.en} <span aria-hidden="true">→</span>{' '}
                        <span className="font-mono text-xs">{item.ctaHref}</span>
                      </p>
                    )}
                  </div>
                  <div className="mt-auto flex items-center gap-1 border-t border-border-default pt-3">
                    <Button
                      size="sm"
                      variant="ghost"
                      icon="eye"
                      loading={toggling === item._id}
                      onClick={() => void toggleActive(item)}
                    >
                      {shown ? 'Hide' : 'Show'}
                    </Button>
                    <span className="flex-1" />
                    <IconButton icon="pencil" variant="ghost" size="sm" label={`Edit ${title}`} onClick={() => open({ id: item._id, draft: fromBanner(item) })} />
                    <IconButton icon="trash" variant="ghost" size="sm" label={`Delete ${title}`} onClick={() => void remove(item)} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={Boolean(editing)}
        title={editing?.id ? 'Edit banner' : 'Add banner'}
        description="Enter text in English; the other languages are translated on save."
        onClose={() => setEditing(null)}
        closeOnBackdrop={false}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" form="banner-form" loading={creating || updating} loadingText="Saving…">
              Save banner
            </Button>
          </>
        }
      >
        {draft ? (
          <form
            id="banner-form"
            noValidate
            className="space-y-6"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            {submitted && Object.keys(errors).length > 0 && (
              <Alert tone="danger" title="Some fields need attention">
                {Object.values(errors).join(' · ')}
              </Alert>
            )}

            <section className="space-y-4" aria-labelledby="banner-images">
              <h3 id="banner-images" className="text-eyebrow">Images</h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <ImageField label="Landscape image (required)" guide="heroBanner" url={draft.image} onChange={(image) => patch({ image })} />
                  {shownErrors.image && <p className="mt-1 text-sm text-error">{shownErrors.image}</p>}
                </div>
                <ImageField
                  label="Portrait image for phones"
                  guide="heroMobileImage"
                  url={draft.leftImage}
                  onChange={(leftImage) => patch({ leftImage })}
                />
                <ImageField label="Alternative mobile card image" url={draft.mobileImage} onChange={(mobileImage) => patch({ mobileImage })} />
                <ImageField label="Tablet image" url={draft.tabletImage} onChange={(tabletImage) => patch({ tabletImage })} />
                <ImageField label="Left bottom image" url={draft.leftBottomImage} onChange={(leftBottomImage) => patch({ leftBottomImage })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Left top image link"><FormInput value={draft.leftTopHref} onChange={(event) => patch({ leftTopHref: event.target.value })} /></FormField>
                <FormField label="Left bottom image link"><FormInput value={draft.leftBottomHref} onChange={(event) => patch({ leftBottomHref: event.target.value })} /></FormField>
              </div>
            </section>

            <section className="space-y-4 border-t border-border-default pt-5" aria-label="Hero layout settings">
              <h3 className="text-eyebrow">Responsive layout settings</h3>
              <p className="text-xs text-muted-text">Saved for this banner. The current full-width homepage uses its landscape and portrait images.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {([
                  ['desktopHeight', 'Laptop height (px)', 320, 1200], ['tabletHeight', 'Tablet height (px)', 300, 1000],
                  ['mobileCardHeight', 'Mobile height (px)', 180, 900], ['desktopWidth', 'Laptop width (%)', 50, 100],
                  ['tabletWidth', 'Tablet width (%)', 50, 100], ['mobileWidth', 'Mobile width (%)', 50, 100],
                  ['leftColumnWidth', 'Left column width (%)', 20, 70], ['gap', 'Image gap (px)', 0, 80],
                  ['autoplayMs', 'Carousel speed (ms)', 1500, 30000],
                ] as const).map(([key, label, min, max]) => <FormField key={key} label={label}>
                  <FormInput type="number" min={min} max={max} value={draft.layout[key]}
                    onChange={(event) => patch({ layout: { ...draft.layout, [key]: Number(event.target.value) } })} />
                </FormField>)}
                {(['showArrows', 'showDots'] as const).map((key) => <label key={key} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={draft.layout[key]} onChange={(event) => patch({ layout: { ...draft.layout, [key]: event.target.checked } })} />
                  {key === 'showArrows' ? 'Show arrows' : 'Show dots'}
                </label>)}
              </div>
            </section>

            <section className="space-y-4 border-t border-border-default pt-5" aria-label="Hero appearance settings">
              <h3 className="text-eyebrow">Text and button appearance</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={draft.appearance.showCopy}
                  onChange={(event) => patch({ appearance: { ...draft.appearance, showCopy: event.target.checked } })} />Show text and buttons over image</label>
                {([
                  ['titleSize', 'Laptop title size (px)', 16, 120], ['tabletTitleSize', 'Tablet title size (px)', 16, 100],
                  ['mobileTitleSize', 'Mobile title size (px)', 16, 72], ['subtitleSize', 'Subtitle size (px)', 12, 48],
                  ['mobileSubtitleSize', 'Mobile subtitle size (px)', 12, 32], ['overlayOpacity', 'Overlay darkness (%)', 0, 80],
                  ['contentX', 'Text X (%)', 0, 80], ['contentY', 'Text Y (%)', 0, 80],
                  ['buttonX', 'Button X (%)', 0, 80], ['buttonY', 'Button from bottom (%)', 0, 80],
                  ['imagePositionX', 'Image focal point X (%)', 0, 100], ['imagePositionY', 'Image focal point Y (%)', 0, 100],
                ] as const).map(([key, label, min, max]) => <FormField key={key} label={label}>
                  <FormInput type="number" min={min} max={max} value={draft.appearance[key]}
                    onChange={(event) => patch({ appearance: { ...draft.appearance, [key]: Number(event.target.value) } })} />
                </FormField>)}
                {([
                  ['titleColor', 'Title color'], ['subtitleColor', 'Subtitle color'], ['kickerColor', 'Kicker color'],
                  ['buttonBackground', 'Button background'], ['buttonColor', 'Button text'], ['secondaryButtonColor', 'Second button text'],
                ] as const).map(([key, label]) => <FormField key={key} label={label}>
                  <FormInput type="color" value={draft.appearance[key]}
                    onChange={(event) => patch({ appearance: { ...draft.appearance, [key]: event.target.value } })} />
                </FormField>)}
                <FormField label="Text alignment">
                  <HeadlessSelect aria-label="Text alignment" value={draft.appearance.textAlign}
                    onChange={(value) => patch({ appearance: { ...draft.appearance, textAlign: value as HeroAppearance['textAlign'] } })}
                    options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }]} />
                </FormField>
                <FormField label="Image fitting">
                  <HeadlessSelect aria-label="Image fitting" value={draft.appearance.imageFit}
                    onChange={(value) => patch({ appearance: { ...draft.appearance, imageFit: value as HeroAppearance['imageFit'] } })}
                    options={[{ value: 'cover', label: 'Cover' }, { value: 'contain', label: 'Contain' }]} />
                </FormField>
              </div>
            </section>

            <section className="space-y-4 border-t border-border-default pt-5" aria-labelledby="banner-text">
              <h3 id="banner-text" className="text-eyebrow">Text</h3>
              <BilingualInput label="Kicker" value={draft.kicker} onChange={(kicker) => patch({ kicker })} hint="Short line above the title, e.g. “New collection”." />
              <div>
                <BilingualInput label="Title" required value={draft.title} onChange={(title) => patch({ title })} />
                {shownErrors.title && <p className="mt-1 text-sm text-error">{shownErrors.title}</p>}
              </div>
              <BilingualInput label="Subtitle" textarea value={draft.subtitle} onChange={(subtitle) => patch({ subtitle })} />
            </section>

            <section className="space-y-4 border-t border-border-default pt-5" aria-labelledby="banner-buttons">
              <h3 id="banner-buttons" className="text-eyebrow">Buttons</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <BilingualInput label="Main button label" value={draft.ctaLabel} onChange={(ctaLabel) => patch({ ctaLabel })} />
                <FormField label="Main button link" htmlFor="banner-cta" required error={shownErrors.ctaHref} hint="e.g. /products">
                  <FormInput id="banner-cta" value={draft.ctaHref} placeholder="/products" aria-invalid={Boolean(shownErrors.ctaHref) || undefined} onChange={(event) => patch({ ctaHref: event.target.value })} />
                </FormField>
                <BilingualInput label="Second button label" value={draft.secondaryCtaLabel} onChange={(secondaryCtaLabel) => patch({ secondaryCtaLabel })} hint="Optional" />
                <FormField label="Second button link" htmlFor="banner-cta2" error={shownErrors.secondaryCtaHref} hint="Optional, e.g. /wholesale">
                  <FormInput id="banner-cta2" value={draft.secondaryCtaHref} placeholder="/wholesale" aria-invalid={Boolean(shownErrors.secondaryCtaHref) || undefined} onChange={(event) => patch({ secondaryCtaHref: event.target.value })} />
                </FormField>
              </div>
            </section>

            <section className="grid gap-4 border-t border-border-default pt-5 sm:grid-cols-2" aria-label="Publishing">
              <FormField label="Order" htmlFor="banner-order" hint="Lower numbers show first.">
                <FormInput
                  id="banner-order"
                  type="number"
                  min={0}
                  step={1}
                  value={draft.sortOrder}
                  onChange={(event) => patch({ sortOrder: Math.max(0, Math.trunc(Number(event.target.value) || 0)) })}
                />
              </FormField>
              <label className="flex items-center gap-2 self-center text-sm text-heading sm:pt-6">
                <input type="checkbox" className="h-4 w-4" checked={draft.isActive} onChange={(event) => patch({ isActive: event.target.checked })} />
                Show on the home page
              </label>
            </section>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
