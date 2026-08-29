/**
 * AppScheduler.ts
 * BUILD PERFORMANCE 2.0.2 — SCHEDULER UNIFICADO
 *
 * Singleton central responsável por coordenar todos os ciclos de polling,
 * verificações de segundo plano, eventos de rede e visibilidade de forma
 * observável, previsível e sem concorrência de timers.
 */

import { onAuthChange } from '../firebase';

export type TaskPriority = 'critical' | 'high' | 'normal' | 'low';

export interface ScheduledTask {
  id: string;
  name: string;
  intervalMs: number;
  enabled: boolean;
  runWhenOffline?: boolean;
  runWhenHidden?: boolean;
  requiresAuth?: boolean;
  priority?: TaskPriority;
  lastRunAt?: number;
  nextRunAt?: number;
  isRunning?: boolean;
  timeoutMs?: number;
  execute: () => Promise<void> | void;
  onError?: (error: any) => void;
}

export interface SchedulerStats {
  running: boolean;
  timerCount: number;
  registeredTasks: number;
  enabledTasks: number;
  runningTasks: number;
  isOnline: boolean;
  isVisible: boolean;
  isAuthenticated: boolean;
  lastTickAt: number | null;
  totalExecutions: number;
  totalErrors: number;
  tasks: Array<{
    id: string;
    name: string;
    enabled: boolean;
    priority: TaskPriority;
    intervalMs: number;
    lastRunAt: number | null;
    nextRunAt: number | null;
    isRunning: boolean;
  }>;
}

class AppScheduler {
  private static instance: AppScheduler;

  private initialized = false;
  private running = false;
  private globalTimer: any = null;

  private isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private isVisible = typeof document !== 'undefined' ? document.visibilityState === 'visible' : true;
  private isAuthenticated = false;

  private lastTickAt: number | null = null;
  private tasksMap = new Map<string, ScheduledTask>();
  private activeTaskLocks = new Set<string>();

  private totalExecutions = 0;
  private totalErrors = 0;

  private unsubscribeAuth: (() => void) | null = null;

  private constructor() {}

  public static getInstance(): AppScheduler {
    if (!AppScheduler.instance) {
      AppScheduler.instance = new AppScheduler();
    }
    return AppScheduler.instance;
  }

