import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { onSnapshot, setDoc, deleteDoc } from '../firebase';
import { Employee } from '../types';

export class EmployeeService {
  static subscribe(db: any, tenantId: string, onNext: (employees: Employee[]) => void, onError: (err: any) => void) {
    const tid = tenantId || 'comp-1';
    return onSnapshot(collection(db, "tenants", tid, "employees"), (snapshot) => {
      const list: Employee[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as Employee);
      });
      onNext(list);
    }, onError);
  }

  static async getEmployee(db: any, tenantId: string, id: string) {
    const tid = tenantId || 'comp-1';
    return await getDoc(doc(db, "tenants", tid, "employees", id));
  }

  static async getEmployees(db: any, tenantId: string): Promise<Employee[]> {
    const tid = tenantId || 'comp-1';
    const querySnap = await getDocs(collection(db, "tenants", tid, "employees"));
    const list: Employee[] = [];
    querySnap.forEach((docSnap) => {
      list.push(docSnap.data() as Employee);
    });
    return list;
  }

  static async add(db: any, tenantId: string, employee: Employee): Promise<void> {
    const tid = tenantId || employee.companyId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "employees", employee.id), employee);
  }

  static async update(db: any, tenantId: string, updated: Employee): Promise<void> {
    const tid = tenantId || updated.companyId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "employees", updated.id), updated);
  }

  static async delete(db: any, tenantId: string, id: string): Promise<void> {
    const tid = tenantId || 'comp-1';
    await deleteDoc(doc(db, "tenants", tid, "employees", id));
  }
}
