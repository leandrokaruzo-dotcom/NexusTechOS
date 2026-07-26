import { playNotificationChime } from '../../utils';

export class NotificationService {
  public static playSound() {
    playNotificationChime();
  }

  public static async requestPermission(): Promise<boolean> {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }
    return false;
  }

  public static sendNativeNotification(title: string, body: string, onClick?: () => void) {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      const notification = new Notification(title, { body, requireInteraction: true });
      if (onClick) {
        notification.onclick = () => {
          window.focus();
          onClick();
        };
      }
    }
  }
}
