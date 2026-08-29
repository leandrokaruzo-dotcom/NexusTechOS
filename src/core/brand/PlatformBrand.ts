import { PLATFORM_LOGO_URL, PLATFORM_ICON_URL, NEXUSTECH_ICON } from '../../branding/platformBrandAssets';

/* 
 NEXUSTECH OFFICIAL BRAND SOURCE = USER PROVIDED PNG ONLY
 DO NOT GENERATE FROM SVG
 DO NOT CONVERT
 DO NOT REDESIGN
 DO NOT REPLACE
*/
export const PLATFORM_OFFICIAL_LOGO = PLATFORM_LOGO_URL;
export const PLATFORM_OFFICIAL_ICON = PLATFORM_ICON_URL;

export interface PlatformPalette {
  primary: string;       // Dark Navy: #082a45
  secondary: string;     // Cyan: #00c2ff
  accent: string;        // Sky Blue / Emerald: #38bdf8
  bgDark: string;        // Deep Canvas: #07090e
  surfaceDark: string;   // Glass Card: #0e131d
  borderDark: string;    // Border: #1e293b
  textPrimary: string;   // White: #f8fafc
  textSecondary: string; // Slate: #94a3b8
}

export interface PlatformTypography {
  fontFamily: string;
  headingFont: string;
  monoFont: string;
}

export interface PlatformAndroidConfig {
  packageName: string;
  appName: string;
  scheme: string;
  versionCode: number;
}

export interface PlatformBrandConfig {
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  version: string;
  build: string;
  logoUrl: string;       // Dynamic runtime URL (PLATFORM_LOGO_URL unless customLogoUrl is provided)
  customLogoUrl?: string; // Optional custom logo URL uploaded by user (data:image/ or http/https)
  iconUrl: string;
  splashUrl: string;
  faviconUrl: string;
  manifestUrl: string;
  palette: PlatformPalette;
  typography: PlatformTypography;
  android: PlatformAndroidConfig;
  customizable: boolean;
}

const STORAGE_KEY = 'nexustech_platform_brand_config';

/**
 * Validates if a custom logo URL is a real user-uploaded asset (data:image/ or http/https/blob)
 * and NOT a bundler runtime asset or legacy static file path.
 */
export function isCustomLogoUrlValid(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;

  // Bundler assets or static public paths are NOT custom logos
  if (
    trimmed.includes('assets/') ||
    trimmed.includes('/branding/') ||
    trimmed.includes('nexustech-os') ||
    trimmed.includes('nexustech-logo')
  ) {
    return false;
  }

  // Must be an explicit custom uploaded image data URI, blob or external HTTP(S) URL
  if (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:')
  ) {
    return true;
  }

  return false;
}

/**
 * Canonical helper to resolve the active platform logo URL.
 * Always resolves to the execution-time Vite imported asset (PLATFORM_LOGO_URL)
 * unless a valid user-uploaded custom logo Data URL is present.
 */
export function getPlatformLogoUrl(customLogoUrl?: string): string {
  if (isCustomLogoUrlValid(customLogoUrl)) {
    return customLogoUrl!;
  }
  return PLATFORM_LOGO_URL;
}

/**
 * PlatformBrand - Single Source of Truth for NexusTech OS Platform Branding.
 * NEXUSTECH PLATFORM BRAND — DO NOT REPLACE
 * 
 * Separates Platform SaaS Identity from Tenant Client Identities.
 * Provides all institutional visual tokens, logos, icons, colors, and PWA/Android configs.
 */
export class PlatformBrand {
  private static instance: PlatformBrand;

  private defaultConfig: PlatformBrandConfig = {
    name: 'NexusTech OS',
    shortName: 'NexusTech',
    tagline: 'Plataforma Inteligente para Assistência Técnica',
    description: 'Sistema Operacional SaaS de Alta Performance para Gestão Técnica, Ordem de Serviço e Inteligência Operacional.',
    version: '1.0.0',
    build: 'Build C-03 (Platform Brand Release)',
    logoUrl: PLATFORM_OFFICIAL_LOGO,
    iconUrl: PLATFORM_OFFICIAL_ICON,
    splashUrl: PLATFORM_OFFICIAL_LOGO,
    faviconUrl: '/branding/icons/favicon-32x32.png',
    manifestUrl: '/manifest.json',
    palette: {
      primary: '#082a45',
      secondary: '#00c2ff',
      accent: '#38bdf8',
      bgDark: '#07090e',
      surfaceDark: '#0e131d',
      borderDark: '#1e293b',
      textPrimary: '#f8fafc',
      textSecondary: '#94a3b8'
    },
    typography: {
      fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      headingFont: 'Plus Jakarta Sans, sans-serif',
      monoFont: 'JetBrains Mono, monospace'
    },
    android: {
      packageName: 'com.nexustech.os',
      appName: 'NexusTech OS',
      scheme: 'nexustechos',
      versionCode: 100
    },
    customizable: true
  };

  private config: PlatformBrandConfig;

  public static get logo(): string {
    return PlatformBrand.get().logoUrl;
  }

  public static get favicon(): string {
    return PlatformBrand.get().faviconUrl;
  }

  public static get splash(): string {
    return PlatformBrand.get().splashUrl;
  }

  public static get appIcon(): string {
    return PlatformBrand.get().iconUrl;
  }

  public static get primaryColor(): string {
    return PlatformBrand.getInstance().config.palette.primary;
  }

  public static get secondaryColor(): string {
    return PlatformBrand.getInstance().config.palette.secondary;
  }

  private constructor() {
    this.config = { ...this.defaultConfig };
    this.loadFromStorage();
  }

