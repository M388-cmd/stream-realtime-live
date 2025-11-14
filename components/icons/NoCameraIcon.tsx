
import React from 'react';

const NoCameraIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg 
        xmlns="http://www.w3.org/2000/svg" 
        viewBox="0 0 24 24" 
        fill="currentColor" 
        className={className}>
        <path fillRule="evenodd" d="M1.5 6.375c0-1.036.84-1.875 1.875-1.875h17.25c1.035 0 1.875.84 1.875 1.875v11.25c0 1.035-.84 1.875-1.875 1.875H3.375A1.875 1.875 0 0 1 1.5 17.625V6.375Zm19.5 0h-17.25a.375.375 0 0 0-.375.375v11.25c0 .207.168.375.375.375h17.25a.375.375 0 0 0 .375-.375V6.75a.375.375 0 0 0-.375-.375Z" clipRule="evenodd" />
        <path d="M11.47 9.47a.75.75 0 0 1 1.06 0l4.5 4.5a.75.75 0 0 1-1.06 1.06l-4.5-4.5a.75.75 0 0 1 0-1.06Z" />
        <path d="M12.53 9.47a.75.75 0 0 1 0 1.06l-4.5 4.5a.75.75 0 0 1-1.06-1.06l4.5-4.5a.75.75 0 0 1 1.06 0Z" />
    </svg>
);

export default NoCameraIcon;
