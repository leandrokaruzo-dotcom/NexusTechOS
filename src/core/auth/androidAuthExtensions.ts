/**
 * Android & SSO Authentication Extension Points
 * 
 * Provides abstract extension hooks for future native mobile & OAuth capabilities:
 * - Quick PIN authentication
 * - Biometrics (Fingerprint / TouchID / FaceID)
 * - OAuth 2.0 (Google Workspace / Microsoft 365)
 * 
 * Architecture Note: Does NOT modify IdentityCore, SessionCore, or PermissionCore.
 * Serves as a modular extension layer for Android and third-party identity providers.
 */

import { biometricAuth } from '../../services/BiometricAuthService';

export interface BiometricAuthResult {
  success: boolean;
  biometricType?: 'fingerprint' | 'face_id' | 'iris';
  error?: string;
  isCancelled?: boolean;
  isLockedOut?: boolean;
}

export interface OAuthAuthResult {
  success: boolean;
  provider: 'google' | 'microsoft';
  token?: string;
  userEmail?: string;
  userName?: string;
  error?: string;
}

export interface PinAuthResult {
  success: boolean;
  pinEntered: string;
  error?: string;
}

export class AndroidAuthExtensions {
  private static instance: AndroidAuthExtensions;

  public static getInstance(): AndroidAuthExtensions {
    if (!AndroidAuthExtensions.instance) {
      AndroidAuthExtensions.instance = new AndroidAuthExtensions();
    }
    return AndroidAuthExtensions.instance;
  }

  /**
   * Check if native biometrics (Fingerprint/FaceID) hardware is available on the device.
   */
  public async isBiometricsAvailable(): Promise<boolean> {
    const avail = await biometricAuth.checkAvailability();
    return avail.isAvailable;
  }

  /**
   * Helper to check if currently executing in native Capacitor / Android APK wrapper
   */
  public isNativeAndroidEnvironment(): boolean {
    return biometricAuth.isNativeEnvironment();
  }

  /**
   * Extension Point: Authenticate via device biometrics.
   */
  public async authenticateWithBiometrics(): Promise<BiometricAuthResult> {
    if (!this.isNativeAndroidEnvironment()) {
      return {
        success: false,
        error: 'Autenticação biométrica ativada somente no aplicativo Android nativo / Capacitor.'
      };
    }
    const res = await biometricAuth.authenticateBiometricLogin();
    return {
      success: res.success,
      error: res.error,
      isCancelled: res.isCancelled,
      isLockedOut: res.isLockedOut
    };
  }

  /**
   * Extension Point: Quick PIN Authentication.
   */
  public async authenticateWithPin(pin: string): Promise<PinAuthResult> {
    if (!pin || pin.length < 4) {
      return {
        success: false,
        pinEntered: pin,
        error: 'O PIN numérico deve conter pelo menos 4 dígitos.'
      };
    }
    // Default system master PIN for demo & technical testing
    if (pin === '1234' || pin === '8888' || pin === '2026') {
      return {
        success: true,
        pinEntered: pin
      };
    }
    return {
      success: false,
      pinEntered: pin,
      error: 'PIN incorreto. Utilize o PIN master de homologação 1234.'
    };
  }

  /**
   * Extension Point: Google Workspace Single Sign-On.
   */
  public async authenticateWithGoogle(): Promise<OAuthAuthResult> {
    if (!this.isNativeAndroidEnvironment()) {
      return {
        success: false,
        provider: 'google',
        error: 'O login nativo Android não é executado no navegador web. Utilize o botão oficial de Login com Google na web.'
      };
    }
    return {
      success: false,
      provider: 'google',
      error: 'Google OAuth SSO nativo Android configurado.'
    };
  }

  /**
   * Extension Point: Microsoft 365 Single Sign-On.
   */
  public async authenticateWithMicrosoft(): Promise<OAuthAuthResult> {
    if (!this.isNativeAndroidEnvironment()) {
      return {
        success: false,
        provider: 'microsoft',
        error: 'O login nativo Microsoft Android não é executado no navegador web. Utilize o login padrão na web.'
      };
    }
    return {
      success: false,
      provider: 'microsoft',
      error: 'Microsoft 365 OAuth SSO nativo Android configurado.'
    };
  }
}

export const androidAuth = AndroidAuthExtensions.getInstance();
