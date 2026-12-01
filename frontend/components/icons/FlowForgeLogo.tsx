/**
 * FlowForge logo component.
 * Simple geometric design with blue accent.
 */

export interface LogoProps {
  className?: string;
}

export function FlowForgeLogo({ className = "h-6 w-6" }: LogoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} xmlns="http://www.w3.org/2000/svg">
      {/* Geometric warehouse/flow design */}
      <defs>
        <linearGradient id="flowforge-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style={{ stopColor: "#2563eb", stopOpacity: 1 }} />
          <stop offset="100%" style={{ stopColor: "#1d4ed8", stopOpacity: 1 }} />
        </linearGradient>
      </defs>
      
      {/* Main shape - warehouse/flow inspired */}
      <rect x="2" y="6" width="20" height="12" rx="2" fill="url(#flowforge-gradient)" opacity="0.9" />
      
      {/* Flow lines */}
      <line x1="8" y1="6" x2="8" y2="18" stroke="white" strokeWidth="1.5" opacity="0.6" />
      <line x1="16" y1="6" x2="16" y2="18" stroke="white" strokeWidth="1.5" opacity="0.6" />
      
      {/* Top accent */}
      <path d="M 6 2 L 18 2 L 20 6 L 4 6 Z" fill="url(#flowforge-gradient)" />
      
      {/* Bottom accent */}
      <path d="M 4 18 L 20 18 L 22 22 L 2 22 Z" fill="url(#flowforge-gradient)" opacity="0.7" />
    </svg>
  );
}
