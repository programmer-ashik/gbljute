import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useGetDashboardQuery } from '@/services/api';
import { useGetBestSellingProductsQuery } from '@/services/api/endpoints/productsApi';
import { StatCard } from '@/components/dashboard/StatCard';
import { DashboardCharts } from '@/components/dashboard/DashboardCharts';
import { formatPrice } from '@/utils/product';

const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];

interface BestSellerProduct {
  _id: string;
  name: string;
  localizedName?: string;
  translations?: { en?: { name?: string } };
  salesCount?: number;
  basePrice?: number;
}

const bestSellerName = (product: BestSellerProduct) =>
  product.localizedName || product.translations?.en?.name || product.name || 'Untitled product';

export function DashboardHomePage() {
  const { data, isLoading, isError } = useGetDashboardQuery();
  const { data: bestSellersResponse, isLoading: bestSellersLoading } = useGetBestSellingProductsQuery({
    limit: 8,
  });

  const stats = data?.data;
  const bestSellers = (bestSellersResponse?.data.data ?? []) as BestSellerProduct[];

  const revenueData = useMemo(() => {
    if (!stats) {
      return monthLabels.map((name) => ({ name, value: 0 }));
    }

    const base = stats.revenue / 6;
    return monthLabels.map((name, index) => ({
      name,
      value: Math.round(base * (0.7 + index * 0.08)),
    }));
  }, [stats]);

  const ordersData = useMemo(() => {
    if (!stats) {
      return monthLabels.map((name) => ({ name, value: 0 }));
    }

    const base = stats.orders / 6;
    return monthLabels.map((name, index) => ({
      name,
      value: Math.max(1, Math.round(base * (0.6 + index * 0.1))),
    }));
  }, [stats]);

  const bestSellerChart = useMemo(
    () =>
      bestSellers.map((product) => ({
        name: bestSellerName(product).slice(0, 18),
        sales: product.salesCount ?? 0,
      })),
    [bestSellers],
  );

  if (isLoading) {
    return <p className="text-[var(--text-secondary)]">Loading dashboard...</p>;
  }

  if (isError || !stats) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-700">
          Failed to load dashboard data. Make sure the backend is running.
        </div>
        <TopSellingCard
          chartData={bestSellerChart}
          products={bestSellers}
          isLoading={bestSellersLoading}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 bg-[var(--bg-base)]">
      <div>
        <h2 className="text-2xl font-bold text-[var(--text-heading)]">Dashboard</h2>
        <p className="text-sm text-[var(--text-secondary)]">Overview of your store performance</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Revenue" value={`€${stats.revenue.toLocaleString()}`} />
        <StatCard title="Orders" value={stats.orders} subtitle={`${stats.pendingOrders} pending`} />
        <StatCard title="Products" value={stats.products} />
        <StatCard title="Users" value={stats.users} subtitle={`${stats.reviews} reviews`} />
      </div>

      <DashboardCharts revenueData={revenueData} ordersData={ordersData} />

      <TopSellingCard
        chartData={bestSellerChart}
        products={bestSellers}
        isLoading={bestSellersLoading}
      />

      <div className="rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] shadow-sm">
        <div className="border-b border-[var(--border-default)] px-5 py-4">
          <h3 className="font-semibold text-[var(--text-heading)]">Recent Orders</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-[var(--bg-muted)] text-left text-[var(--text-secondary)]">
              <tr>
                <th className="px-5 py-3 font-medium">Order #</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Payment</th>
                <th className="px-5 py-3 font-medium">Total</th>
                <th className="px-5 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody>
              {stats.recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[var(--text-secondary)]">
                    No recent orders
                  </td>
                </tr>
              ) : (
                stats.recentOrders.map((order) => (
                  <tr key={order._id} className="border-t border-[var(--border-default)]">
                    <td className="px-5 py-3 font-medium text-[var(--text-heading)]">{order.orderNumber}</td>
                    <td className="px-5 py-3 capitalize text-[var(--text-primary)]">{order.status}</td>
                    <td className="px-5 py-3 capitalize text-[var(--text-primary)]">{order.paymentStatus}</td>
                    <td className="px-5 py-3 text-[var(--text-heading)]">€{order.total.toFixed(2)}</td>
                    <td className="px-5 py-3 text-[var(--text-secondary)]">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function TopSellingCard({
  chartData,
  products,
  isLoading,
}: {
  chartData: Array<{ name: string; sales: number }>;
  products: BestSellerProduct[];
  isLoading: boolean;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5 shadow-sm">
        <h3 className="mb-4 text-base font-semibold text-[var(--text-heading)]">Top-selling products</h3>
        {isLoading ? (
          <p className="text-sm text-[var(--text-secondary)]">Loading best sellers...</p>
        ) : chartData.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">No sales recorded yet.</p>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                <XAxis type="number" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={120}
                  tick={{ fontSize: 11, fill: 'var(--text-primary)' }}
                />
                <Tooltip />
                <Bar dataKey="sales" fill="var(--accent-primary)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
      <div className="rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5 shadow-sm">
        <h3 className="mb-4 text-base font-semibold text-[var(--text-heading)]">Best-seller ranking</h3>
        {products.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">No ranked products yet.</p>
        ) : (
          <ol className="space-y-3">
            {products.slice(0, 6).map((product, index) => (
              <li key={product._id} className="flex items-center justify-between text-sm">
                <span className="min-w-0 truncate text-[var(--text-primary)]">
                  {index + 1}. {bestSellerName(product)}
                </span>
                <span className="ml-3 shrink-0 font-medium text-[var(--text-heading)]">
                  {product.salesCount ?? 0} sold
                  {product.basePrice !== undefined ? ` · ${formatPrice(product.basePrice)}` : ''}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
