import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ eyebrow, title, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div className="sm:max-w-full sm:shrink-0">
        {eyebrow && <p className="text-[13px] font-bold tracking-[0.08em] text-subtle uppercase">{eyebrow}</p>}
        <h1 className="mt-2 text-3xl leading-tight font-extrabold tracking-tight sm:text-[38px]">{title}</h1>
      </div>
      {/* The actions take the space left beside the title and wrap inside it, so the title keeps its line. */}
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 sm:grow sm:basis-0 sm:justify-end">{actions}</div>
      )}
    </div>
  );
}
