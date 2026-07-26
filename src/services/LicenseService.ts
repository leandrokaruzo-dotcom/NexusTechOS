import { SaasManagementService } from './SaasManagementService';
import { SaasPlan, SaasLicense } from '../types';

export class LicenseService {
  public static getPlans(): SaasPlan[] {
    return SaasManagementService.getPlans();
  }

  public static savePlan(plan: SaasPlan): void {
    const plans = SaasManagementService.getPlans();
    const idx = plans.findIndex(p => p.id === plan.id);
    if (idx >= 0) plans[idx] = plan;
    else plans.push(plan);
    SaasManagementService.savePlans(plans);
  }

  public static issueLicense(tenantId: string, planId: string): SaasLicense {
    return {
      id: 'lic-' + Date.now(),
      tenantId,
      type: 'commercial',
      licenseKey: 'LIC-' + Math.random().toString(36).substring(2, 12).toUpperCase(),
      issuedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 365 * 86400000).toISOString(),
      isActive: true,
    };
  }
}
