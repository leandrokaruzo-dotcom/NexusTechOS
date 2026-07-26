import { PartsService } from './PartsService';
import { SparePart } from '../types';

export class InventoryService {
  public static subscribe(db: any, tenantId: string, onNext: (snapshot: any) => void, onError: (err: any) => void) {
    return PartsService.subscribe(db, tenantId, onNext, onError);
  }

  public static async add(db: any, tenantId: string, part: SparePart): Promise<void> {
    return PartsService.add(db, tenantId, part);
  }

  public static async update(db: any, tenantId: string, part: SparePart): Promise<void> {
    return PartsService.update(db, tenantId, part);
  }

  public static async delete(db: any, tenantId: string, id: string): Promise<void> {
    return PartsService.delete(db, tenantId, id);
  }
}
