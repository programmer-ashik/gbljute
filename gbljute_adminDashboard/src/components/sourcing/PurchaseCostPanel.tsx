import { Link } from 'react-router-dom';
import { useGetPurchaseCostsQuery } from '@/services/api';
import { Card, CardBody, CardHeader, SkeletonText } from '@/components/ui';
import { usePermissions } from '@/hooks/usePermissions';
import { cartonText, isExpired, qty, shortDate, usd } from './replyFormat';

/** What we pay factories for this product. Only for staff with the factories permission. */
export function PurchaseCostPanel({ productId }: { productId: string }) {
  const { can } = usePermissions();
  const allowed = can('suppliers');
  const { data, isLoading } = useGetPurchaseCostsQuery(productId, { skip: !allowed });
  if (!allowed) return null;
  const costs = data?.data ?? [];

  return (
    <Card>
      <CardHeader title="Purchase cost" description="USD, FOB. Private: buyers never see this." headingLevel={2} />
      <CardBody className="space-y-4">
        {isLoading ? (
          <SkeletonText lines={3} />
        ) : costs.length === 0 ? (
          <p className="text-sm text-muted-text">
            No cost yet. Save one from a <Link to="/price-requests" className="text-accent hover:underline">price request</Link>.
          </p>
        ) : (
          <ul className="space-y-3">
            {costs.slice(0, 8).map((cost, index) => (
              <li key={cost._id} className={index === 0 ? '' : 'border-t border-border-default pt-3'}>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-medium text-heading">{cost.supplierName}</p>
                  <span className="text-xs text-muted-text">{shortDate(cost.createdAt)}</span>
                </div>
                <p className="text-xs text-muted-text">
                  <Link to={`/price-requests/${cost.request}`} className="hover:text-accent">{cost.requestNumber}</Link> · round {cost.round}
                  {cost.sku ? ` · ${cost.refCode}` : ''}
                </p>
                <p className="mt-1 text-sm tabular-nums text-primaryText">
                  {cost.prices.map((p) => `${usd(p.price)} @ ${qty(p.qty)}`).join(' · ')}
                </p>
                <p className="text-xs text-secondary-text">
                  {[
                    cost.moq !== undefined ? `MOQ ${qty(cost.moq)}` : '',
                    cost.leadTimeDays !== undefined ? `${cost.leadTimeDays} days` : '',
                    cost.validUntil ? `${isExpired(cost) ? 'expired' : 'valid until'} ${shortDate(cost.validUntil)}` : '',
                  ].filter(Boolean).join(' · ')}
                </p>
                {cartonText(cost) && <p className="text-xs text-muted-text">{cartonText(cost)}</p>}
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
