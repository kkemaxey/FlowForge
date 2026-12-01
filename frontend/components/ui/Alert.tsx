import type { ReactNode } from "react";

type AlertVariant = "error" | "warning" | "success" | "info";

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const variantClasses: Record<AlertVariant, string> = {
  error: "border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200",
  warning: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200",
  success: "border-green-200 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-200",
  info: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200",
};

const titleClasses: Record<AlertVariant, string> = {
  error: "text-red-900 dark:text-red-100",
  warning: "text-amber-900 dark:text-amber-100",
  success: "text-green-900 dark:text-green-100",
  info: "text-blue-900 dark:text-blue-100",
};

/**
 * Alert/notification component for displaying messages to users.
 * Variants: error, warning, success, info.
 * Dismissible with optional onDismiss callback.
 */
export function Alert({ variant = "info", title, children, onDismiss, className = "" }: AlertProps) {
  return (
    <div
      role="alert"
      className={`
        rounded-lg border p-4 ${variantClasses[variant]} ${className}
      `}
    >
      <div className="flex items-start gap-3">
        <div className="flex-1">
          {title && <h3 className={`font-semibold ${titleClasses[variant]}`}>{title}</h3>}
          <div className="mt-1 text-sm">{children}</div>
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            aria-label="Dismiss alert"
            className="mt-0.5 inline-flex text-current opacity-50 hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
          >
            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
