'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import styles from './ReviewDrawer.module.css';

export default function Drawer({ title, subtitle, close, children, footer }: {
  title: string; subtitle?: string; close: () => void; children: ReactNode; footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    dialog.showModal();
    return () => { dialog.close(); root.style.overflow = previous; };
  }, []);
  return <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); e.stopPropagation(); close(); }}
    className={`${styles.drawer} ${subtitle || footer ? 'bg-white open:flex open:flex-col' : 'bg-brandSurface'} text-ink`}>
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-brandBorder bg-white px-5 py-4">
      <div>
        <h2 className={`${subtitle ? 'font-serif text-2xl' : 'text-xl'} font-bold text-brandNavy`}>{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-mutedSlate">{subtitle}</p>}
      </div>
      <button type="button" className="rounded-lg p-2 hover:bg-brandSurface" aria-label="Close" onClick={close}><X size={19} /></button>
    </header>
    <div className="space-y-5 p-5 [overflow-wrap:anywhere]">{children}</div>
    {footer && <div className="mt-auto border-t border-brandBorder bg-brandSurface p-5">{footer}</div>}
  </dialog>;
}
