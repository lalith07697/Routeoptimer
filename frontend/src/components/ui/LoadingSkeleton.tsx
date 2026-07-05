interface LoadingSkeletonProps {
  rows?: number;
}

export const LoadingSkeleton = ({ rows = 3 }: LoadingSkeletonProps) => (
  <div className="space-y-6">
    <div className="flex items-center justify-between">
      <div className="space-y-2">
        <div className="h-7 w-48 rounded-xl shimmer" />
        <div className="h-4 w-32 rounded-xl shimmer" />
      </div>
      <div className="h-10 w-28 rounded-xl shimmer" />
    </div>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {[1,2,3,4].map(i => <div key={i} className="card p-5 h-24 shimmer" />)}
    </div>
    <div className="grid md:grid-cols-3 gap-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="card p-6 h-32 shimmer" />
      ))}
    </div>
  </div>
);