  private loadFromStorage(): void {
    if (typeof window === 'undefined') return;
    try {
      // Check both current key and legacy key
      const stored = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('nexustech_platform_brand_config_v1');
      if (stored) {
        const parsed = JSON.parse(stored);

        // Strip legacy runtime asset URLs from stored config object
        const cleanConfig = { ...parsed };
        delete cleanConfig.logoUrl;
        delete cleanConfig.iconUrl;
        delete cleanConfig.splashUrl;
        delete cleanConfig.faviconUrl;

        if (cleanConfig.customLogoUrl && !isCustomLogoUrlValid(cleanConfig.customLogoUrl)) {
          delete cleanConfig.customLogoUrl;
        }

        this.config = {
          ...this.defaultConfig,
          ...cleanConfig,
          palette: { ...this.defaultConfig.palette, ...(cleanConfig.palette || {}) },
          typography: { ...this.defaultConfig.typography, ...(cleanConfig.typography || {}) },
          android: { ...this.defaultConfig.android, ...(cleanConfig.android || {}) }
        };
      }
      
      // Clear legacy storage key if present
      localStorage.removeItem('nexustech_platform_brand_config_v1');
    } catch (e) {
      console.warn('Failed to load PlatformBrand config from localStorage', e);
    }
  }

  private saveToStorage(): void {
    if (typeof window === 'undefined') return;
    try {
      const configToPersist = { ...this.config };

      // CRITICAL: NEVER persist runtime asset URLs into localStorage!
      delete (configToPersist as any).logoUrl;
      delete (configToPersist as any).iconUrl;
      delete (configToPersist as any).splashUrl;
      delete (configToPersist as any).faviconUrl;

      if (configToPersist.customLogoUrl && !isCustomLogoUrlValid(configToPersist.customLogoUrl)) {
        delete configToPersist.customLogoUrl;
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(configToPersist));
      window.dispatchEvent(new Event('platform_brand_updated'));
    } catch (e) {
      console.warn('Failed to save PlatformBrand config to localStorage', e);
    }
  }

  private static getInstance(): PlatformBrand {
    if (!PlatformBrand.instance) {
      PlatformBrand.instance = new PlatformBrand();
    }
    return PlatformBrand.instance;
  }

  /**
   * Returns the current snapshot of Platform Brand configuration with dynamically resolved logo assets.
   */
  public static get(): PlatformBrandConfig {
    const inst = PlatformBrand.getInstance();
    const resolvedLogo = getPlatformLogoUrl(inst.config.customLogoUrl);

    return {
      ...inst.config,
      logoUrl: resolvedLogo,
      iconUrl: PLATFORM_OFFICIAL_ICON,
      splashUrl: resolvedLogo,
      faviconUrl: '/branding/icons/favicon-32x32.png',
    };
  }

  /**
   * Updates Platform Brand configuration and persists to localStorage.
   */
  public static updateConfig(newConfig: Partial<PlatformBrandConfig>): PlatformBrandConfig {
    const inst = PlatformBrand.getInstance();

    let customLogoUrl = inst.config.customLogoUrl;
    if (newConfig.customLogoUrl) {
      customLogoUrl = isCustomLogoUrlValid(newConfig.customLogoUrl) ? newConfig.customLogoUrl : undefined;
    } else if (newConfig.logoUrl && isCustomLogoUrlValid(newConfig.logoUrl)) {
      customLogoUrl = newConfig.logoUrl;
    }

    inst.config = {
      ...inst.config,
      ...newConfig,
      customLogoUrl,
      palette: {
        ...inst.config.palette,
        ...(newConfig.palette || {})
      },
      typography: {
        ...inst.config.typography,
        ...(newConfig.typography || {})
      },
      android: {
        ...inst.config.android,
        ...(newConfig.android || {})
      }
    };

    inst.saveToStorage();
    return PlatformBrand.get();
  }

  /**
   * Resets Platform Brand configuration back to system default assets.
   */
  public static resetToDefault(): PlatformBrandConfig {
    const inst = PlatformBrand.getInstance();
    inst.config = { ...inst.defaultConfig, customLogoUrl: undefined };
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('nexustech_platform_brand_config_v1');
      window.dispatchEvent(new Event('platform_brand_updated'));
    }
    return PlatformBrand.get();
  }

  /**
   * Applies Platform Brand Favicon and Document Title globally for Platform contexts.
   */
  public static applyPlatformHead(pageTitle?: string): void {
    if (typeof document === 'undefined') return;

    const brand = PlatformBrand.get();
    document.title = pageTitle ? `${pageTitle} — ${brand.name}` : `${brand.name} — ${brand.tagline}`;

    const iconHref = brand.faviconUrl || brand.iconUrl || PLATFORM_OFFICIAL_LOGO;
    const logoHref = brand.logoUrl || PLATFORM_OFFICIAL_LOGO;

    // Update or append main favicon icon link
    let existingFavicon = document.querySelector("link[rel='icon'][type='image/svg+xml']") as HTMLLinkElement || document.querySelector("link[rel*='icon']") as HTMLLinkElement;
    if (existingFavicon) {
      existingFavicon.href = iconHref;
    } else {
      const link = document.createElement('link');
      link.rel = 'icon';
      link.type = 'image/svg+xml';
      link.href = iconHref;
      document.head.appendChild(link);
    }

    // Update or append apple-touch-icon
    let appleTouchIcon = document.querySelector("link[rel='apple-touch-icon']") as HTMLLinkElement;
    if (appleTouchIcon) {
      appleTouchIcon.href = iconHref;
    } else {
      const link = document.createElement('link');
      link.rel = 'apple-touch-icon';
      link.href = iconHref;
      document.head.appendChild(link);
    }

    // Update alternate icon
    let alternateIcon = document.querySelector("link[rel='alternate icon']") as HTMLLinkElement;
    if (alternateIcon) {
      alternateIcon.href = logoHref;
    }
  }
}

