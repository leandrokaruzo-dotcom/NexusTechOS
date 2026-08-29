import React, { useState } from 'react';
import {
  ClipboardList,
  Calendar,
  Users,
  FileText,
  Tag,
  DollarSign,
  TrendingUp,
  Package,
  Sparkles,
  Wrench,
  Activity,
  Building2,
  Briefcase,
  ShieldCheck,
  Cloud,
  Award,
  Sliders,
  Search,
  ChevronRight,
  Lock,
  ArrowUpRight,
  Bell,
  SlidersHorizontal,
  CheckCircle2,
  Smartphone,
  BookOpen
} from 'lucide-react';
import { Company, Client, Receipt, Employee } from '../types';
import { getCompanyLogoUrl } from '../helpers/appHelpers';

interface MobileHomeGridProps {
  onNavigate: (view: string) => void;
  currentView: string;
  userRole?: 'admin' | 'employee';
  activeCompany?: Company;
  clientsCount?: number;
  pendingBudgetsCount?: number;
  totalPaidAmount?: number;
  receiptsCount?: number;
  onOpenSearch?: () => void;
  onOpenNotifications?: () => void;
  unreadNotificationsCount?: number;
}

export const MobileHomeGrid: React.FC<MobileHomeGridProps> = ({
  onNavigate,
  currentView,
  userRole = 'admin',
  activeCompany,
  clientsCount = 0,
  pendingBudgetsCount = 0,
  totalPaidAmount = 0,
  receiptsCount = 0,
  onOpenSearch,
  onOpenNotifications,
  unreadNotificationsCount = 2
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'atendimento' | 'financeiro' | 'tecnico' | 'admin'>('all');
  const [searchFilter, setSearchFilter] = useState('');

  // Define All Grid Cards with Priority Ordering & Enterprise Minimalist Styling
  const allCards = [
    // 1. NOVA ORDEM DE SERVIÇO (Padrão e Acesso Rápido)
    {
      id: 'budgets',
      label: 'Ordens de Serviço',
      category: 'atendimento',
      icon: ClipboardList,
      badge: pendingBudgetsCount > 0 ? `${pendingBudgetsCount} PEND` : 'OS',
      badgeColor: 'bg-sky-500 text-slate-950 font-bold',
      color: 'from-sky-500/20 to-sky-600/10 border-sky-500/40 text-sky-400',
      adminOnly: false,
      desc: 'Nova OS, laudos, fotos e orçamentos'
    },
    // 2. CLIENTES
    {
      id: 'clients',
      label: 'Clientes',
      category: 'atendimento',
      icon: Users,
      badge: `${clientsCount}`,
      badgeColor: 'bg-indigo-500/30 text-indigo-300 font-bold',
      color: 'from-indigo-500/20 to-sky-500/10 border-indigo-500/30 text-indigo-400',
      adminOnly: false,
      desc: 'Cadastro e consulta de clientes'
    },
    // 3. EQUIPAMENTOS (Gerador de Etiquetas & Peças)
    {
      id: 'label_generator',
      label: 'Etiquetas QR Code',
      category: 'tecnico',
      icon: Tag,
      badge: 'QR Code',
      badgeColor: 'bg-cyan-500/30 text-cyan-300 font-bold',
      color: 'from-cyan-500/20 to-sky-500/10 border-cyan-500/30 text-cyan-400',
      adminOnly: false,
      desc: 'Identificação de equipamentos'
    },
    {
      id: 'spare_parts',
      label: 'Banco de Peças',
      category: 'tecnico',
      icon: Wrench,
      badge: 'Estoque',
      badgeColor: 'bg-slate-700 text-slate-200 font-bold',
      color: 'from-slate-800/80 to-slate-900/80 border-slate-700 text-slate-300',
      adminOnly: true,
      desc: 'Peças e insumos em estoque'
    },
    // 4. BIBLIOTECA TÉCNICA (DESTAQUE PRINCIPAL OPERACIONAL)
    {
      id: 'technical_library',
      label: 'Biblioteca Técnica',
      category: 'tecnico',
      icon: BookOpen,
      badge: 'PRINCIPAL',
      badgeColor: 'bg-emerald-500 text-slate-950 font-black tracking-wide',
      color: 'from-emerald-500/30 to-teal-500/20 border-emerald-400/60 text-emerald-300 shadow-lg shadow-emerald-500/10',
      adminOnly: false,
      desc: 'Pesquisa rápida: Manuais, Esquemas, Código de Erro e PDF'
    },
    // 5. IA ESPECIALISTA
    {
      id: 'appliance_expert',
      label: 'IA Especialista',
      category: 'tecnico',
      icon: Sparkles,
      badge: 'Gemini AI',
      badgeColor: 'bg-sky-400 text-slate-950 font-black',
      color: 'from-sky-500/30 to-indigo-500/20 border-sky-400/50 text-sky-300',
      adminOnly: false,
      desc: 'Diagnóstico inteligente com IA'
    },
    // 6. AGENDA & VISITAS TÉCNICAS
    {
      id: 'technical_visits',
      label: 'Agenda de Visitas',
      category: 'atendimento',
      icon: Calendar,
      badge: 'Agendas',
      badgeColor: 'bg-cyan-500/30 text-cyan-300 font-bold',
      color: 'from-cyan-500/20 to-blue-500/10 border-cyan-500/30 text-cyan-400',
      adminOnly: false,
      desc: 'Chamados externos e garantias'
    },
    // 7. FINANCEIRO (Fluxo de Caixa & Recibos)
    {
      id: 'cash_flow',
      label: 'Fluxo de Caixa',
      category: 'financeiro',
      icon: DollarSign,
      badge: 'Caixa',
      badgeColor: 'bg-emerald-500/30 text-emerald-300 font-bold',
      color: 'from-emerald-500/20 to-sky-500/10 border-emerald-500/30 text-emerald-400',
      adminOnly: true,
      desc: 'Entradas, saídas e movimentações'
    },
    {
      id: 'receipts',
      label: 'Recibos & Pagamentos',
      category: 'financeiro',
      icon: FileText,
      badge: `${receiptsCount}`,
      badgeColor: 'bg-indigo-500/30 text-indigo-300 font-bold',
      color: 'from-indigo-500/20 to-slate-800/80 border-indigo-500/30 text-indigo-400',
      adminOnly: true,
      desc: 'Emissão e quitação de recibos'
    },
    {
      id: 'reports',
      label: 'Relatórios Operacionais',
      category: 'financeiro',
      icon: TrendingUp,
      badge: 'DRE',
      badgeColor: 'bg-slate-700 text-slate-300 font-bold',
      color: 'from-slate-800/80 to-slate-900/80 border-slate-700 text-slate-300',
      adminOnly: true,
      desc: 'Indicadores de faturamento'
    },
    {
      id: 'used_sales',
      label: 'Vendas Usados',
      category: 'financeiro',
      icon: Package,
      badge: 'Seminovos',
      badgeColor: 'bg-amber-500/30 text-amber-300 font-bold',
      color: 'from-amber-500/20 to-slate-800/80 border-amber-500/30 text-amber-400',
      adminOnly: true,
      desc: 'Aparelhos revisados e seminovos'
    },
    // ADMINISTRAÇÃO & CONFIGURAÇÕES
    {
      id: 'companies',
      label: 'Minha Empresa',
      category: 'admin',
      icon: Building2,
      badge: 'Config',
      badgeColor: 'bg-slate-700 text-slate-300 font-bold',
      color: 'from-slate-800/80 to-slate-900/80 border-slate-700 text-slate-300',
      adminOnly: true,
      desc: 'Dados da empresa e logotipo'
    },
    {
      id: 'employees',
      label: 'Usuários & Equipe',
      category: 'admin',
      icon: Briefcase,
      badge: 'Equipe',
      badgeColor: 'bg-slate-700 text-slate-300 font-bold',
      color: 'from-slate-800/80 to-slate-900/80 border-slate-700 text-slate-300',
      adminOnly: true,
      desc: 'Técnicos e acessos do sistema'
    }
  ];

  // Filter cards by role, category, and text search
  const filteredCards = allCards.filter(card => {
    if (userRole === 'employee' && card.adminOnly) return false;
    if (selectedCategory !== 'all' && card.category !== selectedCategory) return false;
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      return card.label.toLowerCase().includes(q) || card.desc.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="md:hidden space-y-5 pb-6">
      {/* Mobile Top Header Banner with Brand & Quick Status */}
      <div className="bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 border border-sky-500/20 rounded-3xl p-5 shadow-2xl relative overflow-hidden">
        {/* Subtle cyan glow accent */}
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-sky-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-sky-500 to-cyan-400 p-0.5 shadow-lg shadow-sky-500/20 shrink-0">
              <img
                src={getCompanyLogoUrl(activeCompany)}
                alt={activeCompany?.tradeName || activeCompany?.name || "Empresa"}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain rounded-[14px] bg-slate-900 p-0.5"
              />
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-400">
                  {activeCompany?.name || "EletroRefrigeração"}
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <h2 className="text-base font-black text-white tracking-tight leading-tight">
                {userRole === 'admin' ? 'Painel Administrativo' : 'Painel do Técnico'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenSearch && (
              <button
                onClick={onOpenSearch}
                className="p-2.5 bg-slate-900/90 hover:bg-slate-800 active:scale-90 border border-slate-800 rounded-2xl text-sky-400 shadow-lg transition-all"
                title="Pesquisa Global"
              >
                <Search className="w-4 h-4" />
              </button>
            )}

            {onOpenNotifications && (
              <button
                onClick={onOpenNotifications}
                className="p-2.5 bg-slate-900/90 hover:bg-slate-800 active:scale-90 border border-slate-800 rounded-2xl text-sky-400 shadow-lg relative transition-all"
                title="Notificações"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-sky-500 text-slate-950 font-black text-[9px] rounded-full flex items-center justify-center border-2 border-slate-950">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Quick KPI Strip */}
        <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-800/80">
          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-2.5 text-center">
            <span className="text-[9px] font-extrabold uppercase text-slate-400 block">OS Pendentes</span>
            <span className="text-base font-black text-sky-400 font-mono mt-0.5 block">{pendingBudgetsCount}</span>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-2.5 text-center">
            <span className="text-[9px] font-extrabold uppercase text-slate-400 block">Clientes</span>
            <span className="text-base font-black text-white font-mono mt-0.5 block">{clientsCount}</span>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-2.5 text-center">
            <span className="text-[9px] font-extrabold uppercase text-slate-400 block">Recebido</span>
            <span className="text-xs font-black text-emerald-400 font-mono mt-1 block truncate">
              {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(totalPaidAmount)}
            </span>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
        {[
          { id: 'all', label: 'Todas as Funções' },
          { id: 'atendimento', label: 'Atendimento' },
          { id: 'tecnico', label: 'Técnico & IA' },
          { id: 'financeiro', label: 'Financeiro' },
          { id: 'admin', label: 'Administração' }
        ].map(cat => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all duration-200 border ${
              selectedCategory === cat.id
                ? 'bg-sky-500 text-slate-950 border-sky-400 shadow-md shadow-sky-500/20 scale-105'
                : 'bg-slate-900/90 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Quick Search inside Grid */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-500" />
        <input
          type="text"
          placeholder="Filtrar ícone do menu rápido..."
          value={searchFilter}
          onChange={e => setSearchFilter(e.target.value)}
          className="w-full bg-slate-900/90 border border-slate-800 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-all shadow-inner"
        />
      </div>

      {/* MAIN 3x4 GRID LAYOUT */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-sky-400" />
            Central de Trabalho
          </span>
          <span className="text-[10px] font-mono text-sky-400 font-bold">
            {filteredCards.length} Módulos Ativos
          </span>
        </div>

        <div className="grid grid-cols-2 min-[370px]:grid-cols-3 gap-2.5 min-[370px]:gap-3">
          {filteredCards.map(card => {
            const IconComponent = card.icon;
            const isCurrent = currentView === card.id;

            return (
              <button
                key={card.id}
                id={`grid-card-${card.id}`}
                onClick={() => onNavigate(card.id)}
                className={`relative flex flex-col items-center justify-between p-3 min-[370px]:p-3.5 rounded-2xl border transition-all duration-200 active:scale-95 text-center min-h-[110px] bg-gradient-to-b ${card.color} ${
                  isCurrent
                    ? 'ring-2 ring-sky-400 border-sky-400 shadow-lg shadow-sky-500/25 bg-slate-900'
                    : 'bg-slate-950/90 border-slate-800/90 hover:border-slate-700'
                }`}
              >
                {/* Badge Header */}
                <div className="w-full flex justify-end">
                  <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tight ${card.badgeColor}`}>
                    {card.badge}
                  </span>
                </div>

                {/* Main Large Icon */}
                <div className="p-2 bg-slate-900/80 border border-slate-800/80 rounded-xl shadow-inner my-1">
                  <IconComponent className="w-6 h-6 min-[370px]:w-7 min-[370px]:h-7 text-sky-400" />
                </div>

                {/* Card Title */}
                <div className="w-full">
                  <span className="text-xs font-bold text-white tracking-tight line-clamp-2 leading-snug">
                    {card.label}
                  </span>
                </div>

                {/* Subtle Glow dot if active */}
                {isCurrent && (
                  <span className="absolute bottom-1.5 w-1.5 h-1.5 rounded-full bg-sky-400 shadow-sm shadow-sky-400 animate-ping" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default MobileHomeGrid;
