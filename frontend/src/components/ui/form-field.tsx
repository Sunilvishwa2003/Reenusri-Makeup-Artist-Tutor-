import { ChevronDown } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";

interface FieldOptions {
  label: ReactNode;
  description?: string;
  error?: string;
  fieldClassName?: string;
}

interface FieldFrameProps extends FieldOptions {
  id: string;
  children: ReactNode;
}

function FieldFrame({ id, label, description, error, fieldClassName = "", children }: Readonly<FieldFrameProps>) {
  return (
    <div className={`grid min-w-0 gap-2 ${fieldClassName}`}>
      <label className="text-sm font-semibold text-text" htmlFor={id}>{label}</label>
      {children}
      {description && <p className="text-sm leading-relaxed text-muted" id={`${id}-description`}>{description}</p>}
      {error && <p className="text-sm leading-relaxed font-medium text-error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}

function describedBy(id: string, description: string | undefined, error: string | undefined, additional: string | undefined) {
  return [description && `${id}-description`, error && `${id}-error`, additional].filter(Boolean).join(" ") || undefined;
}

const fieldStyles = "min-h-11 w-full min-w-0 rounded-lg border border-control bg-surface px-3 py-2 text-base text-text placeholder:text-muted aria-invalid:border-error disabled:cursor-not-allowed disabled:bg-background disabled:text-muted";

type InputProps = FieldOptions & ComponentProps<"input">;
type TextareaProps = FieldOptions & ComponentProps<"textarea">;
type SelectProps = FieldOptions & ComponentProps<"select">;

export function Input({ label, description, error, fieldClassName, id, className = "", ...props }: Readonly<InputProps>) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  return (
    <FieldFrame {...{ id: controlId, label, description, error, fieldClassName }}>
      <input
        {...props}
        aria-describedby={describedBy(controlId, description, error, props["aria-describedby"])}
        aria-invalid={error ? true : props["aria-invalid"]}
        className={`${fieldStyles} ${className}`}
        id={controlId}
      />
    </FieldFrame>
  );
}

export function Textarea({ label, description, error, fieldClassName, id, className = "", ...props }: Readonly<TextareaProps>) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  return (
    <FieldFrame {...{ id: controlId, label, description, error, fieldClassName }}>
      <textarea
        {...props}
        aria-describedby={describedBy(controlId, description, error, props["aria-describedby"])}
        aria-invalid={error ? true : props["aria-invalid"]}
        className={`${fieldStyles} resize-y ${className}`}
        id={controlId}
      />
    </FieldFrame>
  );
}

export function Select({ label, description, error, fieldClassName, id, className = "", multiple, ...props }: Readonly<SelectProps>) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  return (
    <FieldFrame {...{ id: controlId, label, description, error, fieldClassName }}>
      <div className="relative">
        <select
          {...props}
          aria-describedby={describedBy(controlId, description, error, props["aria-describedby"])}
          aria-invalid={error ? true : props["aria-invalid"]}
          className={`${fieldStyles} ${multiple ? "" : "appearance-none pe-10"} ${className}`}
          id={controlId}
          multiple={multiple}
        />
        {!multiple && <ChevronDown aria-hidden="true" className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-muted" size={17} />}
      </div>
    </FieldFrame>
  );
}
