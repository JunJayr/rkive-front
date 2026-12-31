import Link from 'next/link';
import { Eye, FilePenLine } from 'lucide-react';
import type { MouseEvent } from 'react';

// Keep the native link/button as the keyboard target. Ignore other controls,
// including clicks inside a panel editor rendered within the row.
export function openRecord(event: MouseEvent<HTMLElement>) {
  const { target, currentTarget } = event;
  if (event.defaultPrevented || !(target instanceof Element) || !currentTarget.contains(target)
    || target.closest('a,button,input,select,textarea,label,dialog,[role="menu"],[data-row-control]')
    || window.getSelection()?.toString()) return;
  currentTarget.querySelector<HTMLElement>('[data-record-details]')?.click();
}

type Props = { title: string } & (
  | { href: string; onOpen?: never; review?: never }
  | { href?: never; onOpen: () => void; review?: boolean }
);

export function RecordDetails({ title, href, onOpen, review }: Props) {
  const className = `${review ? 'rk-btn-primary' : 'rk-btn-secondary'} rk-btn-sm shrink-0 whitespace-nowrap`;
  const content = <>
    {review ? <FilePenLine size={13} aria-hidden /> : <Eye size={13} aria-hidden />}
    {review ? 'Review' : 'View details'}
    <span className="sr-only"> for {title}</span>
  </>;
  return href !== undefined
    ? <Link data-record-details href={href} className={className}>{content}</Link>
    : <button data-record-details type="button" aria-haspopup="dialog" className={className} onClick={onOpen}>{content}</button>;
}
