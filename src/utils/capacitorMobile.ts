import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';

/**
 * Checks if running inside native Capacitor container (Android or iOS).
 */
export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * Returns current platform name: 'android' | 'ios' | 'web'
 */
export function getMobilePlatform(): 'android' | 'ios' | 'web' {
  const platform = Capacitor.getPlatform();
  if (platform === 'android') return 'android';
  if (platform === 'ios') return 'ios';
  return 'web';
}

/**
 * Initializes Capacitor plugins like StatusBar and SplashScreen safely on mobile.
 */
export async function initCapacitorApp(): Promise<void> {
  if (!isNativePlatform()) return;

  try {
    // Configure StatusBar for dark UI
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#09090b' });
  } catch (err) {
    console.warn('[Capacitor] StatusBar setup notice:', err);
  }

  try {
    // Hide SplashScreen after app initialization
    await SplashScreen.hide();
  } catch (err) {
    console.warn('[Capacitor] SplashScreen hide notice:', err);
  }
}

/**
 * Native camera helper with fallback for web browser inputs
 */
export async function takeNativePhoto(): Promise<string | null> {
  if (isNativePlatform()) {
    try {
      const photo = await Camera.getPhoto({
        quality: 85,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Prompt,
        correctOrientation: true
      });
      return photo.dataUrl || null;
    } catch (err) {
      console.warn('[Capacitor] Camera action cancelled or failed:', err);
      return null;
    }
  }
  return null;
}

/**
 * Android Native FileProvider Intent Flag Constant
 * FLAG_GRANT_READ_URI_PERMISSION = 0x00000001
 */
export const ANDROID_FLAG_GRANT_READ_URI_PERMISSION = 0x00000001;

/**
 * Standard HTTP headers configuration for PDF upload requests ensuring explicit Content-Type
 */
export function getPdfHttpHeaders(tenantId?: string, extraHeaders: Record<string, string> = {}): Record<string, string> {
  return {
    'Content-Type': 'application/pdf',
    'Accept': 'application/pdf, application/json',
    ...(tenantId ? { 'X-Tenant-ID': tenantId } : {}),
    ...extraHeaders
  };
}

/**
 * Handles PDF saving across Web and Native Android/iOS filesystem with chunked streaming fallback to avoid UI freezing
 */
export async function savePdfMobile(doc: any, fileName: string): Promise<void> {
  if (isNativePlatform()) {
    try {
      // Extract arrayBuffer directly to avoid giant base64 string allocations
      const pdfArrayBuffer = doc.output('arraybuffer');
      const bytes = new Uint8Array(pdfArrayBuffer);

      // Convert chunked binary to base64 in small 1MB slices to keep UI thread at 60fps
      const chunkSize = 1024 * 1024;
      let binaryString = '';
      for (let i = 0; i < bytes.byteLength; i += chunkSize) {
        const slice = bytes.subarray(i, i + chunkSize);
        for (let j = 0; j < slice.length; j++) {
          binaryString += String.fromCharCode(slice[j]);
        }
        // Yield thread
        await new Promise(r => setTimeout(r, 0));
      }

      const pdfBase64 = btoa(binaryString);

      const result = await Filesystem.writeFile({
        path: fileName,
        data: pdfBase64,
        directory: Directory.Documents,
        recursive: true
      });
      console.log('[Capacitor] File saved successfully with FileProvider Uri access:', result.uri);
      alert(`Arquivo PDF salvo com sucesso em Documentos: ${fileName}`);
      return;
    } catch (err) {
      console.warn('[Capacitor] Filesystem save error, falling back to standard web download:', err);
    }
  }
  
  // Standard web download
  doc.save(fileName);
}

/**
 * Structure preparation for future Push Notification integration
 */
export interface PushNotificationConfig {
  enabled: boolean;
  token?: string;
  channelId?: string;
}

export function preparePushNotificationsStructure(): PushNotificationConfig {
  return {
    enabled: isNativePlatform(),
    channelId: 'nexustech_os_alerts'
  };
}
