import { DocumentSyncEvents } from '../types/documentSync';

type EventCallback<K extends keyof DocumentSyncEvents> = (data: DocumentSyncEvents[K]) => void;

class DocumentSyncEventBus {
  private listeners: Map<keyof DocumentSyncEvents, Set<EventCallback<any>>> = new Map();

  public on<K extends keyof DocumentSyncEvents>(event: K, callback: EventCallback<K>): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    const eventSet = this.listeners.get(event)!;
    eventSet.add(callback);

    return () => {
      eventSet.delete(callback);
    };
  }

  public emit<K extends keyof DocumentSyncEvents>(event: K, data: DocumentSyncEvents[K]): void {
    const tStart = performance.now();
    console.log(`[TRACE-ETAPA-12] [EVENT-EMIT] [INÍCIO] Evento: ${String(event)}`, {
      event,
      data,
      timestamp: new Date().toISOString()
    });
    const eventSet = this.listeners.get(event);
    if (eventSet) {
      eventSet.forEach(cb => {
        try {
          cb(data);
        } catch (err) {
          console.error(`[TRACE-EXCECAO] [DocumentSyncEventBus] Erro ao executar listener para "${String(event)}":`, err);
        }
      });
    }
    const duration = Math.round(performance.now() - tStart);
    console.log(`[TRACE-ETAPA-12] [EVENT-EMIT] [FIM] Evento: ${String(event)} | Listeners notificados: ${eventSet?.size || 0} | Tempo: ${duration}ms`);
  }

  public removeAllListeners(): void {
    this.listeners.clear();
  }
}

export const syncEventBus = new DocumentSyncEventBus();
