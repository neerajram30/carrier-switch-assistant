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
      className={`skeleton-filled ${variantClasses} ${className}`}
      style={{
        backgroundColor: '#22263a',
        ...style,
      }}
      aria-hidden="true"
      {...props}
    />
  );
}

export default Skeleton;
