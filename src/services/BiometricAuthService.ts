import { Capacitor } from '@capacitor/core';
import { 
  NativeBiometric, 
  BiometryType, 
  AccessControl, 
  BiometricAuthError 
} from '@capgo/capacitor-native-biometric';

export interface BiometricAvailability {
  isAvailable: boolean;
  biometryType: BiometryType | number;
  biometryTypeName: string;
  hasHardware: boolean;
  hasEnrolled: boolean;
  errorReason?: string;
}

export interface BiometricAuthResponse {
  success: boolean;
  uid?: string;
  email?: string;
  error?: string;
  isCancelled?: boolean;
  isLockedOut?: boolean;
}

const STORAGE_KEY_UID = 'nexustech_biometric_enabled_uid';
const STORAGE_KEY_EMAIL = 'nexustech_biometric_enabled_email';
const STORAGE_KEY_DATE = 'nexustech_biometric_enabled_at';
const SECURE_STORE_PREFIX = 'nexustech_biometric_token_';

export class BiometricAuthService {
  private static instance: BiometricAuthService;

  public static getInstance(): BiometricAuthService {
    if (!BiometricAuthService.instance) {
      BiometricAuthService.instance = new BiometricAuthService();
    }
    return BiometricAuthService.instance;
  }

  /**
   * Identifies whether the application is running inside a native mobile runtime (Android / Capacitor).
   * Safe to call on any browser or preview environment without throwing errors.
   */
  public isNativeEnvironment(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      return Capacitor.isNativePlatform();
    } catch {
      return false;
    }
  }

  /**
   * Translates internal BiometryType into a user-friendly label.
   */
  private getBiometryTypeName(type: BiometryType | number): string {
    switch (type) {
      case BiometryType.FINGERPRINT:
        return 'Impressão Digital';
      case BiometryType.FACE_ID:
      case BiometryType.FACE_AUTHENTICATION:
        return 'Reconhecimento Facial / FaceID';
      case BiometryType.IRIS_AUTHENTICATION:
        return 'Reconhecimento de Íris';
      case BiometryType.MULTIPLE:
        return 'Biometria (Digital / Facial)';
      default:
        return 'Biometria Nativa';
    }
  }

  /**
   * Verifies if biometric hardware is present and user has credentials enrolled.
   */
  public async checkAvailability(): Promise<BiometricAvailability> {
    if (!this.isNativeEnvironment()) {
      return {
        isAvailable: false,
        biometryType: BiometryType.NONE,
        biometryTypeName: 'Indisponível (Navegador Web)',
        hasHardware: false,
        hasEnrolled: false,
        errorReason: 'Acesso biométrico disponível apenas no aplicativo Android/Capacitor nativo.'
      };
    }

    try {
      const result = await NativeBiometric.isAvailable({ useFallback: false });
      
      let errorReason: string | undefined;
      let hasHardware = true;
      let hasEnrolled = true;

      if (!result.isAvailable) {
        if (result.errorCode === BiometricAuthError.BIOMETRICS_UNAVAILABLE) {
          hasHardware = false;
          hasEnrolled = false;
          errorReason = 'Dispositivo não possui leitor biométrico compatível.';
        } else if (result.errorCode === BiometricAuthError.BIOMETRICS_NOT_ENROLLED) {
          hasHardware = true;
          hasEnrolled = false;
          errorReason = 'Nenhuma biometria cadastrada no aparelho. Configure nas configurações do Android.';
        } else if (result.errorCode === BiometricAuthError.USER_LOCKOUT || result.errorCode === BiometricAuthError.USER_TEMPORARY_LOCKOUT) {
          errorReason = 'Biometria temporariamente bloqueada pelo sistema operacional.';
        } else {
          errorReason = 'Sensor biométrico indisponível no momento.';
        }
      }

      return {
        isAvailable: Boolean(result.isAvailable),
        biometryType: result.biometryType ?? BiometryType.NONE,
        biometryTypeName: this.getBiometryTypeName(result.biometryType ?? BiometryType.NONE),
        hasHardware,
        hasEnrolled,
        errorReason
      };
    } catch (err: any) {
      console.warn('[BiometricAuthService] Error checking availability:', err);
      return {
        isAvailable: false,
        biometryType: BiometryType.NONE,
        biometryTypeName: 'Indisponível',
        hasHardware: false,
        hasEnrolled: false,
        errorReason: err?.message || 'Falha ao consultar hardware biométrico.'
      };
    }
  }

  /**
   * Retrieves the UID for which biometrics are configured on this device.
   */
  public getConfiguredUser(): { uid: string | null; email: string | null; enabledAt: string | null } {
    if (typeof window === 'undefined') {
      return { uid: null, email: null, enabledAt: null };
    }
    const uid = localStorage.getItem(STORAGE_KEY_UID);
    const email = localStorage.getItem(STORAGE_KEY_EMAIL);
    const enabledAt = localStorage.getItem(STORAGE_KEY_DATE);
    return { uid, email, enabledAt };
  }

  /**
   * Checks if biometric login is configured and active for a given UID on this device.
   */
  public async isBiometricsConfiguredForUser(targetUid?: string): Promise<boolean> {
    if (!this.isNativeEnvironment()) return false;
    const { uid } = this.getConfiguredUser();
    if (!uid) return false;
    if (targetUid && uid !== targetUid) return false;

    // Verify hardware readiness
    const avail = await this.checkAvailability();
    return avail.isAvailable;
  }

  /**
   * Activates biometrics for the authenticated user on this device.
   * Prompts the native OS biometric dialog to confirm ownership before saving the local authorization.
   */
  public async enableBiometrics(uid: string, email: string): Promise<{ success: boolean; error?: string }> {
    if (!this.isNativeEnvironment()) {
      return {
        success: false,
        error: 'A biometria só pode ser ativada no aplicativo nativo Android.'
      };
    }

    if (!uid || !email) {
      return {
        success: false,
        error: 'Identificador de usuário ou e-mail inválido.'
      };
    }

    const avail = await this.checkAvailability();
    if (!avail.isAvailable) {
      return {
        success: false,
        error: avail.errorReason || 'Hardware biométrico não está disponível ou não há digitais cadastradas.'
      };
    }

    try {
      // 1. Trigger native BiometricPrompt to verify user identity
      await NativeBiometric.verifyIdentity({
        title: 'Ativação de Biometria',
        subtitle: 'NexusTech OS',
        description: 'Confirme sua biometria para autorizar o acesso rápido neste aparelho.',
        negativeButtonText: 'Cancelar',
        useFallback: false
      });

      // 2. Persist hardware-protected token in Keystore (without storing raw passwords)
      const secureKey = `${SECURE_STORE_PREFIX}${uid}`;
      const payload = JSON.stringify({
        uid,
        email,
        activatedAt: new Date().toISOString(),
        platform: Capacitor.getPlatform()
      });

      try {
        await NativeBiometric.setData({
          key: secureKey,
          value: payload,
          accessControl: AccessControl.BIOMETRY_ANY
        });
      } catch (storeErr) {
        console.warn('[BiometricAuthService] Secure setData notice (fallback to metadata):', storeErr);
      }

      // 3. Save local device configuration marker bound strictly to this UID
      localStorage.setItem(STORAGE_KEY_UID, uid);
      localStorage.setItem(STORAGE_KEY_EMAIL, email);
      localStorage.setItem(STORAGE_KEY_DATE, new Date().toISOString());

      return { success: true };
    } catch (err: any) {
      console.warn('[BiometricAuthService] Enable error:', err);
      const isUserCancel = err?.errorCode === BiometricAuthError.USER_CANCEL ||
                           err?.message?.toLowerCase().includes('cancel') ||
                           err?.code === 'USER_CANCEL';

      if (isUserCancel) {
        return {
          success: false,
          error: 'Ativação cancelada pelo usuário.'
        };
      }

      return {
        success: false,
        error: err?.message || 'Falha na autenticação biométrica durante a ativação.'
      };
    }
  }

  /**
   * Disables biometrics on this device. Removes local keys and preferences.
   * Does NOT alter Firebase accounts or credentials.
   */
  public async disableBiometrics(): Promise<{ success: boolean; error?: string }> {
    const { uid } = this.getConfiguredUser();
    
    if (this.isNativeEnvironment() && uid) {
      try {
        const secureKey = `${SECURE_STORE_PREFIX}${uid}`;
        await NativeBiometric.deleteData({ key: secureKey });
      } catch (err) {
        console.warn('[BiometricAuthService] Notice during deleteData:', err);
      }
    }

    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY_UID);
      localStorage.removeItem(STORAGE_KEY_EMAIL);
      localStorage.removeItem(STORAGE_KEY_DATE);
    }

    return { success: true };
  }

  /**
   * Executes biometric authentication on the login screen.
   * Returns success if native prompt approves and returns the configured UID.
   */
  public async authenticateBiometricLogin(): Promise<BiometricAuthResponse> {
    if (!this.isNativeEnvironment()) {
      return {
        success: false,
        error: 'Autenticação biométrica disponível apenas no aplicativo Android nativo.'
      };
    }

    const { uid, email } = this.getConfiguredUser();
    if (!uid) {
      return {
        success: false,
        error: 'Nenhum acesso biométrico configurado neste aparelho. Faça login com e-mail e senha para ativar.'
      };
    }

    const avail = await this.checkAvailability();
    if (!avail.isAvailable) {
      return {
        success: false,
        error: avail.errorReason || 'Sensor biométrico indisponível.'
      };
    }

    try {
      // Prompt native BiometricPrompt
      await NativeBiometric.verifyIdentity({
        title: 'Autenticação Biométrica',
        subtitle: 'NexusTech OS',
        description: 'Toque no sensor para entrar com segurança.',
        negativeButtonText: 'Entrar com E-mail e Senha',
        useFallback: false
      });

      return {
        success: true,
        uid,
        email: email || undefined
      };
    } catch (err: any) {
      console.warn('[BiometricAuthService] Verification error:', err);

      const errorCode = err?.errorCode;
      const errorMsg = String(err?.message || '').toLowerCase();

      if (
        errorCode === BiometricAuthError.USER_CANCEL ||
        errorCode === BiometricAuthError.APP_CANCEL ||
        errorCode === BiometricAuthError.SYSTEM_CANCEL ||
        errorMsg.includes('cancel')
      ) {
        return {
          success: false,
          isCancelled: true
        };
      }

      if (
        errorCode === BiometricAuthError.USER_LOCKOUT ||
        errorCode === BiometricAuthError.USER_TEMPORARY_LOCKOUT ||
        errorMsg.includes('lockout') ||
        errorMsg.includes('too many')
      ) {
        return {
          success: false,
          isLockedOut: true,
          error: 'Biometria temporariamente indisponível. Use sua senha para entrar.'
        };
      }

      if (
        errorCode === BiometricAuthError.NO_PROTECTED_CREDENTIALS_FOUND ||
        errorMsg.includes('invalidated') ||
        errorMsg.includes('credentials found')
      ) {
        // Keystore changed -> reset local configuration
        await this.disableBiometrics();
        return {
          success: false,
          error: 'A configuração biométrica do aparelho foi alterada. Entre com e-mail e senha para reativar.'
        };
      }

      return {
        success: false,
        error: err?.message || 'Biometria não reconhecida. Tente novamente ou use e-mail e senha.'
      };
    }
  }
}

export const biometricAuth = BiometricAuthService.getInstance();
