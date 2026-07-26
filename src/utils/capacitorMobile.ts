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
 * Handles PDF saving across Web and Native Android/iOS filesystem
 */
export async function savePdfMobile(doc: any, fileName: string): Promise<void> {
  if (isNativePlatform()) {
    try {
      const pdfBase64 = doc.output('datauristring').split(',')[1];
      const result = await Filesystem.writeFile({
        path: fileName,
        data: pdfBase64,
        directory: Directory.Documents,
        recursive: true
      });
      console.log('[Capacitor] File saved successfully:', result.uri);
      alert(`Arquivo salvo em Documentos: ${fileName}`);
      return;
    } catch (err) {
      console.warn('[Capacitor] Filesystem save error, falling back to standard download:', err);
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
