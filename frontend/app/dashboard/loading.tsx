export default function Loading() {
  return (
    <div className="space-y-10" aria-busy>
      <div className="h-12 w-80 animate-pulse rounded-md bg-subtle" />
      <div className="panel h-36 animate-pulse" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="panel h-80 animate-pulse lg:col-span-2" />
        <div className="panel h-80 animate-pulse" />
      </div>
    </div>
  );
}
