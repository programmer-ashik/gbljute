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
    return <p className="text-secondaryText">Loading analytics...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard title="Total Categories" value={stats?.total ?? 0} />
        <StatCard title="Active" value={stats?.active ?? 0} />
        <StatCard title="Inactive" value={stats?.inactive ?? 0} />
        <StatCard title="Deleted" value={stats?.deleted ?? 0} />
        <StatCard title="Main Categories" value={stats?.parentCategories ?? 0} />
        <StatCard title="Subcategories" value={stats?.subCategories ?? 0} />
      </div>

      <div className="surface-card p-5">
        <h3 className="mb-4 font-semibold text-heading">Products by Category</h3>
        <div className="h-72">
          {chartData.length === 0 ? (
            <p className="text-secondaryText">No analytics data yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="products" fill="#16a34a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
