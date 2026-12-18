import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useGetCategoryAnalyticsQuery, useGetDashboardStatsQuery } from '@/services/api';
import { StatCard } from '@/components/dashboard/StatCard';
import { Card, CardBody, CardHeader, EmptyState, StatSkeleton } from '@/components/ui';

export function CategoryAnalyticsPanel() {
  const { data: statsData, isLoading: statsLoading } = useGetDashboardStatsQuery();
  const { data: analyticsData, isLoading: analyticsLoading } = useGetCategoryAnalyticsQuery();
  const stats = statsData?.data;
  const analytics = analyticsData?.data ?? [];

  const chartData = analytics.slice(0, 12).map((item) => ({
    name: item.name.length > 14 ? `${item.name.slice(0, 14)}…` : item.name,
    products: item.productCount,
  }));

  if (statsLoading || analyticsLoading) {
    return <StatSkeleton count={6} />;
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon="tag" title="All categories" value={stats?.total ?? 0} />
        <StatCard icon="checkCircle" title="Active" value={stats?.active ?? 0} />
        <StatCard icon="eye" title="Inactive" value={stats?.inactive ?? 0} />
        <StatCard icon="trash" title="Deleted" value={stats?.deleted ?? 0} subtitle="Can be restored" />
        <StatCard icon="layers" title="Main categories" value={stats?.parentCategories ?? 0} />
        <StatCard icon="panelLeft" title="Subcategories" value={stats?.subCategories ?? 0} />
      </div>

      <Card flush>
        <CardHeader title="Products per category" description="Top 12 categories by number of products" />
        <CardBody>
        <div className="h-72">
          {chartData.length === 0 ? (
            <EmptyState compact icon="package" title="No products in any category yet" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid vertical={false} stroke="var(--border-default)" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} interval={0} angle={-20} textAnchor="end" height={56} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} allowDecimals={false} width={32} />
                <Tooltip
                  cursor={{ fill: 'var(--surface-foreground)' }}
                  contentStyle={{ borderRadius: 8, border: '1px solid var(--border-default)', fontSize: 13 }}
                  formatter={(value) => [value, 'Products']}
                />
                <Bar dataKey="products" name="Products" fill="var(--brand-sage-dark)" radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
        </CardBody>
      </Card>
    </div>
  );
}
