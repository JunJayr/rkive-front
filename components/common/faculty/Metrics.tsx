export function Metrics({ items }: { items: [string, number][] }) {
  return <dl className={`grid gap-3 ${items.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
    {items.map(([label, count]) => <div key={label} className="rk-card p-3 sm:p-5">
      <dt className="text-xs font-semibold text-mutedSlate sm:text-sm">{label}</dt>
      <dd className="mt-2 text-2xl font-bold tabular-nums text-brandNavy">{count}</dd>
    </div>)}
  </dl>;
}
