import { useState, useEffect } from 'react';
import { Employee, UserRole } from '../types';
import { getStoredEmployees, saveEmployees } from '../utils';
import { EmployeeService } from '../services/EmployeeService';
import { detectDeviceInfo } from '../helpers/appHelpers';

interface UseEmployeesProps {
  db: any;
  activeCompanyId: string;
  showNotification: (message: string, type: 'success' | 'error') => void;
  setCurrentView: React.Dispatch<React.SetStateAction<string>>;
}

export function useEmployees({ db, activeCompanyId, showNotification, setCurrentView }: UseEmployeesProps) {
  const [employees, setEmployees] = useState<Employee[]>(() => getStoredEmployees(activeCompanyId));

  useEffect(() => {
    setEmployees(getStoredEmployees(activeCompanyId));
  }, [activeCompanyId]);

  const [userRole, setUserRole] = useState<UserRole>(() => {
    return (localStorage.getItem('multirecibo_user_role') as UserRole) || 'super_admin';
  });
  const [loggedEmployeeId, setLoggedEmployeeId] = useState<string>(() => {
    return localStorage.getItem('multirecibo_logged_employee_id') || '';
  });

  const handleUserRoleChange = (role: UserRole) => {
    setUserRole(role);
    localStorage.setItem('multirecibo_user_role', role);
    if (role === 'super_admin') {
      showNotification('Perfil de Super Administrador (Platform Core) ativado!', 'success');
    } else if (role === 'tenant_admin' || role === 'admin') {
      showNotification('Perfil de Administrador do Tenant ativado!', 'success');
    } else if (role === 'manager') {
      showNotification('Perfil de Gerente ativado!', 'success');
    } else if (role === 'technician' || role === 'employee') {
      setCurrentView('clients');
      showNotification('Perfil de Técnico ativado!', 'success');
    } else if (role === 'attendant') {
      setCurrentView('clients');
      showNotification('Perfil de Atendente ativado!', 'success');
    } else if (role === 'client') {
      setCurrentView('clients');
      showNotification('Acesso ao Portal do Cliente ativado!', 'success');
    }
  };

  const handleLoggedEmployeeIdChange = (id: string) => {
    setLoggedEmployeeId(id);
    localStorage.setItem('multirecibo_logged_employee_id', id);
    if (id) {
      const selectedEmp = employees.find(e => e.id === id);
      if (selectedEmp) {
        if (selectedEmp.accessRole === 'employee') {
          handleUserRoleChange('employee');
        } else if (selectedEmp.accessRole === 'admin') {
          handleUserRoleChange('admin');
        }
      }
    } else {
      handleUserRoleChange('admin');
    }
  };

  const handleAddEmployee = async (newEmp: Omit<Employee, 'id' | 'createdAt'>) => {
    const fresh: Employee = {
      ...newEmp,
      companyId: activeCompanyId,
      id: 'emp-' + Date.now(),
      createdAt: new Date().toISOString()
    };
    try {
      await EmployeeService.add(db, activeCompanyId, fresh);
    } catch (e: any) {
      console.error("Erro offline, salvando localmente:", e);
      const list = [...employees, fresh];
      setEmployees(list);
      saveEmployees(list, activeCompanyId);
    }
  };

  const handleUpdateEmployee = async (updatedEmp: Employee) => {
    try {
      await EmployeeService.update(db, activeCompanyId, updatedEmp);
    } catch (e: any) {
      console.error("Erro offline, salvando localmente:", e);
      const list = employees.map(emp => emp.id === updatedEmp.id ? updatedEmp : emp);
      setEmployees(list);
      saveEmployees(list, activeCompanyId);
    }
  };

  const handleDeleteEmployee = async (id: string) => {
    const list = employees.filter(emp => emp.id !== id);
    setEmployees(list);
    saveEmployees(list, activeCompanyId);

    try {
      await EmployeeService.delete(db, activeCompanyId, id);
    } catch (e: any) {
      console.error("Erro ao deletar da nuvem, revertendo localmente:", e);
      const currentList = await EmployeeService.getEmployees(db, activeCompanyId);
      if (currentList.length > 0) {
        setEmployees(currentList);
        saveEmployees(currentList, activeCompanyId);
      }
    }
  };

  const handleLinkDeviceToEmployee = async (employeeId: string) => {
    const info = detectDeviceInfo();
    const token = 'dev-' + Date.now() + '-' + Math.random().toString(36).substring(2, 9);

    const emp = employees.find(e => e.id === employeeId);
    if (!emp) return;

    const updatedEmp: Employee = {
      ...emp,
      deviceIdToken: token,
      deviceInfo: info,
      deviceLinkedAt: new Date().toISOString()
    };

    localStorage.setItem('multirecibo_device_id_token', token);

    await handleUpdateEmployee(updatedEmp);
    handleLoggedEmployeeIdChange(employeeId);
    showNotification(`Aparelho vinculado com sucesso a ${emp.name}!`, 'success');
  };

  const handleUnlinkDeviceForEmployee = async (employeeId: string) => {
    const emp = employees.find(e => e.id === employeeId);
    if (!emp) return;

    const updatedEmp: Employee = {
      ...emp,
      deviceIdToken: undefined,
      deviceInfo: undefined,
      deviceLinkedAt: undefined
    };

    const currentDeviceToken = localStorage.getItem('multirecibo_device_id_token');
    if (currentDeviceToken && emp.deviceIdToken === currentDeviceToken) {
      localStorage.removeItem('multirecibo_device_id_token');
      localStorage.removeItem('multirecibo_logged_employee_id');
      setLoggedEmployeeId('');
      handleUserRoleChange('admin');
    }

    await handleUpdateEmployee(updatedEmp);
    showNotification(`Aparelho desvinculado com sucesso de ${emp.name}.`, 'success');
  };

  return {
    employees,
    setEmployees,
    userRole,
    setUserRole,
    handleUserRoleChange,
    loggedEmployeeId,
    setLoggedEmployeeId,
    handleLoggedEmployeeIdChange,
    handleAddEmployee,
    handleUpdateEmployee,
    handleDeleteEmployee,
    handleLinkDeviceToEmployee,
    handleUnlinkDeviceForEmployee,
  };
}
