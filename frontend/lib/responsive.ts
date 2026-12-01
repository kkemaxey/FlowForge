/**
 * Responsive design utilities and breakpoint helpers.
 * Tailwind breakpoints: sm (640px), md (768px), lg (1024px), xl (1280px), 2xl (1536px)
 * Mobile-first approach: base styles apply to mobile, then override with breakpoint prefixes.
 */

export const breakpoints = {
  mobile: 0,
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  "2xl": 1536,
} as const;

/** Tailwind class strings for responsive grid layouts */
export const responsiveGridClasses = {
  /** Single column on mobile, 2 on tablet, 3 on desktop */
  cols3: "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3",
  /** Single column on mobile, 2 on tablet and up */
  cols2: "grid grid-cols-1 gap-4 md:grid-cols-2",
  /** Single column responsive layout */
  col1: "grid grid-cols-1 gap-4",
} as const;

/** Common container padding responsive classes */
export const containerPadding = {
  mobile: "px-4 py-3",
  tablet: "px-6 py-4",
  desktop: "px-8 py-5",
  responsive: "p-4 sm:p-6 lg:p-8",
} as const;

/** Mobile-friendly touch target minimum size (44x44px per WCAG) */
export const touchTarget = "h-11 w-11 min-h-[44px] min-w-[44px]";

/**
 * Example usage in components:
 * - Use `responsiveGridClasses.cols2` for two-column layouts on mobile and up
 * - Use `containerPadding.responsive` for spacing that adapts to screen size
 * - Always include `min-w-0` on grid containers to prevent text overflow
 * - Use `lg:flex-row` to stack on mobile, row on desktop
 */
