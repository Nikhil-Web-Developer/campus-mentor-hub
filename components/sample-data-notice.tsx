interface SampleDataNoticeProps {
  className?: string;
}

export function SampleDataNotice({ className = '' }: SampleDataNoticeProps) {
  return (
    <p
      className={`flex w-fit max-w-full flex-wrap items-baseline gap-x-1.5 gap-y-0.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950 ${className}`}
    >
      <span className="shrink-0 font-semibold">Sample data:</span>
      <span>Numbers are illustrative until live data is connected.</span>
    </p>
  );
}
