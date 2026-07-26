import { db } from '../../firebase';
import { Employee } from '../../types';
import { EmployeeService as TenantEmployeeService } from '../../services/EmployeeService';

export class EmployeeService {
  static async getAll(tenantId: string = 'comp-1'): Promise<Employee[]> {
    return TenantEmployeeService.getEmployees(db, tenantId);
  }

  static async save(employee: Employee, tenantId?: string): Promise<void> {
    const tid = tenantId || employee.companyId || 'comp-1';
    await TenantEmployeeService.update(db, tid, employee);
  }

  static async delete(employeeId: string, tenantId: string = 'comp-1'): Promise<void> {
    await TenantEmployeeService.delete(db, tenantId, employeeId);
  }

  static subscribe(onUpdate: (employees: Employee[]) => void, onError?: (error: any) => void, tenantId: string = 'comp-1') {
    return TenantEmployeeService.subscribe(db, tenantId, onUpdate, onError || (() => {}));
  }
}
