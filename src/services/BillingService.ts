import { SaasManagementService } from './SaasManagementService';
import { SaasBillingInvoice } from '../types';

export class BillingService {
  public static getInvoices(): SaasBillingInvoice[] {
    return SaasManagementService.getInvoices();
  }

  public static generateInvoice(tenantId: string, amount: number, description: string): SaasBillingInvoice {
    const invoices = SaasManagementService.getInvoices();
    const newInvoice: SaasBillingInvoice = {
      id: 'inv-' + Date.now(),
      tenantId,
      tenantName: tenantId,
      receiptNumber: 'INV-' + Math.floor(100000 + Math.random() * 900000),
      amount,
      status: 'pending',
      dueDate: new Date(Date.now() + 15 * 86400000).toISOString(),
      paymentMethod: 'pix',
      description,
    };
    invoices.push(newInvoice);
    SaasManagementService.saveInvoices(invoices);
    return newInvoice;
  }

  public static payInvoice(invoiceId: string): boolean {
    const invoices = SaasManagementService.getInvoices();
    const inv = invoices.find(i => i.id === invoiceId);
    if (inv) {
      inv.status = 'paid';
      inv.paidAt = new Date().toISOString();
      SaasManagementService.saveInvoices(invoices);
      return true;
    }
    return false;
  }
}
