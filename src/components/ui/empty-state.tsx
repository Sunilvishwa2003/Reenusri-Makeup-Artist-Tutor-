import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon, action, className = "" }: Readonly<EmptyStateProps>) {
  return (
    <div className={`rounded-2xl border border-dashed border-control bg-surface/70 px-5 py-8 text-center sm:px-8 ${className}`}>
      {icon && <div aria-hidden="true" className="mb-3 flex justify-center text-action">{icon}</div>}
      <h3 className="font-display text-2xl text-inverse">{title}</h3>
      {description && <p className="mx-auto mt-2 max-w-md leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
