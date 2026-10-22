import { Sparkles } from 'lucide-react';

export default function AIBadge({ className = '' }) {
  return <span className={`inline-flex w-fit items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-semibold text-violet-800 dark:bg-violet-950 dark:text-violet-200 ${className}`}><Sparkles size={12} aria-hidden="true"/>AI-generated</span>;
}
