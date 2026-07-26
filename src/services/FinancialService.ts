import { CashFlowService } from './CashFlowService';
import { Transaction } from '../types';

export class FinancialService {
  public static subscribe(db: any, tenantId: string, onNext: (snapshot: any) => void, onError: (err: any) => void) {
    return CashFlowService.subscribe(db, tenantId, onNext, onError);
  }

  public static async add(db: any, tenantId: string, transaction: Transaction): Promise<void> {
    return CashFlowService.add(db, tenantId, transaction);
  }

  public static async update(db: any, tenantId: string, transaction: Transaction): Promise<void> {
    return CashFlowService.update(db, tenantId, transaction);
  }

  public static async softDelete(db: any, tenantId: string, id: string, deletedDoc: Transaction): Promise<void> {
    return CashFlowService.softDelete(db, tenantId, id, deletedDoc);
  }
}
