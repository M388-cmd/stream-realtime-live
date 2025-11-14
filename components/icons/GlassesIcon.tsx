import React from 'react';

const GlassesIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 12a4 4 0 1 0 8 0 4 4 0 0 0-8 0Z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M14 12a4 4 0 1 0 8 0 4 4 0 0 0-8 0Z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M10 10c.5-1 2.5-1 3 0" />
  </svg>
);

export default GlassesIcon;
