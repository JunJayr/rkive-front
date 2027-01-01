import Link from 'next/link';
import { OutstandingBadge } from '../panel/ReviewCounts';

type Category = { key: string; label: string; href: string; count?: number };

export default function QueueTabs({ active, categories }: { active: string; categories: Category[] }) {
  return (
    <nav aria-label="Request categories" className="grid grid-cols-2 gap-1 rounded-xl border border-brandBorder bg-white p-1.5 lg:flex">
      {categories.map(({ key, label, href, count }) => (
        <Link key={key} href={href} scroll={false} aria-current={key === active ? 'page' : undefined}
          className={`flex flex-1 items-center justify-center rounded-lg px-2 py-3 text-center text-sm font-semibold ${
            key === active ? 'bg-brandNavy text-white' : 'text-brandNavy hover:bg-brandSurface'
          }`}>
          {label} <OutstandingBadge count={count} />
        </Link>
      ))}
    </nav>
  );
}
