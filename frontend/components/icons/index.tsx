/**
 * SVG Icon components for FlowForge navigation.
 * All icons are 24x24 viewBox, can be sized with className.
 */

export interface IconProps {
  className?: string;
  "aria-hidden"?: boolean;
}

export function LiveBoardIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} {...props}>
      {/* Recording button circle */}
      <circle cx="12" cy="12" r="8" fill="currentColor" opacity="0.8" />
      <circle cx="12" cy="12" r="4" fill="currentColor" />
    </svg>
  );
}

export function WarehouseIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} {...props}>
      {/* Grid/warehouse icon - 3x3 grid */}
      <rect x="3" y="3" width="18" height="18" rx="1" />
      <line x1="8" y1="3" x2="8" y2="21" />
      <line x1="13" y1="3" x2="13" y2="21" />
      <line x1="3" y1="8" x2="21" y2="8" />
      <line x1="3" y1="13" x2="21" y2="13" />
    </svg>
  );
}

export function FloorMapIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} {...props}>
      {/* Map/grid icon */}
      <path d="M4 6l8-4 8 4v12l-8 4-8-4V6" />
      <line x1="12" y1="2" x2="12" y2="18" />
      <line x1="4" y1="8" x2="20" y2="8" />
    </svg>
  );
}

export function DispatchIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} {...props}>
      {/* Walkie talkie icon */}
      <rect x="6" y="4" width="4" height="12" rx="1" />
      <rect x="14" y="4" width="4" height="12" rx="1" />
      <circle cx="8" cy="2" r="1" />
      <circle cx="16" cy="2" r="1" />
      <path d="M8 16v3M16 16v3" strokeLinecap="round" />
    </svg>
  );
}

export function ExceptionsIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} {...props}>
      {/* Hazard/warning icon - triangle with exclamation */}
      <path d="M12 2l10 18H2L12 2m0 15v-2m0-4v-4" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="16" r="1" fill="currentColor" />
    </svg>
  );
}

export function MetricsIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} {...props}>
      {/* Bar graph with trend */}
      <rect x="3" y="12" width="4" height="8" rx="1" />
      <rect x="10" y="6" width="4" height="14" rx="1" />
      <rect x="17" y="2" width="4" height="18" rx="1" />
      {/* Trend line */}
      <path d="M5 12l5-6 7 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function WorkforceIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} {...props}>
      {/* Hammer icon */}
      <path d="M6 12l-3 3v3h3l6-6M15 3l6 6m-3-6l3 3M9 15h12v2H9z" />
    </svg>
  );
}

export function AdminIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} {...props}>
      {/* Gear/settings icon */}
      <circle cx="12" cy="12" r="3" />
      <path d="M12 1v6m0 6v6M4.22 4.22l4.24 4.24m5.08 5.08l4.24 4.24M1 12h6m6 0h6M4.22 19.78l4.24-4.24m5.08-5.08l4.24-4.24" />
    </svg>
  );
}
