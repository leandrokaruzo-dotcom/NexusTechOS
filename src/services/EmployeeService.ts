import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { onSnapshot, setDoc, deleteDoc } from '../firebase';
import { Employee } from '../types';

export class EmployeeService {
  /**
   * Unifies and deduplicates raw employee/user documents from all tenant sources:
   * 1. companies/{tid}/users
   * 2. companies/{tid}/employees
   * 3. tenants/{tid}/employees
   */
  static mergeAndDeduplicate(rawItems: any[], tenantId: string): Employee[] {
    const tid = tenantId || 'comp-1';

    const candidates = rawItems.map(d => {
      const docId = String(d.docId || d.id || '');
      const rawEmail = d.email || '';
      const email = String(rawEmail).trim().toLowerCase();

      // Determine if docId is a domain operational ID (e.g. emp-jesus-leandro) vs Firebase UID (hash string >= 20 chars without emp-)
      const isDomainId = docId.startsWith('emp-') || (docId && !docId.startsWith('uid-') && docId.length <= 20);
      const isFirebaseUid = Boolean(docId && docId.length >= 20 && !docId.startsWith('emp-') && !docId.startsWith('usr-'));

      const authUid = d.authUid || d.uid || (isFirebaseUid ? docId : undefined);

      const accessRole = d.accessRole || (d.perfil === 'Administrador' || d.cargo === 'Administrador' || d.role === 'admin' ? 'admin' : 'employee');
      const role = d.role || d.cargo || d.perfil || 'Funcionário';
      const cargo = d.cargo || d.perfil || (accessRole === 'admin' ? 'Administrador' : 'Colaborador');

      return {
        docId,
        isDomainId,
        isFirebaseUid,
        authUid,
        name: d.name || d.nome || '',
        email,
        phone: d.phone || d.telefone || '',
        role,
        accessRole,
        cargo,
        status: d.status || 'Ativo',
        lastAccess: d.lastAccess || d.lastLogin || '',
        createdAt: d.createdAt || new Date().toISOString(),
        raw: d
      };
    }).filter(c => {
      // Exclude demo/ghost candidates
      if (c.docId === 'usr-comp-1-admin' || c.docId === 'usr-comp-1-1' || c.docId === 'usr-comp-1-2' || c.docId === 'usr-comp-1-3' || c.docId === 'emp-auxiliar-tecnico' || c.docId === 'emp-atendente-recepcao') {
        return false;
      }
      if (c.email === 'admin@mmeletro.com.br' || c.email === 'leandro.karuzo@gmail.com' || c.email === 'superadmin@nexustech.app' || c.email === 'auxiliar.tecnico@mmeletro.com.br' || c.email === 'atendente@mmeletro.com.br') {
        return false;
      }
      return true;
    });

    const groups: (typeof candidates)[] = [];

    for (const item of candidates) {
      const matchedGroup = groups.find(group => {
        return group.some(g => {
          // 1. authUid / uid match
          if (item.authUid && g.authUid && item.authUid === g.authUid) return true;
          if (item.authUid && g.docId === item.authUid) return true;
          if (g.authUid && item.docId === g.authUid) return true;

          // 2. email match (if present)
          if (item.email && g.email && item.email === g.email) return true;

          // 3. docId match
          if (item.docId && g.docId && item.docId === g.docId) return true;

          return false;
        });
      });

      if (matchedGroup) {
        matchedGroup.push(item);
      } else {
        groups.push([item]);
      }
    }

    return groups.map(group => {
      // 1. Best operational ID: prefer domain ID starting with 'emp-' (e.g. emp-jesus-leandro)
      const domainItem = group.find(g => g.isDomainId || g.docId.startsWith('emp-'));
      const fallbackItem = group.find(g => g.docId && !g.isFirebaseUid) || group[0];
      const finalId = domainItem ? domainItem.docId : (fallbackItem.docId || fallbackItem.authUid || `emp-${Date.now()}`);

      // 2. Best authUid (Firebase UID e.g. yXgRRB2uzKbb8w2yFVAgLbkCI5P2)
      const authUidItem = group.find(g => g.authUid);
      const finalAuthUid = authUidItem ? authUidItem.authUid : (group.find(g => g.isFirebaseUid)?.docId);

      // 3. Best name
      const nameItem = group.find(g => g.name && g.name.length > 0 && !g.name.includes('@'));
      const finalName = nameItem ? nameItem.name : (group.find(g => g.name)?.name || (group.find(g => g.email)?.email ? group.find(g => g.email)!.email.split('@')[0] : 'Colaborador'));

      // 4. Best email
      const emailItem = group.find(g => g.email && g.email.length > 0);
      const finalEmail = emailItem ? emailItem.email : '';

      // 5. Best phone
      const phoneItem = group.find(g => g.phone && g.phone.length > 0);
      const finalPhone = phoneItem ? phoneItem.phone : '';

      // 6. Access role priority: 'admin' > 'employee'
      const hasAdminAccess = group.some(g =>
        g.accessRole === 'admin' ||
        g.accessRole === 'tenant_admin' ||
        g.role === 'admin' ||
        g.role === 'Administrador' ||
        g.cargo === 'Administrador'
      );

      const finalAccessRole = hasAdminAccess ? 'admin' : 'employee';
      const finalRole = hasAdminAccess ? 'admin' : (group.find(g => g.role && g.role !== 'Funcionário')?.role || 'employee');
      const finalCargo = hasAdminAccess ? 'Administrador' : (group.find(g => g.cargo && g.cargo !== 'Colaborador')?.cargo || 'Colaborador');

      // 7. Combine permissions
      const permissionsSet = new Set<string>();
      group.forEach(g => {
        if (g.raw?.permissions && Array.isArray(g.raw.permissions)) {
          g.raw.permissions.forEach((p: string) => permissionsSet.add(p));
        }
      });

      const mergedObj: Employee = {
        ...group[0].raw,
        id: finalId,
        authUid: finalAuthUid,
        name: finalName,
        email: finalEmail,
        phone: finalPhone,
        role: finalRole,
        accessRole: finalAccessRole as any,
        cargo: finalCargo,
        companyId: tid,
        status: group.find(g => g.status)?.status || 'Ativo',
        lastAccess: group.find(g => g.lastAccess)?.lastAccess || '',
        createdAt: group.find(g => g.createdAt)?.createdAt || new Date().toISOString()
      };

      if (permissionsSet.size > 0) {
        mergedObj.permissions = Array.from(permissionsSet);
      }

      return mergedObj;
    });
  }

