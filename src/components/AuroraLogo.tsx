import React from 'react';

interface AuroraLogoProps {
  className?: string;
}

export const AuroraLogo: React.FC<AuroraLogoProps> = ({
  className = 'w-7 h-7 text-light-on-surface dark:text-dark-on-surface shrink-0',
}) => {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Aurora logo"
      className={className}
    >
      <path
        d="M3 27L10.5 23L16.5 25L23 21.5L29 27"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.0 24.0L6.6 23.1C7.1 20.6 7.3 18.0 8.2 16.0C8.8 14.3 10.0 13.4 11.4 13.6C12.4 13.8 13.1 14.6 13.1 15.6L15.0 14.6L13.4 16.5C14.1 18.7 13.9 21.7 12.2 23.6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.0 24.0L6.6 23.1C7.1 20.6 7.3 18.0 8.2 16.0C8.8 14.3 10.0 13.4 11.4 13.6C12.4 13.8 13.1 14.6 13.1 15.6L15.0 14.6L13.4 16.5C11.9 16.7 10.7 19.1 10.8 23.1L8.0 24.0Z"
        fill="currentColor"
      />
      <path
        d="M25.0 3.8A4.4 4.4 0 1 0 28.0 10.6A3.7 3.7 0 1 1 25.0 3.8Z"
        fill="currentColor"
      />
    </svg>
  );
};
