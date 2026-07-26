import { SaasManagementService } from './SaasManagementService';
import { SaasAuditLog } from '../types';

export class AuditService {
  public static getAuditLogs(): SaasAuditLog[] {
    return SaasManagementService.getAuditLogs();
  }

  public static logAction(action: string, actor: string, details: string, tenantId?: string): void {
    const tid = tenantId || 'system';
    SaasManagementService.addAuditLog(tid, tid, actor, action, details);
  }
}