  static subscribe(db: any, tenantId: string, onNext: (employees: Employee[]) => void, onError: (err: any) => void) {
    const tid = tenantId || 'comp-1';

    let usersList: any[] = [];
    let compEmpList: any[] = [];
    let tenantEmpList: any[] = [];

    const emitMerged = () => {
      const allRaw = [...usersList, ...compEmpList, ...tenantEmpList];
      const merged = EmployeeService.mergeAndDeduplicate(allRaw, tid);
      onNext(merged);
    };

    const unsubUsers = onSnapshot(collection(db, "companies", tid, "users"), (snap) => {
      usersList = snap.docs.map(docSnap => ({ docId: docSnap.id, sourcePath: `companies/${tid}/users`, ...docSnap.data() }));
      emitMerged();
    }, onError);

    const unsubCompEmp = onSnapshot(collection(db, "companies", tid, "employees"), (snap) => {
      compEmpList = snap.docs.map(docSnap => ({ docId: docSnap.id, sourcePath: `companies/${tid}/employees`, ...docSnap.data() }));
      emitMerged();
    }, () => {
      emitMerged();
    });

    const unsubTenantEmp = onSnapshot(collection(db, "tenants", tid, "employees"), (snap) => {
      tenantEmpList = snap.docs.map(docSnap => ({ docId: docSnap.id, sourcePath: `tenants/${tid}/employees`, ...docSnap.data() }));
      emitMerged();
    }, () => {
      emitMerged();
    });

    return () => {
      unsubUsers();
      unsubCompEmp();
      unsubTenantEmp();
    };
  }

