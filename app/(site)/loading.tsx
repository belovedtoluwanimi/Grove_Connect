import { Skeleton } from '@/components/ui/misc'

export default function Loading() {
  return (
    <div className="container-page py-14" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-6 h-14 w-2/3" />
      <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="aspect-[16/10]" />)}
      </div>
    </div>
  )
}
