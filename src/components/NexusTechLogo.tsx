import React from 'react';

interface NexusTechLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'icon' | 'full' | 'compact';
  showBadge?: boolean;
  className?: string;
}

export const NexusTechLogo: React.FC<NexusTechLogoProps> = ({
  size = 'md',
  variant = 'full',
  showBadge = true,
  className = '',
}) => {
  const sizeMap = {
    sm: { box: 'w-7 h-7', svg: 'w-4 h-4', text: 'text-xs', title: 'text-sm', badge: 'text-[8px] px-1.5' },
    md: { box: 'w-10 h-10', svg: 'w-6 h-6', text: 'text-sm', title: 'text-base', badge: 'text-[9px] px-2' },
    lg: { box: 'w-12 h-12', svg: 'w-7 h-7', text: 'text-base', title: 'text-lg', badge: 'text-[10px] px-2.5' },
    xl: { box: 'w-16 h-16', svg: 'w-9 h-9', text: 'text-xl', title: 'text-2xl', badge: 'text-xs px-3' },
  };

  const currentSize = sizeMap[size];

  const logoIcon = (
    <div
      className={`${currentSize.box} rounded-xl bg-gradient-to-br from-indigo-500 via-purple-600 to-indigo-800 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25 border border-indigo-400/30 relative overflow-hidden group shrink-0 ${className}`}
    >
      {/* Background Tech Line Accents */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-300/20 via-transparent to-transparent pointer-events-none" />
      <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-purple-400/20 rounded-full blur-sm" />

      {/* Geometric SVG Icon for NT */}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${currentSize.svg} text-white transform transition-transform group-hover:scale-105`}
      >
        {/* N / Connected Circuit Nodes */}
        <path
          d="M5 19V5L12 14V5M12 14L19 5V19"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Cyber Nodes */}
        <circle cx="5" cy="5" r="1.5" fill="#A5B4FC" />
        <circle cx="19" cy="19" r="1.5" fill="#C084FC" />
        <circle cx="12" cy="14" r="1.5" fill="#818CF8" />
      </svg>
    </div>
  );

  if (variant === 'icon') {
    return logoIcon;
  }

  return (
    <div className="flex items-center space-x-3">
      {logoIcon}
      <div className="flex flex-col leading-none">
        <div className="flex items-center space-x-1.5">
          <span className={`font-black tracking-tight text-white ${currentSize.title}`}>
            NexusTech <span className="text-indigo-400">OS</span>
          </span>
        </div>
        {showBadge && (
          <span
            className={`mt-1 font-black uppercase tracking-wider text-indigo-300 bg-indigo-500/15 border border-indigo-500/30 rounded-md inline-block w-fit ${currentSize.badge}`}
          >
            PLATFORM CORE
          </span>
        )}
      </div>
    </div>
  );
};
