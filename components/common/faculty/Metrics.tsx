import { Award, BookOpen, FileText, GraduationCap, Lightbulb, Presentation, Users, UsersRound, type LucideIcon } from 'lucide-react';
import StatCard, { type CardTone } from '../workflow/StatCard';

const metrics = {
  'Total Faculty': [Users, 'primary'],
  Advisers: [GraduationCap, 'navy'],
  'Panel Chairs': [Award, 'gold'],
  'Panel Members': [UsersRound, 'purple'],
  Groups: [BookOpen, 'primary'],
  Concept: [Lightbulb, 'gold'],
  Proposal: [FileText, 'navy'],
  Final: [Presentation, 'success'],
} satisfies Record<string, [LucideIcon, CardTone]>;

export function Metrics({ items }: { items: [keyof typeof metrics, number][] }) {
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
    {items.map(([label, value]) => {
      const [icon, tone] = metrics[label];
      return <StatCard key={label} {...{ label, value, icon, tone }} />;
    })}
  </div>;
}
