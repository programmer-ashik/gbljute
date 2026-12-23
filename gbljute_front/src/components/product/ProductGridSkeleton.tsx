import { SkeletonLoader } from '@/components/ui/SkeletonLoader';

export function ProductGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div role='status' aria-label='Loading products'>
      <div className='grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-5 md:gap-y-10 xl:grid-cols-6 xl:gap-x-4'>
        {Array.from({ length: count }, (_, index) => (
          <article
            key={index}
            className='flex h-full flex-col rounded-xl border border-line bg-canvas p-3'
          >
            <SkeletonLoader className='aspect-[4/5] w-full rounded-xl' />
            <div className='mt-4 flex-1 space-y-3'>
              <div className='space-y-2'>
                <SkeletonLoader className='h-4 w-full' />
                <SkeletonLoader className='h-4 w-4/5' />
              </div>
              <SkeletonLoader className='h-3 w-1/3' />
              <SkeletonLoader className='h-4 w-1/2' />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
