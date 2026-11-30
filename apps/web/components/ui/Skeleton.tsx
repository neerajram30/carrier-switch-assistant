import React from 'react';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  variant?: 'card' | 'text' | 'circle' | 'button' | 'pill';
}

export function Skeleton({
  className = '',
  variant,
  style,
  ...props
}: SkeletonProps) {
  let variantClasses = 'rounded-md';
  if (variant === 'circle') variantClasses = 'rounded-full';
  else if (variant === 'pill') variantClasses = 'rounded-full';
  else if (variant === 'card') variantClasses = 'rounded-xl';
  else if (variant === 'button') variantClasses = 'rounded-full';

  return (
    <div
      className={`animate-pulse bg-[#151621] border border-[#1f2433] ${variantClasses} ${className}`}
      style={{
        boxShadow: 'var(--shadow-subtle, rgba(255, 255, 255, 0.05) 0px 1px 3px 0px inset)',
        ...style,
      }}
      aria-hidden="true"
      {...props}
    />
  );
}

export default Skeleton;
