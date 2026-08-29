export interface WriteRecord {
  id: number;
  timestamp: string;
  type: 'ROLE' | 'EMPLOYEE_ID' | 'RESOLVER_OUTPUT' | 'LOCALSTORAGE';
  file: string;
  func: string;
  line: string;
  prevValue: string;
  newValue: string;
  stack?: string;
}

export interface ResolverOutputRecord {
  timestamp: string;
  role: string;
  accessRole?: string;
  loggedEmployeeId: string | null;
  adminId?: string | null;
  uid: string;
  email: string;
}

class AuthTraceTracker {
  private roleHistory: WriteRecord[] = [];
  private employeeHistory: WriteRecord[] = [];
  private resolverOutput: ResolverOutputRecord | null = null;
  private listeners: (() => void)[] = [];
  private counter = 0;

  public logRoleWrite(file: string, func: string, line: string, prevValue: string, newValue: string) {
    const stack = new Error().stack;
    const record: WriteRecord = {
      id: ++this.counter,
      timestamp: new Date().toLocaleTimeString() + '.' + String(Date.now() % 1000).padStart(3, '0'),
      type: 'ROLE',
      file,
      func,
      line,
      prevValue: String(prevValue),
      newValue: String(newValue),
      stack
    };
    this.roleHistory.unshift(record);
    console.warn(`[AUTH TRACE - ROLE WRITE #${record.id}] ${file}:${func}:${line} | "${prevValue}" -> "${newValue}"`, stack);
    this.notify();
  }

  public logEmployeeWrite(file: string, func: string, line: string, prevValue: string, newValue: string) {
    const stack = new Error().stack;
    const record: WriteRecord = {
      id: ++this.counter,
      timestamp: new Date().toLocaleTimeString() + '.' + String(Date.now() % 1000).padStart(3, '0'),
      type: 'EMPLOYEE_ID',
      file,
      func,
      line,
      prevValue: String(prevValue),
      newValue: String(newValue),
      stack
    };
    this.employeeHistory.unshift(record);
    console.warn(`[AUTH TRACE - EMPLOYEE WRITE #${record.id}] ${file}:${func}:${line} | "${prevValue}" -> "${newValue}"`, stack);
    this.notify();
  }

  public logResolverOutput(data: ResolverOutputRecord) {
    this.resolverOutput = data;
    console.warn(`[AUTH TRACE - RESOLVER OUTPUT]`, data);
    this.notify();
  }

  public getRoleHistory() {
    return this.roleHistory;
  }

  public getEmployeeHistory() {
    return this.employeeHistory;
  }

  public getResolverOutput() {
    return this.resolverOutput;
  }

  public subscribe(cb: () => void) {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter(l => l !== cb);
    };
  }

  private notify() {
    setTimeout(() => {
      this.listeners.forEach(cb => cb());
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('auth_trace_updated'));
      }
    }, 0);
  }
}

export const authTrace = new AuthTraceTracker();
if (typeof window !== 'undefined') {
  (window as any).__authTrace = authTrace;
}
