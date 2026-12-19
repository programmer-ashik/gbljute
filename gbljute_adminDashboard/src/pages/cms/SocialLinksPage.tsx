import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { useGetSiteSettingsQuery, useUpdateSiteSettingsMutation } from '@/services/api';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { Alert, Button, Card, CardBody, CardFooter, CardHeader, SkeletonText } from '@/components/ui';
import { getErrorMessage } from '@/utils';
import { CmsPageHeader } from './cmsForm';
import { EditOnly } from '@/components/auth/ReadOnly';

const platforms = ['linkedin', 'instagram', 'facebook', 'youtube'] as const;
type Platform = (typeof platforms)[number];
type Links = Record<Platform, string>;

const meta: Record<Platform, { label: string; placeholder: string }> = {
  linkedin: { label: 'LinkedIn', placeholder: 'https://www.linkedin.com/company/…' },
  instagram: { label: 'Instagram', placeholder: 'https://www.instagram.com/…' },
  facebook: { label: 'Facebook', placeholder: 'https://www.facebook.com/…' },
  youtube: { label: 'YouTube', placeholder: 'https://www.youtube.com/@…' },
};

const emptyLinks = (): Links => ({ instagram: '', youtube: '', facebook: '', linkedin: '' });

const linkError = (value: string) => {
  const url = value.trim();
  if (!url) return undefined;
  try {
    if (new URL(url).protocol !== 'https:') return 'Use an address starting with https://';
  } catch {
    return 'Enter a full web address, starting with https://';
  }
  return undefined;
};

export function SocialLinksPage() {
  const { data, isLoading, isError, refetch } = useGetSiteSettingsQuery();
  const [updateSettings, { isLoading: saving }] = useUpdateSiteSettingsMutation();
  const [links, setLinks] = useState<Links>(emptyLinks);
  const [saved, setSaved] = useState<Links>(emptyLinks);

  useEffect(() => {
    if (!data?.data) return;
    const next = emptyLinks();
    for (const link of data.data.socialLinks ?? []) next[link.platform] = link.url;
    setLinks(next);
    setSaved(next);
  }, [data]);

  const errors = useMemo(
    () => Object.fromEntries(platforms.map((p) => [p, linkError(links[p])])) as Record<Platform, string | undefined>,
    [links],
  );
  const invalid = platforms.some((p) => errors[p]);
  const dirty = platforms.some((p) => links[p].trim() !== saved[p].trim());
  const filled = platforms.filter((p) => links[p].trim()).length;

  const save = async () => {
    if (invalid) return;
    const socialLinks = platforms.flatMap((platform) => {
      const url = links[platform].trim();
      return url ? [{ platform, url }] : [];
    });
    try {
      await updateSettings({ socialLinks }).unwrap();
      setSaved(links);
      toast.success('Social links saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save social links'));
    }
  };

  return (
    <div className="space-y-6">
      <CmsPageHeader
        title="Social links"
        hint="Company profiles shown as icons in the website footer. Leave a field blank to hide that icon."
      />

      {isError && (
        <Alert
          tone="danger"
          title="Could not load the saved links"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        >
          Saving is turned off until they load, so nothing is overwritten.
        </Alert>
      )}

      <Card className="max-w-3xl">
        <CardHeader
          headingLevel={2}
          title="Profiles"
          description={isLoading ? 'Loading…' : `${filled} of ${platforms.length} shown on the website`}
        />
        <CardBody>
          {isLoading ? (
            <SkeletonText lines={6} />
          ) : (
            <form
              id="social-form"
              className="grid gap-4 sm:grid-cols-2"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              {platforms.map((platform) => (
                <FormField
                  key={platform}
                  label={meta[platform].label}
                  htmlFor={`social-${platform}`}
                  error={errors[platform]}
                  hint={links[platform].trim() ? undefined : 'Hidden on the website'}
                >
                  <FormInput
                    id={`social-${platform}`}
                    type="url"
                    inputMode="url"
                    autoComplete="url"
                    placeholder={meta[platform].placeholder}
                    value={links[platform]}
                    aria-invalid={Boolean(errors[platform]) || undefined}
                    onChange={(event) => setLinks((current) => ({ ...current, [platform]: event.target.value }))}
                  />
                </FormField>
              ))}
            </form>
          )}
        </CardBody>
        <CardFooter>
          <span className="mr-auto text-sm text-secondary-text" aria-live="polite">
            {invalid ? 'Fix the highlighted links' : dirty ? 'Unsaved changes' : data?.data ? 'All changes saved' : ''}
          </span>
          <EditOnly>
          <Button
            type="submit"
            form="social-form"
            disabled={!data?.data || saving || invalid || !dirty}
            loading={saving}
            loadingText="Saving…"
          >
            Save links
          </Button>
          </EditOnly>
        </CardFooter>
      </Card>
    </div>
  );
}
