export class AuthService {
  public static getUserRole(): 'admin' | 'employee' | 'platform_admin' {
    return (localStorage.getItem('multirecibo_user_role') as any) || 'admin';
  }

  public static setUserRole(role: string): void {
    localStorage.setItem('multirecibo_user_role', role);
  }

  public static getLoggedEmployeeId(): string {
    return localStorage.getItem('multirecibo_logged_employee_id') || '';
  }

  public static setLoggedEmployeeId(id: string): void {
    localStorage.setItem('multirecibo_logged_employee_id', id);
  }
}
