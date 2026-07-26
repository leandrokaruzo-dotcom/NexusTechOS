import React, { useState, useRef, useEffect } from 'react';
import { Employee, UserRole, Company } from '../types';
import { Briefcase, Plus, Trash2, Edit2, AlertCircle, Check, FileText, Sparkles, RefreshCw, Building2 } from 'lucide-react';
import { formatCPFCNPJ, formatBRPhone } from '../utils';

interface EmployeesProps {
  employees: Employee[];
  activeCompanyId: string;
  onAddEmployee: (employee: Omit<Employee, 'id' | 'createdAt'>) => void;
  onUpdateEmployee: (employee: Employee) => void;
  onDeleteEmployee: (id: string) => void;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  userRole: UserRole | string;
  onUnlinkDeviceForEmployee?: (id: string) => void;
  isPlatformCore?: boolean;
  companies?: Company[];
}

export default function Employees({
  employees,
  activeCompanyId,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onShowNotification,
  userRole,
  onUnlinkDeviceForEmployee,
  isPlatformCore,
  companies,
}: EmployeesProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [employeeToDelete, setEmployeeToDelete] = useState<string | null>(null);

  // Allow super_admin, tenant_admin, admin, and manager to manage users/employees
  const canManageEmployees = userRole === 'admin' || userRole === 'super_admin' || userRole === 'tenant_admin' || userRole === 'manager';

  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(activeCompanyId);

  const handleLocalUnlinkDevice = (id: string) => {
    if (onUnlinkDeviceForEmployee) {
      onUnlinkDeviceForEmployee(id);
    } else {
      const emp = employees.find(e => e.id === id);
      if (emp) {
        onUpdateEmployee({
          ...emp,
          deviceIdToken: undefined,
          deviceInfo: undefined,
          deviceLinkedAt: undefined
        });
        onShowNotification(`Aparelho desvinculado com sucesso de ${emp.name}`, 'success');
      }
    }
  };

  // Form States
  const [name, setName] = useState('');
  const [document, setDocument] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [signatureUrl, setSignatureUrl] = useState<string>('');
  const [accessRole, setAccessRole] = useState<'tenant_admin' | 'manager' | 'technician' | 'attendant' | 'admin' | 'employee'>('employee');

  // Signature Pad Canvas States
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSigned, setHasSigned] = useState(false);

  // Filter employees: show all across platform if isPlatformCore, else filter by activeCompanyId
  const filteredEmployees = isPlatformCore
    ? employees
    : employees.filter(emp => emp.companyId === activeCompanyId);

  // Load signature if editing
  useEffect(() => {
    if (isFormOpen && editingEmployee) {
      setName(editingEmployee.name);
      setDocument(editingEmployee.document);
      setPhone(editingEmployee.phone);
      setEmail(editingEmployee.email);
      setRole(editingEmployee.role);
      setSignatureUrl(editingEmployee.signatureUrl || '');
      setHasSigned(!!editingEmployee.signatureUrl);
      setAccessRole(editingEmployee.accessRole || 'employee');
      setSelectedCompanyId(editingEmployee.companyId || activeCompanyId);
    } else if (isFormOpen) {
      setName('');
      setDocument('');
      setPhone('');
      setEmail('');
      setRole('Técnico');
      setSignatureUrl('');
      setHasSigned(false);
      setAccessRole('employee');
      setSelectedCompanyId(activeCompanyId || (companies && companies[0]?.id) || '');
    }
  }, [isFormOpen, editingEmployee, activeCompanyId, companies]);

  // Handle signature canvas drawing
  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    
    // Support high DPI screens
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    if ('touches' in e) {
      if (e.touches.length === 0) return { x: 0, y: 0 };
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY
      };
    } else {
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1e293b'; // Slate 800

    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSigned(true);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    saveCanvasToState();
  };

  const saveCanvasToState = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasSigned) return;
    // Compress and get Data URL
    const dataUrl = canvas.toDataURL('image/png');
    setSignatureUrl(dataUrl);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureUrl('');
    setHasSigned(false);
  };

  // Render initial signature on canvas when editing
  useEffect(() => {
    if (isFormOpen && signatureUrl && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = signatureUrl;
    }
  }, [isFormOpen, signatureUrl]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageEmployees) {
      onShowNotification('Apenas administradores podem cadastrar ou alterar usuários/funcionários.', 'error');
      return;
    }

    if (!name || !role) {
      onShowNotification('Por favor, preencha o nome e cargo do funcionário.', 'error');
      return;
    }

    if (!hasSigned) {
      onShowNotification('Por favor, colete a assinatura eletrônica do funcionário.', 'error');
      return;
    }

    // Force 'admin' role for specified names
    const normalizedName = name.toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const isEnforcedAdmin = normalizedName.includes('jesus leandro') || 
                            normalizedName.includes('max aurelio') || 
                            normalizedName.includes('magno junio');
    const finalAccessRole = isEnforcedAdmin ? 'admin' : accessRole;

    const targetCompanyId = isPlatformCore ? (selectedCompanyId || activeCompanyId) : activeCompanyId;

    const employeeData = {
      name,
      document,
      phone,
      email,
      role: isEnforcedAdmin ? 'Administrador de Refrigeração' : role,
      signatureUrl,
      companyId: targetCompanyId,
      accessRole: finalAccessRole,
    };

    if (editingEmployee) {
      onUpdateEmployee({
        ...editingEmployee,
        ...employeeData,
      });
      onShowNotification('Usuário/Funcionário atualizado com sucesso!', 'success');
    } else {
      onAddEmployee(employeeData);
      onShowNotification('Usuário/Funcionário cadastrado com sucesso!', 'success');
    }

    setIsFormOpen(false);
  };

  const confirmDelete = () => {
    if (!canManageEmployees) {
      onShowNotification('Apenas administradores podem excluir usuários/funcionários.', 'error');
      setEmployeeToDelete(null);
      return;
    }
    if (employeeToDelete) {
      onDeleteEmployee(employeeToDelete);
      onShowNotification('Usuário/Funcionário excluído com sucesso.', 'success');
      setEmployeeToDelete(null);
    }
  };

  return (
    <div className="space-y-6" id="employees-container">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Briefcase className="h-6 w-6 text-emerald-600" />
            {isPlatformCore ? 'Gestão de Usuários Globais (SaaS)' : 'Cadastro de Funcionários'}
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            {isPlatformCore 
              ? 'Gerencie os usuários e colaboradores vinculados às empresas da plataforma SaaS.' 
              : 'Cadastre sua equipe e configure suas assinaturas eletrônicas para emissão de ordens de serviço (OS) e recibos identificados.'
            }
          </p>
        </div>
        {canManageEmployees && (
          <button
            onClick={() => {
              setEditingEmployee(null);
              setIsFormOpen(true);
            }}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl font-medium transition-colors duration-200 flex items-center gap-2 shadow-sm text-sm"
            id="btn-add-employee"
          >
            <Plus className="h-4 w-4" />
            {isPlatformCore ? 'Cadastrar Usuário Global' : 'Cadastrar Funcionário'}
          </button>
        )}
      </div>

      {/* Access Restriction Warning for Non-Admins */}
      {!canManageEmployees && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3 shadow-sm animate-fade-in">
          <AlertCircle className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-red-900">Acesso Restrito</h3>
            <p className="text-xs text-red-800 mt-1 leading-relaxed">
              Você está visualizando a equipe como <strong>Funcionário (Restrito)</strong>. Apenas administradores do sistema possuem permissão para cadastrar, editar ou remover colaboradores e configurar assinaturas eletrônicas.
            </p>
          </div>
        </div>
      )}

      {/* Informative Security and Access Controls Explanation Box */}
      <div className="bg-amber-50/70 border border-amber-200/60 rounded-2xl p-5 space-y-2.5 shadow-sm animate-fade-in">
        <h3 className="text-sm font-bold text-amber-900 flex items-center gap-2">
          <span>ℹ️ Como funcionam as Restrições de Acesso dos Funcionários?</span>
        </h3>
        <div className="text-xs text-amber-800 space-y-2 leading-relaxed font-sans">
          <p>
            O sistema utiliza um controle de acesso por <strong>Perfil Global</strong> ativado no menu lateral (na seção <strong>"Perfil de Acesso"</strong>).
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>Perfil Administrador (Acesso Total):</strong> Libera todas as funcionalidades do sistema, incluindo painel financeiro, relatórios, fluxo de caixa, gerenciamento de funcionários, configurações e empresas.
            </li>
            <li>
              <strong>Perfil Funcionário (Restrito):</strong> Projetado para o uso dos colaboradores no dia a dia. Permite <strong>cadastrar novos clientes</strong> e <strong>emitir ordens de serviço (OS)</strong>, porém <strong>bloqueia por completo</strong> a visualização e edição de dados de ordens de serviço e recibos emitidos anteriormente para garantir a segurança financeira do seu negócio.
            </li>
          </ul>
          <p className="text-[11px] font-semibold text-amber-700 pt-1">
            💡 Dica de Segurança: Defina uma senha de segurança na tela de <strong>"Integrações"</strong> para que apenas você possa liberar o acesso de Administrador de volta.
          </p>
        </div>
      </div>

      {/* Employees Grid */}
      {filteredEmployees.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-dashed border-slate-200 shadow-sm flex flex-col items-center justify-center">
          <div className="bg-slate-50 p-4 rounded-full mb-4">
            <Briefcase className="h-8 w-8 text-slate-400" />
          </div>
          <h3 className="text-lg font-semibold text-slate-800">
            {isPlatformCore ? 'Nenhum usuário cadastrado na plataforma' : 'Nenhum funcionário cadastrado'}
          </h3>
          <p className="text-slate-500 text-sm max-w-sm mt-1">
            Adicione técnicos, gerentes ou administradores para gerenciar acessos e assinaturas.
          </p>
          {canManageEmployees && (
            <button
              onClick={() => {
                setEditingEmployee(null);
                setIsFormOpen(true);
              }}
              className="mt-5 text-emerald-600 hover:text-emerald-700 font-medium text-sm flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" /> Cadastrar agora
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEmployees.map((emp) => (
            <div
              key={emp.id}
              className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-200 flex flex-col justify-between"
              id={`employee-card-${emp.id}`}
            >
              <div>
                {/* Header card */}
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 tracking-tight">{emp.name}</h3>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      <span className="inline-block bg-slate-50 text-slate-600 text-[11px] px-2 py-0.5 rounded-md font-medium border border-slate-100">
                        {emp.role}
                      </span>
                      {emp.accessRole === 'admin' || emp.accessRole === 'tenant_admin' ? (
                        <span className="inline-block bg-emerald-50 text-emerald-700 text-[11px] px-2 py-0.5 rounded-md font-bold border border-emerald-100/60">
                          🛡️ Administrador
                        </span>
                      ) : emp.accessRole === 'manager' ? (
                        <span className="inline-block bg-indigo-50 text-indigo-700 text-[11px] px-2 py-0.5 rounded-md font-bold border border-indigo-100/60">
                          💼 Gerente
                        </span>
                      ) : (
                        <span className="inline-block bg-blue-50 text-blue-700 text-[11px] px-2 py-0.5 rounded-md font-bold border border-blue-100/60">
                          👤 Colaborador
                        </span>
                      )}
                    </div>
                    {isPlatformCore && (
                      <div className="mt-2 text-xs text-slate-600 flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                        <Building2 className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                        <span className="truncate font-medium">
                          {companies?.find(c => c.id === emp.companyId)?.name || 'Empresa Padrão'}
                        </span>
                      </div>
                    )}
                  </div>
                  {canManageEmployees && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditingEmployee(emp);
                          setIsFormOpen(true);
                        }}
                        className="p-1.5 hover:bg-slate-50 text-slate-400 hover:text-slate-600 rounded-lg transition-colors cursor-pointer"
                        title="Editar"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setEmployeeToDelete(emp.id)}
                        className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition-colors cursor-pointer"
                        title="Excluir"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="space-y-2 mt-4 text-sm text-slate-600 border-t border-slate-50 pt-4">
                  {emp.document && (
                    <div className="flex justify-between">
                      <span className="text-slate-400 text-xs">CPF:</span>
                      <span className="font-mono">{formatCPFCNPJ(emp.document)}</span>
                    </div>
                  )}
                  {emp.phone && (
                    <div className="flex justify-between">
                      <span className="text-slate-400 text-xs">Telefone:</span>
                      <span>{formatBRPhone(emp.phone)}</span>
                    </div>
                  )}
                  {emp.email && (
                    <div className="flex justify-between overflow-hidden">
                      <span className="text-slate-400 text-xs mr-2">E-mail:</span>
                      <span className="truncate max-w-[180px]" title={emp.email}>{emp.email}</span>
                    </div>
                  )}
                </div>

                {/* Device Linked Details */}
                <div className="mt-4 pt-3 border-t border-slate-50 text-xs">
                  <span className="text-[10px] text-slate-400 block uppercase tracking-wider font-semibold mb-1.5">
                    Aparelho Autorizado
                  </span>
                  {emp.deviceIdToken ? (
                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-1">
                      <div className="flex items-center justify-between text-slate-700">
                        <span className="font-semibold flex items-center gap-1">
                          <span className="text-emerald-500">🟢</span> Vinculado
                        </span>
                        {canManageEmployees && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Tem certeza que deseja desvincular o celular de ${emp.name}?`)) {
                                handleLocalUnlinkDevice(emp.id);
                              }
                            }}
                            className="text-rose-500 hover:text-rose-600 font-bold hover:underline cursor-pointer"
                          >
                            Excluir Vínculo
                          </button>
                        )}
                      </div>
                      <p className="text-slate-500 text-[11px] truncate" title={emp.deviceInfo}>
                        {emp.deviceInfo || 'Aparelho Registrado'}
                      </p>
                      {emp.deviceLinkedAt && (
                        <p className="text-slate-400 text-[9px] font-mono">
                          Vinculado em: {new Date(emp.deviceLinkedAt).toLocaleString('pt-BR')}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-3 flex flex-col items-center justify-center text-center py-2 text-slate-400">
                      <span className="text-[11px] font-semibold text-slate-500">Nenhum celular vinculado</span>
                      <p className="text-[9px] text-slate-400 mt-0.5 leading-relaxed">
                        Será vinculado quando o funcionário selecionar seu nome e clicar em "Vincular este Celular".
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Signature Display */}
              <div className="mt-5 border-t border-slate-100 pt-4">
                <span className="text-[10px] text-slate-400 block uppercase tracking-wider font-semibold mb-2">
                  Assinatura Eletrônica Cadastrada
                </span>
                {emp.signatureUrl ? (
                  <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 flex items-center justify-center h-16 relative overflow-hidden group">
                    <img
                      src={emp.signatureUrl}
                      alt={`Assinatura de ${emp.name}`}
                      className="max-h-12 object-contain filter contrast-125 select-none"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute top-1 right-1 bg-emerald-500 text-white rounded-full p-0.5">
                      <Check className="h-3 w-3" />
                    </div>
                  </div>
                ) : (
                  <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 flex items-center justify-center h-16 text-xs text-amber-600 font-medium">
                    Sem Assinatura Cadastrada
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Form Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex min-h-full items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl max-h-[95vh] sm:max-h-[90vh] rounded-2xl shadow-2xl flex flex-col my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-slate-100">
            <div className="bg-slate-900 text-white p-4 sm:p-5 flex justify-between items-center shrink-0 border-b border-slate-800">
              <div>
                <h3 className="text-base sm:text-lg font-bold">
                  {editingEmployee ? (isPlatformCore ? 'Editar Usuário Global' : 'Editar Funcionário') : (isPlatformCore ? 'Cadastrar Usuário Global' : 'Cadastrar Novo Funcionário')}
                </h3>
                <p className="text-slate-400 text-xs mt-0.5">Preencha os dados e desenhe a assinatura eletrônica.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="text-slate-400 hover:text-white transition-colors text-2xl font-semibold p-1.5 leading-none rounded-lg hover:bg-slate-800"
                aria-label="Fechar"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Company selector in Platform Core mode */}
                  {isPlatformCore && companies && companies.length > 0 && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                        <Building2 className="h-4 w-4 text-indigo-600" />
                        Empresa / Tenant Vinculado *
                      </label>
                      <select
                        value={selectedCompanyId}
                        onChange={(e) => setSelectedCompanyId(e.target.value)}
                        className="w-full border border-slate-200 rounded-xl p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                      >
                        {companies.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.name} {c.document ? `(${formatCPFCNPJ(c.document)})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {/* Nome */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Nome Completo *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="ex: Carlos Oliveira"
                      className="w-full border border-slate-200 rounded-xl p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                    />
                  </div>

                  {/* Cargo */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Cargo / Função *
                    </label>
                    <input
                      type="text"
                      required
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="ex: Técnico de Assistência"
                      className="w-full border border-slate-200 rounded-xl p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                    />
                  </div>

                  {/* CPF */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      CPF (opcional)
                    </label>
                    <input
                      type="text"
                      value={document}
                      onChange={(e) => setDocument(formatCPFCNPJ(e.target.value))}
                      placeholder="000.000.000-00"
                      className="w-full border border-slate-200 rounded-xl p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all font-mono"
                    />
                  </div>

                  {/* Telefone */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Telefone
                    </label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(formatBRPhone(e.target.value))}
                      placeholder="(00) 00000-0000"
                      className="w-full border border-slate-200 rounded-xl p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                    />
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      E-mail
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ex: email@empresa.com"
                      className="w-full border border-slate-200 rounded-xl p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                    />
                  </div>

                  {/* Perfil de Acesso */}
                  <div className="sm:col-span-2 bg-slate-50 border border-slate-200/60 rounded-xl p-4 space-y-2.5">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Perfil de Acesso ao Sistema *
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setAccessRole('admin')}
                        className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          accessRole === 'admin' || accessRole === 'tenant_admin'
                            ? 'border-emerald-600 bg-emerald-50/50 text-emerald-900 shadow-sm'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-600'
                        }`}
                      >
                        <span className="text-xs font-bold flex items-center gap-1.5">
                          🛡️ TENANT_ADMIN (Empresa)
                        </span>
                        <span className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                          Administrador da empresa. Acesso total a finanças, relatórios, equipe e configurações da empresa.
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAccessRole('manager' as any)}
                        className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          accessRole === ('manager' as any)
                            ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900 shadow-sm'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-600'
                        }`}
                      >
                        <span className="text-xs font-bold flex items-center gap-1.5">
                          💼 MANAGER (Gerente)
                        </span>
                        <span className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                          Gerente operacional. Acesso a Ordens de Serviço, Estoque, Visitas e Relatórios.
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAccessRole('employee')}
                        className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          accessRole === 'employee' || accessRole === ('technician' as any)
                            ? 'border-blue-600 bg-blue-50/50 text-blue-900 shadow-sm'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-600'
                        }`}
                      >
                        <span className="text-xs font-bold flex items-center gap-1.5">
                          🔧 TECHNICIAN (Técnico)
                        </span>
                        <span className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                          Técnico de campo. Acesso às Visitas Técnicas, OS, Diagnóstico e Banco de Peças.
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAccessRole('attendant' as any)}
                        className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          accessRole === ('attendant' as any)
                            ? 'border-amber-600 bg-amber-50/50 text-amber-900 shadow-sm'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-600'
                        }`}
                      >
                        <span className="text-xs font-bold flex items-center gap-1.5">
                          🎧 ATTENDANT (Atendente)
                        </span>
                        <span className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                          Atendimento ao cliente. Acesso ao cadastro de clientes, agendamentos e emissão de recibos.
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Signature Canvas Pad */}
                <div className="border-t border-slate-100 pt-4">
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                      Assinatura Eletrônica *
                    </label>
                    {hasSigned && (
                      <button
                        type="button"
                        onClick={clearCanvas}
                        className="text-[11px] text-red-500 hover:text-red-700 font-medium transition-colors flex items-center gap-1"
                      >
                        <RefreshCw className="h-3 w-3" /> Limpar assinatura
                      </button>
                    )}
                  </div>

                  <div className="relative border border-dashed border-slate-300 rounded-xl bg-slate-50 overflow-hidden h-28 sm:h-32 flex items-center justify-center">
                    <canvas
                      ref={canvasRef}
                      width={500}
                      height={128}
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={draw}
                      onTouchEnd={stopDrawing}
                      className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
                    />
                    {!hasSigned && (
                      <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center text-slate-400 text-xs">
                        <FileText className="h-5 w-5 text-slate-300 mb-1 animate-pulse" />
                        Assine aqui usando o mouse ou dedo
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Form Buttons Footer */}
              <div className="flex justify-end gap-3 border-t border-slate-100 p-4 sm:px-6 bg-slate-50 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl font-medium text-sm transition-colors shadow-sm font-semibold"
                >
                  {editingEmployee ? 'Salvar Alterações' : 'Salvar Funcionário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {employeeToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full rounded-2xl shadow-xl overflow-hidden p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="bg-red-50 p-2.5 rounded-full text-red-600">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Excluir Funcionário</h3>
                <p className="text-slate-500 text-sm mt-1">
                  Tem certeza que deseja excluir este funcionário? Ordens de serviço (OS) e recibos anteriores gerados com esta assinatura continuarão válidos, mas você não poderá emitir novos documentos com ela.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6 border-t border-slate-50 pt-4">
              <button
                onClick={() => setEmployeeToDelete(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDelete}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-xl font-medium text-sm transition-colors shadow-sm"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
