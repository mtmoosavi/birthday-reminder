import { type LucideIcon } from 'lucide-react';
import { getLanguage } from '@/lib/language';

type HeadingProps = { icon: LucideIcon; title: string; subtitle: string };

export function PageHeading({ icon: Icon, title, subtitle }: HeadingProps) {
  return <header className="app-page-heading mb-4 flex min-h-11 items-center gap-3 pe-14 text-start">
    <div className="app-page-heading-icon grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-white" aria-hidden="true"><Icon className="size-5" /></div>
    <div className="min-w-0">
      <h1 className="text-xl font-bold leading-snug text-slate-800 dark:text-slate-100">{title}</h1>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{subtitle}</p>
    </div>
  </header>;
}

export function PageFrame({ children, ...heading }: HeadingProps & { children: React.ReactNode }) {
  return <main dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} className="min-h-screen relative overflow-hidden">
    <div className="relative max-w-md mx-auto px-4 app-page-top pb-28">
      <PageHeading {...heading} />
      {children}
    </div>
  </main>;
}
