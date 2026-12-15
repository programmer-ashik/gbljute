import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useGetSiteSettingsQuery, useUpdateSiteSettingsMutation } from '@/services/api';
import { getErrorMessage } from '@/utils';
import { CmsPageHeader } from './cmsForm';

const platforms = ['instagram', 'youtube', 'facebook', 'linkedin'] as const;
type Platform = (typeof platforms)[number];
type Links = Record<Platform, string>;
const emptyLinks = (): Links => ({ instagram: '', youtube: '', facebook: '', linkedin: '' });

export function SocialLinksPage() {
  const { data, isLoading } = useGetSiteSettingsQuery();
  const [updateSettings, { isLoading: saving }] = useUpdateSiteSettingsMutation();
  const [links, setLinks] = useState<Links>(emptyLinks);

  useEffect(() => {
    if (!data?.data) return;
    const next = emptyLinks();
    for (const link of data.data.socialLinks ?? []) next[link.platform] = link.url;
    setLinks(next);
  }, [data]);

  const save = async () => {
    const socialLinks = platforms.flatMap((platform) => {
      const url = links[platform].trim();
      if (!url) return [];
      try {
        if (new URL(url).protocol !== 'https:') throw new Error('protocol');
      } catch {
        toast.error(`${platform}: enter a valid HTTPS URL`);
        return null;
      }
      return [{ platform, url }];
    });
    if (socialLinks.includes(null)) return;
    try {
      await updateSettings({ socialLinks: socialLinks as Array<{ platform: Platform; url: string }> }).unwrap();
      toast.success('Social links saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save social links'));
    }
  };

  if (isLoading) return <p className="text-sm text-slate-500">Loading…</p>;
  return <div className="space-y-6">
    <CmsPageHeader title="Social links" hint="Add your verified company profiles. Blank links stay hidden in the storefront footer." action={<button type="button" className="btn-primary" disabled={saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save links'}</button>} />
    <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-2">
      {platforms.map((platform) => <label key={platform} className="space-y-2 text-sm font-medium capitalize text-slate-900">
        <span>{platform}</span>
        <input type="url" inputMode="url" placeholder={`https://${platform}.com/your-profile`} value={links[platform]} onChange={(event) => setLinks((current) => ({ ...current, [platform]: event.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-normal normal-case" />
      </label>)}
    </div>
  </div>;
}
