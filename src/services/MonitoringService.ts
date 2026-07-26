import { ResilienceService } from './ResilienceService';
import { SaasManagementService } from './SaasManagementService';

export class MonitoringService {
  public static getSystemMetrics() {
    return {
      totalTenants: SaasManagementService.getTenants().length,
      activeSubscriptions: SaasManagementService.getInvoices().filter(i => i.status === 'paid').length,
    };
  }

  public static getCircuitBreakers() {
    return ResilienceService.getCircuitBreakers();
  }

  public static getServiceHealth() {
    return { status: 'healthy', uptime: 99.99 };
  }
}
