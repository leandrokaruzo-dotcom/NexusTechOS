import { isNativePlatform } from './capacitorMobile';
import { getPublicAppUrl } from './previewHelper';

/**
 * Returns the base API URL based on runtime environment:
 * - Native Mobile (Capacitor/Android/iOS): Uses VITE_API_URL or getPublicAppUrl()
 * - Web / AI Studio Preview: Empty string (relative to origin)
 */
export function getApiBaseUrl(): string {
  if (isNativePlatform()) {
    const metaEnv = (import.meta as any).env || {};
    const viteApiUrl = metaEnv.VITE_API_URL;
    if (viteApiUrl && typeof viteApiUrl === 'string' && viteApiUrl.trim().length > 0) {
      return viteApiUrl.trim().replace(/\/+$/, '');
    }
    const publicUrl = getPublicAppUrl();
    if (publicUrl) {
      return publicUrl.replace(/\/+$/, '');
    }
  }
  return '';
}

export function buildApiUrl(endpoint: string): string {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const baseUrl = getApiBaseUrl();
  return `${baseUrl}${cleanEndpoint}`;
}
