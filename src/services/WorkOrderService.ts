import { ReceiptService } from './ReceiptService';
import { Receipt } from '../types';

export class WorkOrderService {
  public static subscribe(db: any, tenantId: string, onNext: (snapshot: any) => void, onError: (err: any) => void) {
    return ReceiptService.subscribe(db, tenantId, onNext, onError);
  }

  public static async add(db: any, tenantId: string, receipt: Receipt): Promise<void> {
    return ReceiptService.set(db, tenantId, receipt);
  }

  public static async update(db: any, tenantId: string, receipt: Receipt): Promise<void> {
    return ReceiptService.set(db, tenantId, receipt);
  }

  public static async delete(db: any, tenantId: string, id: string): Promise<void> {
    return ReceiptService.delete(db, tenantId, id);
  }
}
