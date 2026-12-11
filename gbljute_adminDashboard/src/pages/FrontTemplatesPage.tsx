import { Link } from 'react-router-dom';
import { useGetAppSettingsQuery } from '@/services/api';
import { CataloguePdfSettings } from './CataloguePdfSettings';
import { EditorialCatalogueSettings } from './EditorialCatalogueSettings';

export function FrontTemplatesPage() {
  const { data, isLoading, isError, refetch } = useGetAppSettingsQuery();
  return <div className="space-y-6">
    <div><h2 className="text-2xl font-bold text-slate-900">Front templates</h2><p className="text-sm text-slate-500">Manage the catalogue presentation and open other existing website templates.</p></div>
    <nav aria-label="Template sections" className="flex flex-wrap gap-3 text-sm">
      <a href="#catalogue-template" className="btn-secondary">Catalogue book & PDF</a>
      <Link to="/quotations/template" className="btn-secondary">Quote PDF</Link>
      <Link to="/website/banners" className="btn-secondary">Website banners</Link>
      <Link to="/website/nav" className="btn-secondary">Website navigation</Link>
    </nav>
    {isLoading && <p>Loading catalogue template…</p>}
    {isError && <div role="alert" className="rounded border border-red-200 bg-red-50 p-4"><p>Could not load template settings.</p><button type="button" onClick={() => refetch()} className="mt-2 underline">Retry</button></div>}
    <EditorialCatalogueSettings />
    {data?.data && <div id="catalogue-template"><CataloguePdfSettings settings={data.data} /></div>}
  </div>;
}
