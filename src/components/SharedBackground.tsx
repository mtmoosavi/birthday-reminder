import { CheckCircle2, Clock3, Droplets, Flame, Heart, Moon, NotebookPen, Pencil, Sprout, Star } from 'lucide-react';

export function SharedBackground({ active }: { active: number }) {
  return <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden bg-gradient-to-br from-rose-100 via-orange-50 to-amber-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
    <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-gradient-to-br from-rose-200 to-orange-200 opacity-40 dark:opacity-20 blur-3xl"/>
    <div className="absolute -bottom-20 -left-20 w-80 h-80 rounded-full bg-gradient-to-br from-amber-200 to-yellow-200 opacity-40 dark:opacity-20 blur-3xl"/>
    <div className="absolute top-1/2 left-1/2 w-64 h-64 rounded-full bg-gradient-to-br from-pink-200 to-rose-200 opacity-30 dark:opacity-15 blur-3xl"/>
    <div className={`background-shapes ${active === 0 ? 'background-shapes-active' : ''}`}>
      <div className="background-shape absolute top-10 left-8 w-16 h-20 rounded-full bg-gradient-to-b from-rose-300 to-rose-400 blur-sm"/>
      <div className="background-shape background-shape-delay absolute top-24 right-12 w-12 h-16 rounded-full bg-gradient-to-b from-amber-300 to-amber-400 blur-sm"/>
      <div className="background-shape background-shape-slow absolute bottom-32 left-4 w-14 h-16 rounded-full bg-gradient-to-b from-pink-300 to-pink-400 blur-sm"/>
      <Star className="background-shape absolute top-1/3 right-8 w-6 h-6 text-rose-300 dark:text-rose-400" fill="currentColor"/>
      <Star className="background-shape background-shape-delay absolute top-2/3 left-10 w-4 h-4 text-amber-300" fill="currentColor"/>
      <Star className="background-shape background-shape-slow absolute top-1/4 left-1/3 w-5 h-5 text-pink-300" fill="currentColor"/>
    </div>
    {[Heart, Moon].map((Shape, index) => <div key={index} className={`background-shapes ${active === index + 1 ? 'background-shapes-active' : ''}`}>
      <Shape className="background-shape absolute top-10 left-8 w-16 h-16 text-rose-300 dark:text-rose-400 blur-[1px]" fill="currentColor"/>
      <Shape className="background-shape background-shape-delay absolute top-24 right-12 w-12 h-12 text-amber-300 blur-[1px]" fill="currentColor"/>
      <Shape className="background-shape background-shape-slow absolute bottom-32 left-4 w-14 h-14 text-pink-300 blur-[1px]" fill="currentColor"/>
    </div>)}
    {[
      { page: 4, shapes: [Pencil, NotebookPen, Pencil] },
      { page: 5, shapes: [CheckCircle2, Clock3, CheckCircle2] },
      { page: 6, shapes: [Flame, Sprout, Droplets] },
    ].map(({ page, shapes: [First, Second, Third] }) => <div key={page} className={`background-shapes ${active === page ? 'background-shapes-active' : ''}`}>
      <First className="background-shape absolute top-14 left-8 w-16 h-16 text-rose-300 dark:text-rose-400 blur-[1px]" strokeWidth={1.7} />
      <Second className="background-shape background-shape-delay absolute top-28 right-10 w-14 h-14 text-amber-300 dark:text-amber-400 blur-[1px]" strokeWidth={1.7} />
      <Third className="background-shape background-shape-slow absolute bottom-36 left-6 w-14 h-14 text-pink-300 dark:text-rose-400 blur-[1px]" strokeWidth={1.7} />
    </div>)}
  </div>;
}
