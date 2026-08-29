import React, { useState, useEffect } from 'react';
import { AuditService } from '../services/AuditService';
import { SaasAuditLog } from '../types';

export function useAudit(tenantId?: string) {
  const [auditLogs, setAuditLogs] = useState<SaasAuditLog[]>([]);

  useEffect(() => {
    setAuditLogs(AuditService.getAuditLogs());
  }, [tenantId]);

  const logAction = (action: string, actor: string, details: string) => {
    AuditService.logAction(action, actor, details, tenantId);
    setAuditLogs(AuditService.getAuditLogs());
  };

  return { auditLogs, logAction };
}