  static async getEmployee(db: any, tenantId: string, id: string) {
    const tid = tenantId || 'comp-1';
    const tenantEmpDoc = await getDoc(doc(db, "tenants", tid, "employees", id));
    if (tenantEmpDoc.exists()) return tenantEmpDoc;

    const userDoc = await getDoc(doc(db, "companies", tid, "users", id));
    if (userDoc.exists()) return userDoc;

    return await getDoc(doc(db, "companies", tid, "employees", id));
  }

  static async getEmployees(db: any, tenantId: string): Promise<Employee[]> {
    const tid = tenantId || 'comp-1';
    const rawItems: any[] = [];

    try {
      const userSnap = await getDocs(collection(db, "companies", tid, "users"));
      userSnap.forEach((docSnap) => {
        rawItems.push({ docId: docSnap.id, sourcePath: `companies/${tid}/users`, ...docSnap.data() });
      });
    } catch(e) {}

    try {
      const empSnap = await getDocs(collection(db, "companies", tid, "employees"));
      empSnap.forEach((docSnap) => {
        rawItems.push({ docId: docSnap.id, sourcePath: `companies/${tid}/employees`, ...docSnap.data() });
      });
    } catch(e) {}

    try {
      const tenantEmpSnap = await getDocs(collection(db, "tenants", tid, "employees"));
      tenantEmpSnap.forEach((docSnap) => {
        rawItems.push({ docId: docSnap.id, sourcePath: `tenants/${tid}/employees`, ...docSnap.data() });
      });
    } catch(e) {}

    return EmployeeService.mergeAndDeduplicate(rawItems, tid);
  }

  static async add(db: any, tenantId: string, employee: Employee): Promise<void> {
    const tid = tenantId || employee.companyId || 'comp-1';
    const payload = {
      ...employee,
      companyId: tid,
      tenantId: tid,
      updatedAt: new Date().toISOString()
    };
    await setDoc(doc(db, "tenants", tid, "employees", employee.id), payload, { merge: true });
    await setDoc(doc(db, "companies", tid, "employees", employee.id), payload, { merge: true });

    // Only update users collection if employee explicitly has a valid Firebase authUid linked
    if (employee.authUid && employee.authUid.length >= 20 && !employee.authUid.startsWith('emp-') && !employee.authUid.startsWith('usr-')) {
      await setDoc(doc(db, "companies", tid, "users", employee.authUid), {
        ...payload,
        id: employee.authUid,
        employeeId: employee.id,
        authUid: employee.authUid,
        hasLogin: true
      }, { merge: true });
    }
  }

  static async update(db: any, tenantId: string, updated: Employee): Promise<void> {
    const tid = tenantId || updated.companyId || 'comp-1';
    const payload = {
      ...updated,
      companyId: tid,
      tenantId: tid,
      updatedAt: new Date().toISOString()
    };
    await setDoc(doc(db, "tenants", tid, "employees", updated.id), payload, { merge: true });
    await setDoc(doc(db, "companies", tid, "employees", updated.id), payload, { merge: true });

    // Only update users collection if employee explicitly has a valid Firebase authUid linked
    if (updated.authUid && updated.authUid.length >= 20 && !updated.authUid.startsWith('emp-') && !updated.authUid.startsWith('usr-')) {
      await setDoc(doc(db, "companies", tid, "users", updated.authUid), {
        ...payload,
        id: updated.authUid,
        employeeId: updated.id,
        authUid: updated.authUid,
        hasLogin: true
      }, { merge: true });
    }
  }

  static async delete(db: any, tenantId: string, id: string): Promise<void> {
    const tid = tenantId || 'comp-1';
    try { await deleteDoc(doc(db, "tenants", tid, "employees", id)); } catch(e) {}
    try { await deleteDoc(doc(db, "companies", tid, "users", id)); } catch(e) {}
    try { await deleteDoc(doc(db, "companies", tid, "employees", id)); } catch(e) {}
  }
}
