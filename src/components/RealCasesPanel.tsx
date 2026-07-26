import { useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { RealCase } from '../types';
import { 
  Search, Plus, Pencil, Trash2, CheckCircle, AlertTriangle, 
  Cpu, Wrench, ShieldAlert, Clock, TrendingUp, Sparkles, Filter, X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function RealCasesPanel({
  initialBrand,
  initialModel,
  limitToModel
}: {
  initialBrand?: string;
  initialModel?: string;
  limitToModel?: boolean;
} = {}) {
  const { 
    realCases = [], 
    handleAddRealCase, 
    handleUpdateRealCase, 
    handleDeleteRealCase,
    activeCompanyId,
    showNotification 
  } = useApp();

  // Filter cases strictly by active company
  const companyCases = realCases.filter(rc => rc.companyId === activeCompanyId);

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [brandFilter, setBrandFilter] = useState(initialBrand || 'Todos');
  const [equipmentFilter, setEquipmentFilter] = useState('Todos');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCase, setEditingCase] = useState<RealCase | null>(null);

  // Form states
  const [equipment, setEquipment] = useState('');
  const [brand, setBrand] = useState(initialBrand || 'Brastemp');
  const [model, setModel] = useState(initialModel || '');
  const [symptom, setSymptom] = useState('');
  const [defect, setDefect] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [partReplaced, setPartReplaced] = useState('');
  const [procedure, setProcedure] = useState('');
  const [repairTime, setRepairTime] = useState('');
  const [result, setResult] = useState('Sucesso');
  const [warranty, setWarranty] = useState(false);
  const [observations, setObservations] = useState('');

  // Open modal for add
  const handleOpenAdd = () => {
    setEditingCase(null);
    setEquipment('');
    setBrand(initialBrand || 'Brastemp');
    setModel(initialModel || '');
    setSymptom('');
    setDefect('');
    setRootCause('');
    setPartReplaced('');
    setProcedure('');
    setRepairTime('');
    setResult('Sucesso');
    setWarranty(false);
    setObservations('');
    setIsModalOpen(true);
  };

  // Open modal for edit
  const handleOpenEdit = (rc: RealCase) => {
    setEditingCase(rc);
    setEquipment(rc.equipment || '');
    setBrand(rc.brand || 'Brastemp');
    setModel(rc.model || '');
    setSymptom(rc.symptom || '');
    setDefect(rc.defect || '');
    setRootCause(rc.rootCause || '');
    setPartReplaced(rc.partReplaced || '');
    setProcedure(rc.procedure || '');
    setRepairTime(rc.repairTime || '');
    setResult(rc.result || 'Sucesso');
    setWarranty(rc.warranty || false);
    setObservations(rc.observations || '');
    setIsModalOpen(true);
  };

  // Handle submit form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!equipment.trim() || !brand.trim() || !model.trim() || !symptom.trim() || !defect.trim()) {
      showNotification('Por favor, preencha todos os campos obrigatórios (*).', 'error');
      return;
    }

    const caseData = {
      companyId: activeCompanyId,
      equipment,
      brand,
      model: model.toUpperCase().trim(),
      symptom,
      defect,
      rootCause,
      partReplaced,
      procedure,
      repairTime,
      result,
      warranty,
      observations,
    };

    try {
      if (editingCase) {
        await handleUpdateRealCase({
          ...editingCase,
          ...caseData
        });
        showNotification('Caso técnico atualizado com sucesso!', 'success');
      } else {
        await handleAddRealCase(caseData);
        showNotification('Novo caso técnico registrado no banco!', 'success');
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
      showNotification('Erro ao salvar caso técnico.', 'error');
    }
  };

  // Handle delete
  const handleDelete = async (id: string) => {
    if (confirm('Tem certeza que deseja remover este caso técnico do banco?')) {
      try {
        await handleDeleteRealCase(id);
        showNotification('Caso técnico removido com sucesso.', 'success');
      } catch (err) {
        console.error(err);
        showNotification('Erro ao deletar caso técnico.', 'error');
      }
    }
  };

  // Filter cases based on state
  const filteredCases = companyCases.filter(rc => {
    if (limitToModel && initialBrand && initialModel) {
      return (rc.brand || '').toLowerCase().trim() === initialBrand.toLowerCase().trim() && 
             (rc.model || '').toLowerCase().trim() === initialModel.toLowerCase().trim();
    }

    const matchesSearch = 
      (rc.equipment || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (rc.model || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (rc.brand || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (rc.symptom || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (rc.defect || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (rc.partReplaced || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (rc.rootCause || '').toLowerCase().includes(searchQuery.toLowerCase());

    const matchesBrand = brandFilter === 'Todos' || rc.brand.toLowerCase() === brandFilter.toLowerCase();
    
    const matchesEq = equipmentFilter === 'Todos' || 
      (equipmentFilter === 'Geladeira/Refrigerador' && (rc.equipment.toLowerCase().includes('gelad') || rc.equipment.toLowerCase().includes('refrig') || rc.equipment.toLowerCase().includes('freezer'))) ||
      (equipmentFilter === 'Lavadora' && (rc.equipment.toLowerCase().includes('lavad') || rc.equipment.toLowerCase().includes('lava') || rc.equipment.toLowerCase().includes('secadora'))) ||
      (equipmentFilter === 'Ar Condicionado' && (rc.equipment.toLowerCase().includes('ar') || rc.equipment.toLowerCase().includes('split') || rc.equipment.toLowerCase().includes('clima'))) ||
      (equipmentFilter === 'Outros' && !rc.equipment.toLowerCase().includes('gelad') && !rc.equipment.toLowerCase().includes('refrig') && !rc.equipment.toLowerCase().includes('freezer') && !rc.equipment.toLowerCase().includes('lavad') && !rc.equipment.toLowerCase().includes('lava') && !rc.equipment.toLowerCase().includes('ar'));

    return matchesSearch && matchesBrand && matchesEq;
  });

  // Calculate stats
  const totalCount = companyCases.length;
  const warrantyCount = companyCases.filter(rc => rc.warranty).length;
  
  // Find most common replaced part
  const partCounts: Record<string, number> = {};
  companyCases.forEach(rc => {
    if (rc.partReplaced && rc.partReplaced.trim() !== '') {
      const part = rc.partReplaced.trim().toLowerCase();
      partCounts[part] = (partCounts[part] || 0) + 1;
    }
  });
  let mostCommonPart = 'Nenhum';
  let maxPartCount = 0;
  Object.entries(partCounts).forEach(([part, count]) => {
    if (count > maxPartCount) {
      maxPartCount = count;
      mostCommonPart = part.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
    }
  });

  // Unique Brands in the database
  const uniqueBrands = Array.from(new Set(companyCases.map(rc => rc.brand))).filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Header and stats */}
      {!limitToModel ? (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
          <div>
            <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-400" />
              Base de Casos Técnicos Reais (Aprendizado Contínuo)
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Cada Ordem de Serviço concluída com laudo gera conhecimento prático indexado. Adicione, edite ou gerencie o histórico técnico da sua empresa.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase px-5 py-3.5 rounded-2xl transition-all flex items-center justify-center space-x-2 cursor-pointer shadow-lg shadow-emerald-600/10 active:scale-95 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Caso Manual</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-4 border-b border-zinc-850 pb-4">
          <p className="text-xs text-zinc-400">
            {filteredCases.length === 0 
              ? `Nenhum caso prático registrado ainda para este modelo específico.` 
              : `Encontrado(s) ${filteredCases.length} caso(s) real(is) resolvido(s) para este equipamento.`}
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase px-4 py-2.5 rounded-xl transition-all flex items-center space-x-1.5 cursor-pointer shadow-lg shadow-emerald-600/10 active:scale-95 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Registrar Caso Real</span>
          </button>
        </div>
      )}

      {/* KPI Stats */}
      {!limitToModel && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Casos Totais</span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-mono font-black text-white">{totalCount}</div>
            <p className="text-[10px] text-zinc-500">Casos salvos de OS e visitas</p>
          </div>

          <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Índice de Sucesso</span>
              <CheckCircle className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-mono font-black text-white">
              {totalCount > 0 ? `${Math.round((companyCases.filter(rc => rc.result?.toLowerCase().includes('sucesso') || rc.result?.toLowerCase().includes('resolvido')).length / totalCount) * 100)}%` : '100%'}
            </div>
            <p className="text-[10px] text-zinc-500">Reparos resolvidos com êxito</p>
          </div>

          <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Peça mais Trocada</span>
              <Cpu className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-sm font-black text-white truncate" title={mostCommonPart}>
              {mostCommonPart} {maxPartCount > 0 ? `(${maxPartCount}x)` : ''}
            </div>
            <p className="text-[10px] text-zinc-500">Componente de maior incidência</p>
          </div>

          <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Casos com Garantia</span>
              <ShieldAlert className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-2xl font-mono font-black text-white">{warrantyCount}</div>
            <p className="text-[10px] text-zinc-500">Garantia técnica aplicada</p>
          </div>
        </div>
      )}

      {/* Filter and search bar */}
      {!limitToModel && (
        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-3xl space-y-3 shadow-xl">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Pesquisar por marca, modelo, sintoma, defeito, peça substituída..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 placeholder:text-zinc-600"
              />
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              <select
                value={brandFilter}
                onChange={(e) => setBrandFilter(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-bold text-zinc-300 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              >
                <option value="Todos">Todas as Marcas</option>
                {uniqueBrands.map(b => (
                  <option key={b} value={b}>{b}</option>
                ))}
                <option value="Brastemp">Brastemp</option>
                <option value="Consul">Consul</option>
                <option value="Electrolux">Electrolux</option>
                <option value="Samsung">Samsung</option>
                <option value="LG">LG</option>
              </select>

              <select
                value={equipmentFilter}
                onChange={(e) => setEquipmentFilter(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-bold text-zinc-300 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              >
                <option value="Todos">Todos Aparelhos</option>
                <option value="Geladeira/Refrigerador">Geladeiras & Freezers</option>
                <option value="Lavadora">Lavadoras & Secadoras</option>
                <option value="Ar Condicionado">Ar Condicionado</option>
                <option value="Outros">Outros</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Real Cases List */}
      <div className="space-y-4">
        {filteredCases.length === 0 ? (
          <div className="p-12 border border-dashed border-zinc-800 rounded-3xl text-center space-y-3">
            <AlertTriangle className="w-8 h-8 text-zinc-600 mx-auto" />
            <div>
              <h4 className="text-xs font-bold text-zinc-300">Nenhum caso técnico encontrado</h4>
              <p className="text-[11px] text-zinc-500 mt-1 max-w-md mx-auto">
                Não há registros que combinem com os filtros informados. Novos casos técnicos são gerados automaticamente quando Ordens de Serviço com laudo e peça são aprovadas ou concluídas.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            <AnimatePresence mode="popLayout">
              {filteredCases.map((rc, index) => (
                <motion.div
                  key={rc.id || index}
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 hover:border-zinc-700 transition-all space-y-4 text-xs relative group overflow-hidden"
                >
                  {/* Subtle top success highlight */}
                  <div className={`absolute top-0 left-0 w-1.5 h-full ${rc.result?.toLowerCase().includes('sucesso') || rc.result?.toLowerCase().includes('resolvido') ? 'bg-emerald-500' : 'bg-amber-500'}`} />

                  <div className="flex justify-between items-start flex-wrap gap-2 pl-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[9px] bg-emerald-950/60 border border-emerald-900/30 text-emerald-400 font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                          {rc.brand}
                        </span>
                        <span className="text-[10px] font-black text-white font-mono">
                          MOD: {rc.model}
                        </span>
                        {rc.receiptId && (
                          <span className="text-[8px] bg-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded border border-zinc-750">
                            Auto-Gerado via OS
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-black text-zinc-100">{rc.equipment}</h4>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-zinc-500">
                        {rc.createdAt ? new Date(rc.createdAt).toLocaleDateString('pt-BR') : 'Data não informada'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(rc)}
                        className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-750 text-zinc-400 hover:text-white transition-all cursor-pointer border border-zinc-700"
                        title="Editar Caso"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(rc.id)}
                        className="p-1.5 rounded-lg bg-red-950/20 hover:bg-red-900/20 text-red-400 hover:text-red-300 transition-all cursor-pointer border border-red-950"
                        title="Remover Caso"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Core fields of real case */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pl-2 pt-3 border-t border-zinc-800/50">
                    <div>
                      <span className="text-[9px] text-zinc-500 uppercase block font-black">Sintoma Informado</span>
                      <p className="text-zinc-200 font-bold mt-1 bg-zinc-950/40 p-2 rounded-lg border border-zinc-850">
                        {rc.symptom}
                      </p>
                    </div>
                    <div>
                      <span className="text-[9px] text-zinc-500 uppercase block font-black">Defeito Confirmado</span>
                      <p className="text-zinc-200 font-bold mt-1 bg-zinc-950/40 p-2 rounded-lg border border-zinc-850">
                        {rc.defect}
                      </p>
                    </div>
                    <div>
                      <span className="text-[9px] text-zinc-500 uppercase block font-black">Causa Raiz</span>
                      <p className="text-amber-400 font-bold mt-1 bg-amber-950/10 p-2 rounded-lg border border-amber-900/10">
                        {rc.rootCause || 'Não detalhado'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-2 pt-3">
                    <div>
                      <span className="text-[9px] text-zinc-500 uppercase block font-black">Peça Substituída</span>
                      <p className="text-emerald-400 font-bold mt-1 bg-emerald-950/10 p-2 rounded-lg border border-emerald-900/10 flex items-center gap-1.5">
                        <Wrench className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{rc.partReplaced || 'Nenhuma peça substituída'}</span>
                      </p>
                    </div>
                    <div>
                      <span className="text-[9px] text-zinc-500 uppercase block font-black">Procedimento Realizado</span>
                      <p className="text-zinc-300 font-medium mt-1 bg-zinc-950/40 p-2 rounded-lg border border-zinc-850">
                        {rc.procedure || 'Procedimento básico efetuado'}
                      </p>
                    </div>
                  </div>

                  {/* Secondary info bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-950/30 p-2.5 rounded-xl border border-zinc-850/80 pl-4">
                    <div className="flex items-center gap-4 text-[10px] text-zinc-400 flex-wrap">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Tempo de Reparo: <strong className="text-zinc-200">{rc.repairTime || 'N/A'}</strong></span>
                      </div>
                      <div className="flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Garantia Aplicada: <strong className={rc.warranty ? "text-indigo-400" : "text-zinc-500"}>{rc.warranty ? "Sim" : "Não"}</strong></span>
                      </div>
                      <div className="flex items-center gap-1">
                        <CheckCircle className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Resultado Final: <strong className="text-emerald-400">{rc.result || 'Sucesso'}</strong></span>
                      </div>
                    </div>
                    {rc.observations && (
                      <span className="text-[9px] text-zinc-500 italic max-w-xs truncate" title={rc.observations}>
                        Obs: {rc.observations}
                      </span>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200 overflow-y-auto">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 md:p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-6 text-zinc-200">
            
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 bg-emerald-600/10 border border-emerald-500/20 rounded-2xl text-emerald-400">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-tight">
                    {editingCase ? 'Editar Caso Técnico' : 'Cadastrar Caso Técnico Real'}
                  </h3>
                  <p className="text-[10px] text-zinc-400">Insira as informações técnicas reais do atendimento para alimentar a IA.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-all cursor-pointer font-black text-xs"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs font-bold">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Brand */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] uppercase text-zinc-400">Marca/Fabricante *</label>
                  <select
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100"
                  >
                    <option value="Brastemp">Brastemp</option>
                    <option value="Consul">Consul</option>
                    <option value="Electrolux">Electrolux</option>
                    <option value="Samsung">Samsung</option>
                    <option value="LG">LG</option>
                    <option value="Midea">Midea</option>
                    <option value="Panasonic">Panasonic</option>
                  </select>
                </div>

                {/* Model */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] uppercase text-zinc-400">Modelo (Código)*</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: BRM45, WD10M..."
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100"
                  />
                </div>

                {/* Equipment name */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] uppercase text-zinc-400">Equipamento (Nome Comercial)*</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Geladeira Frost Free 430L"
                    value={equipment}
                    onChange={(e) => setEquipment(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100"
                  />
                </div>
              </div>

              {/* Symptom & Defect */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[10px] uppercase text-zinc-400">Sintoma Reclamado *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Não gela a parte de baixo"
                    value={symptom}
                    onChange={(e) => setSymptom(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] uppercase text-zinc-400">Defeito Confirmado *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Bloqueio de gelo no evaporador"
                    value={defect}
                    onChange={(e) => setDefect(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100"
                  />
                </div>
              </div>

              {/* Root Cause & Replaced Piece */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[10px] uppercase text-zinc-400">Causa Raiz</label>
                  <input
                    type="text"
                    placeholder="Ex: Sensor de degelo descalibrado NTC 10k"
                    value={rootCause}
                    onChange={(e) => setRootCause(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] uppercase text-zinc-400">Peça de Reposição Substituída</label>
                  <input
                    type="text"
                    placeholder="Ex: Sensor NTC 10k e Termofusível"
                    value={partReplaced}
                    onChange={(e) => setPartReplaced(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100"
                  />
                </div>
              </div>

              {/* Procedure */}
              <div className="space-y-1.5">
                <label className="block text-[10px] uppercase text-zinc-400">Procedimento de Reparo Realizado</label>
                <textarea
                  rows={2}
                  placeholder="Ex: Efetuado degelo forçado com soprador térmico, limpeza do dreno, troca de sensores e montagem do conjunto."
                  value={procedure}
                  onChange={(e) => setProcedure(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100"
                />
              </div>

              {/* Repair Time, Result, Warranty */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[10px] uppercase text-zinc-400">Tempo Estimado de Reparo</label>
                  <input
                    type="text"
                    placeholder="Ex: 1h 30m"
                    value={repairTime}
                    onChange={(e) => setRepairTime(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] uppercase text-zinc-400">Resultado Técnico</label>
                  <select
                    value={result}
                    onChange={(e) => setResult(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100"
                  >
                    <option value="Sucesso">Sucesso / Resolvido</option>
                    <option value="Parcial">Parcial / Sob Monitoramento</option>
                    <option value="Sem Solução">Inconclusivo / Sem Peça</option>
                  </select>
                </div>
                <div className="space-y-2.5 flex flex-col justify-end">
                  <label className="flex items-center space-x-3 bg-zinc-950 border border-zinc-800 rounded-xl p-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={warranty}
                      onChange={(e) => setWarranty(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 bg-zinc-900 border-zinc-700 rounded"
                    />
                    <span className="text-[10px] uppercase text-zinc-400">Garantia Aplicada</span>
                  </label>
                </div>
              </div>

              {/* Observations */}
              <div className="space-y-1.5">
                <label className="block text-[10px] uppercase text-zinc-400">Observações Técnicas Extras</label>
                <textarea
                  rows={2}
                  placeholder="Observações complementares importantes..."
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-100"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="bg-zinc-800 hover:bg-zinc-750 text-zinc-300 text-xs font-black uppercase px-5 py-3 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase px-6 py-3 rounded-xl cursor-pointer shadow-lg active:scale-95"
                >
                  Salvar Registro
                </button>
              </div>
            </form>

          </div>
        </div>
      )}
    </div>
  );
}
