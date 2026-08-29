import { collection, doc } from 'firebase/firestore';
import { onSnapshot, setDoc, deleteDoc, writeBatch } from '../firebase';
import { Receipt } from '../types';
import { normalizeReceipt } from '../utils/serviceOrderNormalizer';
import { OperationalLearningService } from './OperationalLearningService';

export class ReceiptService {
  static subscribe(db: any, tenantId: string, onNext: (snapshot: any) => void, onError: (err: any) => void) {
    const tid = tenantId || 'comp-1';
    return onSnapshot(collection(db, "tenants", tid, "receipts"), onNext, onError);
  }

  static async set(db: any, tenantId: string, receipt: Receipt): Promise<void> {
    const tid = tenantId || receipt.companyId || 'comp-1';
    const normalized = normalizeReceipt(receipt, tid);
    await setDoc(doc(db, "tenants", tid, "receipts", normalized.id), normalized);

    // FASE 4.5: Extração não-bloqueante de caso operacional técnico se a OS estiver concluída (Sem PII)
    try {
      OperationalLearningService.buildOperationalCaseFromOs(normalized, tid);
    } catch (err) {
      console.warn('[ReceiptService] Aviso não impeditivo ao processar caso operacional:', err);
    }
  }

  static async delete(db: any, tenantId: string, id: string): Promise<void> {
    const tid = tenantId || 'comp-1';
    await deleteDoc(doc(db, "tenants", tid, "receipts", id));
  }

  static async addReceiptWithBatch(db: any, tenantId: string, fresh: Receipt, autoReceipt?: Receipt): Promise<void> {
    const tid = tenantId || fresh.companyId || 'comp-1';
    const normFresh = normalizeReceipt(fresh, tid);
    const batch = writeBatch(db);
    if (autoReceipt) {
      const normAuto = normalizeReceipt(autoReceipt, tid);
      batch.set(doc(db, "tenants", tid, "receipts", normAuto.id), normAuto);
    }
    batch.set(doc(db, "tenants", tid, "receipts", normFresh.id), normFresh);
    await batch.commit();

    try {
      OperationalLearningService.buildOperationalCaseFromOs(normFresh, tid);
    } catch (err) {
      console.warn('[ReceiptService] Aviso não impeditivo ao processar caso operacional:', err);
    }
  }

  static async updateReceiptWithBatch(db: any, tenantId: string, updated: Receipt, autoReceipt?: Receipt, originalBudget?: Receipt): Promise<void> {
    const tid = tenantId || updated.companyId || 'comp-1';
    const normUpdated = normalizeReceipt(updated, tid);
    const batch = writeBatch(db);
    if (autoReceipt) {
      const normAuto = normalizeReceipt(autoReceipt, tid);
      batch.set(doc(db, "tenants", tid, "receipts", normAuto.id), normAuto);
    }
    if (originalBudget) {
      const normOrig = normalizeReceipt(originalBudget, tid);
      batch.set(doc(db, "tenants", tid, "receipts", normOrig.id), normOrig);
    }
    batch.set(doc(db, "tenants", tid, "receipts", normUpdated.id), normUpdated);
    await batch.commit();

    try {
      OperationalLearningService.buildOperationalCaseFromOs(normUpdated, tid);
    } catch (err) {
      console.warn('[ReceiptService] Aviso não impeditivo ao processar caso operacional:', err);
    }
  }

  static async updateStatusWithBatch(db: any, tenantId: string, targetRec: Receipt, updatedRec: Receipt, autoReceipt?: Receipt): Promise<void> {
    const tid = tenantId || targetRec.companyId || 'comp-1';
    const normTarget = normalizeReceipt(updatedRec, tid);
    const batch = writeBatch(db);
    batch.set(doc(db, "tenants", tid, "receipts", normTarget.id), normTarget);
    if (autoReceipt) {
      const normAuto = normalizeReceipt(autoReceipt, tid);
      batch.set(doc(db, "tenants", tid, "receipts", normAuto.id), normAuto);
    }
    await batch.commit();

    try {
      OperationalLearningService.buildOperationalCaseFromOs(normTarget, tid);
    } catch (err) {
      console.warn('[ReceiptService] Aviso não impeditivo ao processar caso operacional:', err);
    }
  }

  static async convertBudgetWithBatch(db: any, tenantId: string, budgetId: string, updatedBudget: Receipt, autoReceipt: Receipt): Promise<void> {
    const tid = tenantId || updatedBudget.companyId || 'comp-1';
    const normBudget = normalizeReceipt(updatedBudget, tid);
    const normAuto = normalizeReceipt(autoReceipt, tid);
    const batch = writeBatch(db);
    batch.set(doc(db, "tenants", tid, "receipts", budgetId), normBudget);
    batch.set(doc(db, "tenants", tid, "receipts", normAuto.id), normAuto);
    await batch.commit();

    try {
      OperationalLearningService.buildOperationalCaseFromOs(normBudget, tid);
    } catch (err) {
      console.warn('[ReceiptService] Aviso não impeditivo ao processar caso operacional:', err);
    }
  }
}
