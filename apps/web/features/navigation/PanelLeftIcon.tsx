import React from 'react';

export interface PanelLeftIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

export function PanelLeftIcon({
  size = 16,
  className,
  ...props
}: PanelLeftIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
    </svg>
  );
}
