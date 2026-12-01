import { useId, type InputHTMLAttributes, type ReactNode } from "react";

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  fullWidth?: boolean;
  icon?: ReactNode;
}

/**
 * Reusable text input component with error state and label.
 * Mobile-first: responsive padding and text sizing.
 */
export function TextField({
  label,
  error,
  hint,
  fullWidth = true,
  icon,
  className = "",
  id,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <div className={fullWidth ? "w-full" : ""}>
      {label && (
        <label htmlFor={fieldId} className="mb-1 block text-sm font-medium text-zinc-900 dark:text-zinc-100">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400">{icon}</div>}
        <input
          id={fieldId}
          className={`
            w-full rounded-md border bg-white px-3 py-2 text-sm
            placeholder:text-zinc-400
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-zinc-500
            disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-500
            dark:bg-zinc-900 dark:placeholder:text-zinc-600
            transition-colors duration-200
            ${error ? "border-red-500 dark:border-red-600" : "border-zinc-300 dark:border-zinc-700"}
            ${icon ? "pl-10" : ""}
            ${className}
          `}
          {...props}
        />
      </div>
      {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
      {hint && !error && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{hint}</p>}
    </div>
  );
}
