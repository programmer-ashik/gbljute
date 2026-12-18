import { Link } from 'react-router-dom';
import { useGetAppSettingsQuery } from '@/services/api';
import { Alert, Button, Card, CardBody, Icon, PageHeader, SkeletonText, type IconName } from '@/components/ui';
import { CataloguePdfSettings } from './CataloguePdfSettings';
import { EditorialCatalogueSettings } from './EditorialCatalogueSettings';

const related: { to: string; label: string; icon: IconName }[] = [
  { to: '/book-view', label: 'Book view editor', icon: 'book' },
  { to: '/pdf-template', label: 'Catalogue PDF', icon: 'download' },
  { to: '/quotations/template', label: 'Quotation PDF', icon: 'fileText' },
  { to: '/website/banners', label: 'Website banners', icon: 'image' },
  { to: '/website/nav', label: 'Website navigation', icon: 'menu' },
];

export function FrontTemplatesPage() {
  const { data, isLoading, isError, refetch } = useGetAppSettingsQuery();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Front templates"
        description="How the catalogue is presented to buyers: the editorial template for the public book and PDF export, and the older legacy PDF."
        breadcrumbs={[{ label: 'Documents' }, { label: 'Front templates' }]}
      />

      <nav aria-label="Related templates" className="flex flex-wrap items-center gap-2 text-sm">
        <span className="mr-1 text-secondary-text">Related:</span>
        {related.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-default bg-surface-card px-3 py-1 text-heading transition-colors hover:border-primary-300 hover:bg-primary-50"
          >
            <Icon name={item.icon} size={14} className="text-muted-text" />
            {item.label}
          </Link>
        ))}
      </nav>

      <EditorialCatalogueSettings />

      {isError && (
        <Alert
          tone="danger"
          title="Could not load the legacy PDF settings"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        />
      )}
      {isLoading && (
        <Card>
          <CardBody>
            <SkeletonText lines={6} />
          </CardBody>
        </Card>
      )}
      {data?.data && <CataloguePdfSettings settings={data.data} />}
    </div>
  );
}
