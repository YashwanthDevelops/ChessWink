export default function Loading() {
  return (
    <div className="wrap" aria-busy="true" aria-label="Loading page">
      <div className="h-9 w-48 rounded-xl bg-white/[0.06] animate-pulse" />
      <div className="tactic-stage mt-6">
        <div className="aspect-square w-full rounded-[14px] bg-white/[0.05] animate-pulse" />
        <div className="flex flex-col gap-4">
          <div className="h-56 rounded-[22px] bg-white/[0.05] animate-pulse" />
          <div className="h-40 rounded-[22px] bg-white/[0.04] animate-pulse" />
        </div>
      </div>
    </div>
  );
}
