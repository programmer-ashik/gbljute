import { ProductGridSkeleton } from '@/components/product/ProductGridSkeleton';
import { SkeletonLoader } from '@/components/ui/SkeletonLoader';

export default function ProductsLoading() {
  return (
    <main className='mx-auto max-w-7xl px-6 py-14' aria-busy='true'>
      <SkeletonLoader className='mt-3 h-8 w-56' />
      <div className='mt-8'>
        <SkeletonLoader className='h-11 w-32 rounded-full' />
      </div>
      <div className='mt-8'>
        <ProductGridSkeleton />
      </div>
    </main>
  );
}