  /**
   * Inicializa o Scheduler e liga os listeners globais de ciclo de vida e Auth.
   * Método idempotente.
   */
  public init(): void {
    if (this.initialized) return;
    this.initialized = true;

    // Listeners de Conexão e Visibilidade
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline);
      window.addEventListener('offline', this.handleOffline);
      window.addEventListener('focus', this.handleFocus);
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }

    // Escutar Firebase Auth centralizado
    try {
      this.unsubscribeAuth = onAuthChange((user) => {
        const wasAuth = this.isAuthenticated;
        this.isAuthenticated = !!user;

        if (this.isAuthenticated && !wasAuth) {
          console.log('[SCHEDULER] Usuário autenticado. Retomando tarefas de background.');
          this.triggerPriorityTasks();
        } else if (!this.isAuthenticated && wasAuth) {
          console.log('[SCHEDULER] Usuário desautenticado. Pausando tarefas protegidas.');
        }
      });
    } catch (e) {
      console.warn('[SCHEDULER] Erro ao integrar com Firebase Auth listener:', e);
    }

    this.start();
    console.log('[SCHEDULER] Inicializado com sucesso.');
  }

  /**
   * Inicia o ciclo global de 1 segundo (tick)
   */
  public start(): void {
    if (this.running) return;
    this.running = true;

    if (!this.globalTimer) {
      this.globalTimer = setInterval(() => this.tick(), 1000);
    }
  }

  /**
   * Pausa a execução do Scheduler sem remover tarefas
   */
  public stop(): void {
    this.running = false;
    if (this.globalTimer) {
      clearInterval(this.globalTimer);
      this.globalTimer = null;
    }
  }

  public destroy(): void {
    this.stop();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
      window.removeEventListener('offline', this.handleOffline);
      window.removeEventListener('focus', this.handleFocus);
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (this.unsubscribeAuth) {
      this.unsubscribeAuth();
      this.unsubscribeAuth = null;
    }
    this.tasksMap.clear();
    this.activeTaskLocks.clear();
    this.initialized = false;
  }

  /**
   * Registra uma nova tarefa ou atualiza a existente (idempotente)
   */
  public registerTask(task: ScheduledTask): void {
    const existing = this.tasksMap.get(task.id);
    const now = Date.now();

    const normalizedTask: ScheduledTask = {
      priority: 'normal',
      runWhenOffline: false,
      runWhenHidden: false,
      requiresAuth: true,
      timeoutMs: 30000,
      ...task,
      lastRunAt: existing?.lastRunAt ?? null,
      nextRunAt: existing?.nextRunAt ?? (now + (task.intervalMs || 10000)),
      isRunning: false
    };

    this.tasksMap.set(task.id, normalizedTask);
    console.log(`[SCHEDULER] Tarefa registrada/atualizada: "${task.id}" (${normalizedTask.intervalMs}ms, prioridade: ${normalizedTask.priority})`);
  }

  public unregisterTask(taskId: string): void {
    this.tasksMap.delete(taskId);
    this.activeTaskLocks.delete(taskId);
    console.log(`[SCHEDULER] Tarefa removida: "${taskId}"`);
  }

  public enableTask(taskId: string): void {
    const task = this.tasksMap.get(taskId);
    if (task) {
      task.enabled = true;
      task.nextRunAt = Date.now(); // Forçar execução rápida se necessário
    }
  }

  public disableTask(taskId: string): void {
    const task = this.tasksMap.get(taskId);
    if (task) {
      task.enabled = false;
      task.isRunning = false;
      this.activeTaskLocks.delete(taskId);
    }
  }

  /**
   * Força a execução imediata de uma tarefa cadastrada
   */
  public async runTaskNow(taskId: string): Promise<void> {
    const task = this.tasksMap.get(taskId);
    if (!task) {
      console.warn(`[SCHEDULER] Tentativa de executar tarefa não registrada: ${taskId}`);
      return;
    }
    await this.executeTask(task);
  }

  /**
   * Tick Global do Scheduler (a cada 1s)
   */
  private async tick(): Promise<void> {
    if (!this.running) return;

    this.lastTickAt = Date.now();
    const now = this.lastTickAt;

    // Filtrar tarefas prontas para execução
    const eligibleTasks = Array.from(this.tasksMap.values()).filter((task) => {
      if (!task.enabled) return false;
      if (task.isRunning) return false;
      if (this.activeTaskLocks.has(task.id)) return false;
      if (task.nextRunAt && now < task.nextRunAt) return false;

      // Restrições de contexto
      if (task.requiresAuth && !this.isAuthenticated) return false;
      if (!task.runWhenOffline && !this.isOnline) return false;
      if (!task.runWhenHidden && !this.isVisible) return false;

      return true;
    });

    if (eligibleTasks.length === 0) return;

    // Ordenar por prioridade
    const priorityWeight: Record<TaskPriority, number> = {
      critical: 4,
      high: 3,
      normal: 2,
      low: 1
    };

    eligibleTasks.sort((a, b) => {
      const pA = priorityWeight[a.priority || 'normal'];
      const pB = priorityWeight[b.priority || 'normal'];
      return pB - pA;
    });

    // Executar tarefas elegíveis com pequenos espaçamentos (100ms) para evitar picos de CPU
    for (let i = 0; i < eligibleTasks.length; i++) {
      const task = eligibleTasks[i];
      if (i > 0) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      this.executeTask(task).catch((err) => {
        console.error(`[SCHEDULER] Erro não tratado na tarefa ${task.id}:`, err);
      });
    }
  }

  /**
   * Executa individualmente uma tarefa garantindo Lock, Timeout e tratamento de erros
   */
  private async executeTask(task: ScheduledTask): Promise<void> {
    if (this.activeTaskLocks.has(task.id)) return;

    this.activeTaskLocks.add(task.id);
    task.isRunning = true;

    // Timer de estouro de tempo limite (safety timeout)
    let timeoutTimer: any = null;
    const timeoutPromise = new Promise((_, reject) => {
      timeoutTimer = setTimeout(() => {
        reject(new Error(`Timeout de execução (${task.timeoutMs || 30000}ms) estourado para a tarefa ${task.id}`));
      }, task.timeoutMs || 30000);
    });

    try {
      await Promise.race([
        Promise.resolve(task.execute()),
        timeoutPromise
      ]);

      task.lastRunAt = Date.now();
      task.nextRunAt = task.lastRunAt + task.intervalMs;
      this.totalExecutions++;
    } catch (err: any) {
      this.totalErrors++;
      console.warn(`[SCHEDULER] Erro/Timeout na execução da tarefa "${task.id}":`, err?.message || err);
      if (task.onError) {
        try {
          task.onError(err);
        } catch (e) {
          console.error(`[SCHEDULER] Erro no handler onError da tarefa ${task.id}:`, e);
        }
      }
      // Reagendar para a próxima janela padrão sem penalidade destructiva
      task.nextRunAt = Date.now() + task.intervalMs;
    } finally {
      if (timeoutTimer) clearTimeout(timeoutTimer);
      task.isRunning = false;
      this.activeTaskLocks.delete(task.id);
    }
  }

  /**
   * Dispara tarefas críticas ao reconectar ou autenticar
   */
  private triggerPriorityTasks(): void {
    const priorityTasks = ['document-sync-engine', 'document-sync-recovery', 'global-library-refresh'];
    for (const taskId of priorityTasks) {
      const task = this.tasksMap.get(taskId);
      if (task && task.enabled) {
        task.nextRunAt = Date.now();
      }
    }
  }

  // Handlers de Eventos de Janela
  private handleOnline = () => {
    console.log('[SCHEDULER] Conexão reestabelecida (Online). Disparando rotinas críticas.');
    this.isOnline = true;
    this.triggerPriorityTasks();
  };

  private handleOffline = () => {
    console.warn('[SCHEDULER] Conexão perdida (Offline). Pausando tarefas dependentes de rede.');
    this.isOnline = false;
  };

  private handleFocus = () => {
    const lastRefresh = this.tasksMap.get('global-library-refresh')?.lastRunAt;
    if (lastRefresh && Date.now() - lastRefresh > 30000) {
      this.runTaskNow('global-library-refresh').catch(console.warn);
    }
  };

  private handleVisibilityChange = () => {
    this.isVisible = typeof document !== 'undefined' ? document.visibilityState === 'visible' : true;
    if (this.isVisible) {
      console.log('[SCHEDULER] Aba tornou-se visível. Retomando ciclo normal.');
      this.handleFocus();
    } else {
      console.log('[SCHEDULER] Aba oculta. Pausando atualizações visuais de interface.');
    }
  };

  // Métodos de Inspeção / Estatísticas
  public getTaskStatus(taskId: string): ScheduledTask | undefined {
    return this.tasksMap.get(taskId);
  }

  public getSchedulerStats(): SchedulerStats {
    const tasksArray = Array.from(this.tasksMap.values());
    return {
      running: this.running,
      timerCount: this.globalTimer ? 1 : 0,
      registeredTasks: tasksArray.length,
      enabledTasks: tasksArray.filter((t) => t.enabled).length,
      runningTasks: Array.from(this.activeTaskLocks).length,
      isOnline: this.isOnline,
      isVisible: this.isVisible,
      isAuthenticated: this.isAuthenticated,
      lastTickAt: this.lastTickAt,
      totalExecutions: this.totalExecutions,
      totalErrors: this.totalErrors,
      tasks: tasksArray.map((t) => ({
        id: t.id,
        name: t.name,
        enabled: t.enabled,
        priority: t.priority || 'normal',
        intervalMs: t.intervalMs,
        lastRunAt: t.lastRunAt || null,
        nextRunAt: t.nextRunAt || null,
        isRunning: t.isRunning || false
      }))
    };
  }
}

export const appScheduler = AppScheduler.getInstance();
