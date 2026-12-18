import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { useUpdateCataloguePdfTemplateMutation } from '@/services/api';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import { Button, Card, CardBody, CardFooter, CardHeader, buttonClass, Icon } from '@/components/ui';
import type { AppSettings } from '@/types';
import { API_BASE_URL, getErrorMessage } from '@/utils';

type Template = NonNullable<AppSettings['cataloguePdfTemplate']>;
type TextKey = Exclude<keyof Template, 'selectedCategories'>;

const categories = [
  ['bags', 'Bags'],
  ['tote-bags', 'Tote Bags'],
  ['rugs', 'Rugs'],
  ['seagrass-home-decor', 'Seagrass Home Decor'],
  ['jute-home-decor', 'Jute Made Home Decor'],
] as const;

const defaults: Template = {
  coverTitle: 'The E-Catalogue',
  coverSubtitle: 'Jute & Seagrass Collection',
  introduction: 'Explore our published collection by product family.',
  serviceTitle: 'Customisation & special service',
  serviceText: 'Contact our team to discuss materials, sizes, colours and packaging for your project.',
  backTitle: "Let's create together",
  backText: 'Contact our team to discuss the products and specifications for your project.',
  backContactLine: 'GBL Jute · Product enquiries',
  backLinkLabel: 'Contact us',
  selectedCategories: categories.map(([slug]) => slug),
  accentColor: '#223b33',
};

const HEX = /^#[0-9a-f]{6}$/i;

export function CataloguePdfSettings({ settings }: { settings?: AppSettings }) {
  const [template, setTemplate] = useState<Template>(defaults);
  const [baseline, setBaseline] = useState<Template>(defaults);
  const [save, { isLoading }] = useUpdateCataloguePdfTemplateMutation();

  useEffect(() => {
    if (!settings) return;
    const stored = { ...defaults, ...settings.cataloguePdfTemplate };
    setTemplate(stored);
    setBaseline(stored);
  }, [settings]);

  const dirty = useMemo(() => JSON.stringify(template) !== JSON.stringify(baseline), [template, baseline]);
  const noCategories = template.selectedCategories.length === 0;
  const colourInvalid = !HEX.test(template.accentColor);

  const set = (key: keyof Template, value: string | string[]) => setTemplate((old) => ({ ...old, [key]: value }));

  const toggleCategory = (slug: string, checked: boolean) =>
    set(
      'selectedCategories',
      checked ? [...template.selectedCategories, slug] : template.selectedCategories.filter((item) => item !== slug),
    );

  const onSave = async () => {
    try {
      await save(template).unwrap();
      setBaseline(template);
      toast.success('Legacy PDF template saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save PDF template'));
    }
  };

  const input = (key: TextKey, label: string) => (
    <FormField label={label} htmlFor={`legacy-${key}`}>
      <FormInput id={`legacy-${key}`} value={template[key]} onChange={(event) => set(key, event.target.value)} />
    </FormField>
  );

  const textarea = (key: TextKey, label: string) => (
    <FormField label={label} htmlFor={`legacy-${key}`}>
      <FormTextarea
        id={`legacy-${key}`}
        rows={4}
        value={template[key]}
        onChange={(event) => set(key, event.target.value)}
      />
    </FormField>
  );

  return (
    <Card id="catalogue-template" className="scroll-mt-24">
      <CardHeader
        headingLevel={2}
        title="Legacy catalogue PDF"
        description="Controls the older PDF and the staff PDF. The editorial template above controls the public book and the new PDF export."
        actions={
          <a
            href={`${API_BASE_URL}/catalogue/pdf`}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass('secondary', 'sm')}
          >
            <Icon name="externalLink" size={16} />
            Open legacy PDF
          </a>
        }
      />
      <CardBody className="space-y-6">
        <section aria-labelledby="legacy-cover" className="space-y-4">
          <h3 id="legacy-cover" className="text-eyebrow">Cover and introduction</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {input('coverTitle', 'Cover title')}
            {input('coverSubtitle', 'Cover subtitle')}
          </div>
          {textarea('introduction', 'Category introduction')}
          <FormField
            label="Accent colour"
            htmlFor="legacy-accentColor"
            error={colourInvalid ? 'Use a hex colour such as #223b33' : undefined}
          >
            <div className="flex max-w-xs items-center gap-3">
              <input
                type="color"
                aria-label="Pick accent colour"
                value={colourInvalid ? defaults.accentColor : template.accentColor}
                onChange={(event) => set('accentColor', event.target.value)}
                className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-border-default bg-surface-card p-1"
              />
              <FormInput
                id="legacy-accentColor"
                value={template.accentColor}
                aria-invalid={colourInvalid || undefined}
                onChange={(event) => set('accentColor', event.target.value)}
              />
            </div>
          </FormField>
        </section>

        <fieldset className="space-y-3 border-t border-border-default pt-5">
          <legend className="text-eyebrow">Categories on the full catalogue cover</legend>
          <div className="flex flex-wrap gap-2">
            {categories.map(([slug, label]) => {
              const checked = template.selectedCategories.includes(slug);
              return (
                <label
                  key={slug}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                    checked
                      ? 'border-primary-300 bg-primary-50 text-heading'
                      : 'border-border-default text-secondary-text hover:border-primary-200'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={checked}
                    onChange={(event) => toggleCategory(slug, event.target.checked)}
                  />
                  {label}
                </label>
              );
            })}
          </div>
          {noCategories && <p className="text-sm text-error">Choose at least one category.</p>}
        </fieldset>

        <section aria-labelledby="legacy-service" className="space-y-4 border-t border-border-default pt-5">
          <h3 id="legacy-service" className="text-eyebrow">Special service page</h3>
          {input('serviceTitle', 'Heading')}
          {textarea('serviceText', 'Description')}
        </section>

        <section aria-labelledby="legacy-back" className="space-y-4 border-t border-border-default pt-5">
          <h3 id="legacy-back" className="text-eyebrow">Back page</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            {input('backTitle', 'Title')}
            {input('backContactLine', 'Contact line')}
            {input('backLinkLabel', 'Button label')}
          </div>
          {textarea('backText', 'Text')}
        </section>
      </CardBody>
      <CardFooter>
        <span className="mr-auto text-sm text-secondary-text" aria-live="polite">
          {dirty ? 'Unsaved changes' : 'All changes saved'}
        </span>
        <Button
          disabled={isLoading || !dirty || noCategories || colourInvalid}
          loading={isLoading}
          loadingText="Saving…"
          onClick={() => void onSave()}
        >
          Save legacy template
        </Button>
      </CardFooter>
    </Card>
  );
}
