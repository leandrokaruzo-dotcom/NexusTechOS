import React, { useState, useEffect } from 'react';
import { BillingService } from '../services/BillingService';
import { SaasBillingInvoice } from '../types';

export function useBilling(tenantId?: string) {
  const [invoices, setInvoices] = useState<SaasBillingInvoice[]>([]);

  useEffect(() => {
    setInvoices(BillingService.getInvoices());
  }, [tenantId]);

  const generateInvoice = (amount: number, description: string) => {
    if (!tenantId) return null;
    const inv = BillingService.generateInvoice(tenantId, amount, description);
    setInvoices(BillingService.getInvoices());
    return inv;
  };

  const payInvoice = (invoiceId: string) => {
    const success = BillingService.payInvoice(invoiceId);
    if (success) setInvoices(BillingService.getInvoices());
    return success;
  };

  return { invoices, generateInvoice, payInvoice };
}
