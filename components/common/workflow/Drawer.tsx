'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export default function Drawer({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    dialog.showModal();
    return () => { dialog.close(); root.style.overflow = previous; };
  }, []);
  return <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); close(); }}
    className="fixed inset-y-0 ml-auto mr-0 h-dvh max-h-none w-full max-w-2xl bg-white text-ink shadow-xl backdrop:bg-brandNavy/40">
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-brandBorder bg-white px-5 py-4">
      <h2 className="text-xl font-bold text-brandNavy">{title}</h2>
      <button type="button" className="rounded-lg p-2 hover:bg-brandSurface" aria-label="Close" onClick={close}><X size={19} /></button>
    </header>
    <div className="space-y-5 p-5 [overflow-wrap:anywhere]">{children}</div>
  </dialog>;
}
