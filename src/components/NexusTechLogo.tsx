import React, { useState } from 'react';
import { PLATFORM_LOGO_URL, PLATFORM_ICON_URL } from '../branding/platformBrandAssets';

/* 
 NEXUSTECH OFFICIAL BRAND SOURCE = USER PROVIDED PNG ONLY
 DO NOT GENERATE FROM SVG
 DO NOT CONVERT
 DO NOT REDESIGN
 DO NOT REPLACE
*/

interface NexusTechLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'full' | 'icon' | 'compact' | 'horizontal';
  className?: string;
  showTagline?: boolean;
}

/**
 * NexusTechLogo - Official Logo Component for NexusTech OS Platform.
 * 
 * Renders EXCLUSIVELY the official logo image file provided for PlatformBrand.
 * Preserves original aspect ratio and object-contain.
 */
export const NexusTechLogo: React.FC<NexusTechLogoProps> = ({
  size = 'md',
  variant = 'full',
  className = '',
}) => {
  const sizeMap = {
    xs: 'h-6 w-auto max-w-full object-contain',
    sm: 'h-8 w-auto max-w-full object-contain',
    md: 'h-10 w-auto max-w-full object-contain',
    lg: 'h-14 w-auto max-w-full object-contain',
    xl: 'h-20 w-auto max-w-full object-contain',
  };

  const szClass = sizeMap[size] || sizeMap.md;
  const primarySrc = variant === 'icon' ? PLATFORM_ICON_URL : PLATFORM_LOGO_URL;
  const [loadError, setLoadError] = useState(false);

  if (loadError) {
    return (
      <div className={`flex items-center space-x-1.5 font-black tracking-tight text-white ${className}`}>
        <span className="text-indigo-400">NexusTech</span>
        <span className="text-[10px] px-1 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono">OS</span>
      </div>
    );
  }

  return (
    <img
      src={primarySrc}
      alt="NexusTech OS"
      className={`${szClass} ${className}`}
      onError={() => setLoadError(true)}
    />
  );
};


