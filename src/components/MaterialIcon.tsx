import React from 'react';

interface MaterialIconProps {
  name: string;
  size?: 16 | 18 | 20 | 24 | 28;
  className?: string;
  ariaHidden?: boolean;
}

export const MaterialIcon: React.FC<MaterialIconProps> = ({
  name,
  size = 24,
  className = '',
  ariaHidden = true,
}) => {
  return (
    <span
      aria-hidden={ariaHidden}
      className={`material-symbols-outlined select-none leading-none inline-flex items-center justify-center shrink-0 ${className}`}
      style={{
        fontSize: `${size}px`,
        width: `${size}px`,
        height: `${size}px`,
      }}
    >
      {name}
    </span>
  );
};
