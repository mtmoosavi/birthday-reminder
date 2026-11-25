import { type LucideIcon } from 'lucide-react';

export function PageFrame({ icon: Icon, title, subtitle, children }: { icon: LucideIcon; title: string; subtitle: string; children: React.ReactNode }) {
  return <main dir="rtl" className="min-h-screen relative overflow-hidden">
    <div className="relative max-w-md mx-auto px-4 py-6 pb-28">
      <div className="h-10 mb-2" />
      <header className="mb-8 text-center"><div className="relative inline-block mb-3"><div className="absolute inset-0 bg-gradient-to-br from-rose-400 to-orange-400 rounded-3xl blur-lg opacity-50 animate-pulse"/><div className="relative p-4 rounded-3xl bg-gradient-to-br from-rose-500 to-orange-500 shadow-xl shadow-rose-200"><Icon className="w-8 h-8 text-white"/></div></div><h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 mb-1">{title}</h1><p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p></header>
      {children}
    </div>
  </main>;
}
