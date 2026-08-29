/**
 * Utility functions for detecting iframe embedded preview environments
 * and resolving the official public application URL.
 */

export function isEmbeddedPreview(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function getPublicAppUrl(): string | null {
  // Check VITE_PUBLIC_APP_URL first, then APP_URL
  const metaEnv = (import.meta as any).env || {};
  const vitePublicUrl = metaEnv.VITE_PUBLIC_APP_URL;
  const appUrl = metaEnv.APP_URL;

  const candidate = vitePublicUrl || appUrl;

  if (candidate && typeof candidate === 'string') {
    const trimmed = candidate.trim();
    if (
      trimmed.length > 0 &&
      !trimmed.includes('MY_APP_URL') &&
      !trimmed.startsWith('blob:') &&
      !trimmed.startsWith('data:')
    ) {
      return trimmed;
    }
  }

  // If running directly in top window and not in blob/data URL
  if (typeof window !== 'undefined' && !isEmbeddedPreview()) {
    const origin = window.location.origin;
    if (origin && !origin.startsWith('blob:') && !origin.startsWith('data:') && origin !== 'null') {
      return origin;
    }
  }

  return null;
}
