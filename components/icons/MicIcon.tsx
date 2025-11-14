
import React from 'react';

const MicIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
  >
    <path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3ZM11 5a1 1 0 0 1 2 0v6a1 1 0 0 1-2 0V5Z" />
    <path d="M12 15a5 5 0 0 0 5-5V5a1 1 0 1 0-2 0v5a3 3 0 0 1-6 0V5a1 1 0 1 0-2 0v5a5 5 0 0 0 5 5Z" />
    <path d="M12 19a1 1 0 0 0 1-1v-1a1 1 0 1 0-2 0v1a1 1 0 0 0 1 1ZM17 12a1 1 0 0 0 1 1v2a5 5 0 0 1-10 0v-2a1 1 0 1 0 2 0v2a3 3 0 0 0 6 0v-2a1 1 0 0 0-1-1Z" />
  </svg>
);

export default MicIcon;
