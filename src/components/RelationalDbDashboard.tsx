import React, { useState } from 'react';
import { 
  Database, Plus, Trash2, Edit, Save, X, Link, Check, Cpu, Wrench, 
  FileText, ShieldAlert, Sparkles, BookOpen, Layers, Tag, HelpCircle, AlertTriangle, ArrowRight, Clipboard
} from 'lucide-react';
import { 
  Manufacturer, TechnicalCategory, TechnicalModel, TechnicalComponent, 
  TechnicalPart, TechnicalProcedure, TechnicalSymptom, TechnicalDefect, 
  TechnicalSolution, TechnicalErrorCode, TechnicalTool, TechnicalDocumentation
} from '../types';
import { TechnicalDatabase } from '../data/technicalDatabase';
import RelationalExplorerModal from './RelationalExplorerModal';

interface RelationalDbDashboardProps {
  techDb: TechnicalDatabase;
  setTechDb: React.Dispatch<React.SetStateAction<TechnicalDatabase>>;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
}

type EntityType = 
  | 'manufacturers' | 'categories' | 'models' | 'components' 
  | 'parts' | 'procedures' | 'symptoms' | 'defects' 
  | 'solutions' | 'errorCodes' | 'tools' | 'documentations';

export default function RelationalDbDashboard({ techDb, setTechDb, onShowNotification }: RelationalDbDashboardProps) {
  const [activeEntity, setActiveEntity] = useState<EntityType>('models');
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedExplorerItem, setSelectedExplorerItem] = useState<{ entity: 'components' | 'parts'; item: any } | null>(null);

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');

  // Form states
  const [mfgForm, setMfgForm] = useState<Partial<Manufacturer>>({});
  const [catForm, setCatForm] = useState<Partial<TechnicalCategory>>({});
  const [modelForm, setModelForm] = useState<Partial<TechnicalModel>>({});
  const [compForm, setCompForm] = useState<Partial<TechnicalComponent>>({});
  const [partForm, setPartForm] = useState<Partial<TechnicalPart>>({});
  const [procForm, setProcForm] = useState<Partial<TechnicalProcedure>>({});
  const [symptomForm, setSymptomForm] = useState<Partial<TechnicalSymptom>>({});
  const [defectForm, setDefectForm] = useState<Partial<TechnicalDefect>>({});
  const [solForm, setSolForm] = useState<Partial<TechnicalSolution>>({});
  const [errorForm, setErrorForm] = useState<Partial<TechnicalErrorCode>>({});
  const [toolForm, setToolForm] = useState<Partial<TechnicalTool>>({});
  const [docForm, setDocForm] = useState<Partial<TechnicalDocumentation>>({});

  const entityMetadata: Record<EntityType, { label: string; icon: any; desc: string }> = {
    manufacturers: { label: 'Fabricantes', icon: Layers, desc: 'Empresas industriais detentoras das patentes e marcas.' },
    categories: { label: 'Categorias', icon: Tag, desc: 'Classificações de eletrodomésticos de linha branca.' },
    models: { label: 'Modelos Técnicos', icon: Database, desc: 'Equipamentos específicos cadastrados e detalhados.' },
    components: { label: 'Componentes', icon: Cpu, desc: 'Componentes eletrônicos de placas e sensores (CIs, NTCs).' },
    parts: { label: 'Peças de Reposição', icon: Wrench, desc: 'Peças mecânicas e conjuntos completos de reposição.' },
    procedures: { label: 'Procedimentos', icon: Clipboard, desc: 'Roteiros de desmontagem, testes e calibrações.' },
    symptoms: { label: 'Sintomas Reais', icon: AlertTriangle, desc: 'Sintomas e manifestações de quebra relatados.' },
    defects: { label: 'Defeitos Mapeados', icon: HelpCircle, desc: 'Problemas físicos ou anomalias elétricas identificadas.' },
    solutions: { label: 'Soluções Técnicas', icon: Sparkles, desc: 'Resoluções aplicadas para sanar os defeitos mapeados.' },
    errorCodes: { label: 'Códigos de Erro', icon: ShieldAlert, desc: 'Alarmes de display e piscadas de diagnóstico do fabricante.' },
    tools: { label: 'Ferramentas', icon: Wrench, desc: 'Ferramentas especiais necessárias para reparos específicos.' },
    documentations: { label: 'Documentações', icon: BookOpen, desc: 'Manuais técnicos, esquemas elétricos e boletins de serviço.' },
  };

  const handleResetForm = () => {
    setIsAdding(false);
    setEditingId(null);
    setMfgForm({});
    setCatForm({});
    setModelForm({
      componentIds: [],
      partIds: [],
      procedureIds: [],
      symptomIds: [],
      errorCodeIds: [],
      documentationIds: []
    });
    setCompForm({});
    setPartForm({});
    setProcForm({ toolIds: [] });
    setSymptomForm({ defectIds: [] });
    setDefectForm({ solutionIds: [], partIds: [] });
    setSolForm({ procedureIds: [], toolIds: [] });
    setErrorForm({});
    setToolForm({});
    setDocForm({});
  };

  const handleOpenAdd = () => {
    handleResetForm();
    setIsAdding(true);
  };

  const handleOpenEdit = (entity: EntityType, item: any) => {
    handleResetForm();
    setEditingId(item.id);
    setIsAdding(true);

    if (entity === 'manufacturers') setMfgForm(item);
    else if (entity === 'categories') setCatForm(item);
    else if (entity === 'models') setModelForm(item);
    else if (entity === 'components') setCompForm(item);
    else if (entity === 'parts') setPartForm(item);
    else if (entity === 'procedures') setProcForm(item);
    else if (entity === 'symptoms') setSymptomForm(item);
    else if (entity === 'defects') setDefectForm(item);
    else if (entity === 'solutions') setSolForm(item);
    else if (entity === 'errorCodes') setErrorForm(item);
    else if (entity === 'tools') setToolForm(item);
    else if (entity === 'documentations') setDocForm(item);
  };

  const handleDelete = (entity: EntityType, id: string) => {
    if (!window.confirm("Deseja realmente excluir este registro relacional? Isso pode deixar referências órfãs.")) return;

    setTechDb(prev => {
      const updated = { ...prev };
      updated[entity] = (updated[entity] as any[]).filter((x: any) => x.id !== id);
      return updated;
    });
    onShowNotification("Registro relacional excluído!", "success");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingId || `rel_${activeEntity}_${Date.now()}`;
    const timestamp = new Date().toISOString();

    setTechDb(prev => {
      const updated = { ...prev };
      let finalItem: any = {};

      if (activeEntity === 'manufacturers') {
        finalItem = { id, createdAt: timestamp, ...mfgForm };
      } else if (activeEntity === 'categories') {
        finalItem = { id, createdAt: timestamp, ...catForm };
      } else if (activeEntity === 'models') {
        finalItem = { 
          id, 
          createdAt: timestamp, 
          componentIds: modelForm.componentIds || [],
          partIds: modelForm.partIds || [],
          procedureIds: modelForm.procedureIds || [],
          symptomIds: modelForm.symptomIds || [],
          errorCodeIds: modelForm.errorCodeIds || [],
          documentationIds: modelForm.documentationIds || [],
          ...modelForm 
        };
      } else if (activeEntity === 'components') {
        finalItem = { id, createdAt: timestamp, partIds: compForm.partIds || [], ...compForm };
      } else if (activeEntity === 'parts') {
        finalItem = { id, createdAt: timestamp, ...partForm };
      } else if (activeEntity === 'procedures') {
        finalItem = { id, createdAt: timestamp, toolIds: procForm.toolIds || [], ...procForm };
      } else if (activeEntity === 'symptoms') {
        finalItem = { id, createdAt: timestamp, defectIds: symptomForm.defectIds || [], ...symptomForm };
      } else if (activeEntity === 'defects') {
        finalItem = { id, createdAt: timestamp, solutionIds: defectForm.solutionIds || [], partIds: defectForm.partIds || [], ...defectForm };
      } else if (activeEntity === 'solutions') {
        finalItem = { id, createdAt: timestamp, procedureIds: solForm.procedureIds || [], toolIds: solForm.toolIds || [], ...solForm };
      } else if (activeEntity === 'errorCodes') {
        finalItem = { id, createdAt: timestamp, ...errorForm };
      } else if (activeEntity === 'tools') {
        finalItem = { id, createdAt: timestamp, ...toolForm };
      } else if (activeEntity === 'documentations') {
        finalItem = { id, createdAt: timestamp, ...docForm };
      }

      const list = updated[activeEntity] as any[];
      const existingIdx = list.findIndex(x => x.id === id);

      if (existingIdx >= 0) {
        list[existingIdx] = finalItem;
      } else {
        list.push(finalItem);
      }

      updated[activeEntity] = [...list];
      return updated;
    });

    onShowNotification(editingId ? "Registro relacional atualizado!" : "Novo registro cadastrado com sucesso!", "success");
    handleResetForm();
  };

  // Helper arrays for lookups
  const getList = (entity: EntityType) => techDb[entity] as any[];
  const currentList = getList(activeEntity).filter(item => {
    const val = JSON.stringify(item).toLowerCase();
    return val.includes(searchQuery.toLowerCase());
  });

  const toggleRelation = (listName: 'componentIds' | 'partIds' | 'procedureIds' | 'symptomIds' | 'errorCodeIds' | 'documentationIds' | 'defectIds' | 'solutionIds' | 'toolIds', id: string) => {
    if (activeEntity === 'models') {
      setModelForm(prev => {
        const current = prev[listName as any] || [];
        const next = current.includes(id) ? current.filter((x: string) => x !== id) : [...current, id];
        return { ...prev, [listName]: next };
      });
    } else if (activeEntity === 'procedures') {
      setProcForm(prev => {
        const current = prev.toolIds || [];
        const next = current.includes(id) ? current.filter((x: string) => x !== id) : [...current, id];
        return { ...prev, toolIds: next };
      });
    } else if (activeEntity === 'symptoms') {
      setSymptomForm(prev => {
        const current = prev.defectIds || [];
        const next = current.includes(id) ? current.filter((x: string) => x !== id) : [...current, id];
        return { ...prev, defectIds: next };
      });
    } else if (activeEntity === 'defects') {
      setDefectForm(prev => {
        const current = prev[listName as 'solutionIds' | 'partIds'] || [];
        const next = current.includes(id) ? current.filter((x: string) => x !== id) : [...current, id];
        return { ...prev, [listName]: next };
      });
    } else if (activeEntity === 'solutions') {
      setSolForm(prev => {
        const current = prev[listName as 'procedureIds' | 'toolIds'] || [];
        const next = current.includes(id) ? current.filter((x: string) => x !== id) : [...current, id];
        return { ...prev, [listName]: next };
      });
    } else if (activeEntity === 'components') {
      setCompForm(prev => {
        const current = prev.partIds || [];
        const next = current.includes(id) ? current.filter((x: string) => x !== id) : [...current, id];
        return { ...prev, partIds: next };
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Entity Selector Header */}
      <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-3xl space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h4 className="text-sm font-black text-white flex items-center gap-2 uppercase tracking-wider">
              <Layers className="w-4 h-4 text-indigo-400" />
              Base Relacional de Engenharia de Fábrica
            </h4>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Fase 13: Banco de dados estruturado com conexões multidirecionais e integridade garantida.
            </p>
          </div>
          {!isAdding && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black uppercase px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 self-start cursor-pointer shadow-lg shadow-indigo-600/15"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Registro</span>
            </button>
          )}
        </div>

        {/* 12 Entities Grid bar */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-zinc-850">
          {(Object.keys(entityMetadata) as EntityType[]).map(entityKey => {
            const isActive = activeEntity === entityKey;
            const meta = entityMetadata[entityKey];
            const listSize = getList(entityKey).length;
            return (
              <button
                key={entityKey}
                type="button"
                onClick={() => {
                  setActiveEntity(entityKey);
                  setIsAdding(false);
                  setEditingId(null);
                }}
                className={`py-2 px-3 text-[10px] font-bold rounded-lg cursor-pointer transition-all flex items-center gap-1.5 border ${
                  isActive
                    ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400 font-extrabold'
                    : 'bg-zinc-950/20 border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
                }`}
              >
                <span>{meta.label}</span>
                <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                  isActive ? 'bg-indigo-500/20 text-indigo-300' : 'bg-zinc-800 text-zinc-500'
                }`}>{listSize}</span>
              </button>
            );
          })}
        </div>
      </div>

      {isAdding ? (
        /* Dynamic form for adding or editing */
        <form onSubmit={handleSave} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-6 animate-in fade-in duration-200">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <div>
              <span className="text-[10px] text-indigo-400 font-extrabold uppercase tracking-widest block">Cadastro Estruturado</span>
              <h5 className="text-sm font-black text-white mt-1">
                {editingId ? "Editar" : "Criar"} {entityMetadata[activeEntity].label}
              </h5>
            </div>
            <button
              type="button"
              onClick={handleResetForm}
              className="text-zinc-500 hover:text-zinc-300 p-2 rounded-xl border border-zinc-800 bg-zinc-950/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            {/* MANUFACTURERS FORM */}
            {activeEntity === 'manufacturers' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Nome Oficial do Fabricante</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Whirlpool S.A."
                    value={mfgForm.name || ''}
                    onChange={e => setMfgForm({ ...mfgForm, name: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">CNPJ do Fabricante</label>
                  <input
                    type="text"
                    placeholder="Ex: 59.105.999/0003-48"
                    value={mfgForm.cnpj || ''}
                    onChange={e => setMfgForm({ ...mfgForm, cnpj: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Marcas Comerciais Associadas (Vírgulas)</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Brastemp, Consul, KitchenAid"
                    value={mfgForm.brands?.join(', ') || ''}
                    onChange={e => setMfgForm({ ...mfgForm, brands: e.target.value.split(',').map(s => s.trim()) })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </>
            )}

            {/* CATEGORIES FORM */}
            {activeEntity === 'categories' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Nome da Categoria</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Refrigerador Side-by-Side"
                    value={catForm.name || ''}
                    onChange={e => setCatForm({ ...catForm, name: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Descrição Comercial</label>
                  <input
                    type="text"
                    placeholder="Ex: Geladeiras duplex de grande porte com degelo automático Frost Free"
                    value={catForm.description || ''}
                    onChange={e => setCatForm({ ...catForm, description: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </>
            )}

            {/* MODELS FORM */}
            {activeEntity === 'models' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Marca / Fabricante</label>
                  <select
                    value={modelForm.brand || ''}
                    onChange={e => setModelForm({ ...modelForm, brand: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                    required
                  >
                    <option value="">-- Selecione --</option>
                    {techDb.manufacturers.map(m => m.brands.map(b => (
                      <option key={b} value={b}>{b}</option>
                    )))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Código Comercial do Modelo (Sem voltagem/cor)</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: BWH11A"
                    value={modelForm.model || ''}
                    onChange={e => setModelForm({ ...modelForm, model: e.target.value.toUpperCase() })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Categoria do Eletrodoméstico</label>
                  <select
                    value={modelForm.type || ''}
                    onChange={e => setModelForm({ ...modelForm, type: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                    required
                  >
                    <option value="">-- Selecione --</option>
                    {techDb.categories.map(c => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Descrição Curta</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Lavadora automática de roupas Ative de 11kg."
                    value={modelForm.description || ''}
                    onChange={e => setModelForm({ ...modelForm, description: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                {/* Spec sheets details */}
                <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-zinc-950/40 border border-zinc-850">
                  <div className="space-y-1.5">
                    <label className="block text-[9px] font-bold uppercase text-zinc-500">Tensão Nominal (V)</label>
                    <input type="text" placeholder="127V / 220V" value={modelForm.voltage || ''} onChange={e => setModelForm({ ...modelForm, voltage: e.target.value })} className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-white text-[11px]" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[9px] font-bold uppercase text-zinc-500">Potência (W)</label>
                    <input type="text" placeholder="800W" value={modelForm.power || ''} onChange={e => setModelForm({ ...modelForm, power: e.target.value })} className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-white text-[11px]" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[9px] font-bold uppercase text-zinc-500">Consumo Médio</label>
                    <input type="text" placeholder="0.32 kWh/ciclo" value={modelForm.consumption || ''} onChange={e => setModelForm({ ...modelForm, consumption: e.target.value })} className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-white text-[11px]" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[9px] font-bold uppercase text-zinc-500">Dimensões Físicas</label>
                    <input type="text" placeholder="102 x 62 x 69 cm" value={modelForm.dimensions || ''} onChange={e => setModelForm({ ...modelForm, dimensions: e.target.value })} className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-white text-[11px]" />
                  </div>
                </div>

                {/* Model RELATIONS! MULTI-CHIPS selection */}
                <div className="md:col-span-2 space-y-4 pt-4 border-t border-zinc-800">
                  <h6 className="text-[10px] font-black uppercase text-indigo-400 tracking-wider">Mapeamento de Relacionamentos Técnicos</h6>
                  
                  {/* Link Components */}
                  <div className="space-y-2">
                    <label className="block text-[10px] font-black text-zinc-400 uppercase">Vincular Componentes Eletrônicos ({modelForm.componentIds?.length || 0})</label>
                    <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-zinc-950/50 border border-zinc-850 max-h-[140px] overflow-y-auto">
                      {techDb.components.map(c => {
                        const isLinked = modelForm.componentIds?.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => toggleRelation('componentIds', c.id)}
                            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                              isLinked 
                                ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' 
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-300'
                            }`}
                          >
                            <span>{c.name}</span>
                            {isLinked && <Check className="w-3 h-3 text-indigo-400" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Link Parts */}
                  <div className="space-y-2">
                    <label className="block text-[10px] font-black text-zinc-400 uppercase">Vincular Peças de Reposição ({modelForm.partIds?.length || 0})</label>
                    <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-zinc-950/50 border border-zinc-850 max-h-[140px] overflow-y-auto">
                      {techDb.parts.map(p => {
                        const isLinked = modelForm.partIds?.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => toggleRelation('partIds', p.id)}
                            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                              isLinked 
                                ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' 
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-300'
                            }`}
                          >
                            <span>{p.name} ({p.code})</span>
                            {isLinked && <Check className="w-3 h-3 text-indigo-400" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Link Symptoms */}
                  <div className="space-y-2">
                    <label className="block text-[10px] font-black text-zinc-400 uppercase">Vincular Sintomas Recomendados ({modelForm.symptomIds?.length || 0})</label>
                    <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-zinc-950/50 border border-zinc-850 max-h-[140px] overflow-y-auto">
                      {techDb.symptoms.map(s => {
                        const isLinked = modelForm.symptomIds?.includes(s.id);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => toggleRelation('symptomIds', s.id)}
                            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                              isLinked 
                                ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' 
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-300'
                            }`}
                          >
                            <span>{s.name}</span>
                            {isLinked && <Check className="w-3 h-3 text-indigo-400" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Link Error codes */}
                  <div className="space-y-2">
                    <label className="block text-[10px] font-black text-zinc-400 uppercase">Vincular Alarmes / Códigos de Erro ({modelForm.errorCodeIds?.length || 0})</label>
                    <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-zinc-950/50 border border-zinc-850 max-h-[140px] overflow-y-auto">
                      {techDb.errorCodes.map(ec => {
                        const isLinked = modelForm.errorCodeIds?.includes(ec.id);
                        return (
                          <button
                            key={ec.id}
                            type="button"
                            onClick={() => toggleRelation('errorCodeIds', ec.id)}
                            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                              isLinked 
                                ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' 
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-300'
                            }`}
                          >
                            <span>Erro: {ec.code} - {ec.name}</span>
                            {isLinked && <Check className="w-3 h-3 text-indigo-400" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* COMPONENTS FORM */}
            {activeEntity === 'components' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Nome do Componente</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: LNK306PN"
                    value={compForm.name || ''}
                    onChange={e => setCompForm({ ...compForm, name: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Tipo de Componente</label>
                  <select
                    value={compForm.type || ''}
                    onChange={e => setCompForm({ ...compForm, type: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                    required
                  >
                    <option value="CI">Circuito Integrado (CI)</option>
                    <option value="MOSFET">MOSFET de Potência</option>
                    <option value="PWM">Modulador PWM</option>
                    <option value="Sensor">Sensor de Temperatura / Umidade</option>
                    <option value="Cristal">Cristal Oscilador</option>
                    <option value="Revezador">Relé de Chaveamento</option>
                    <option value="Conector">Conector do Painel</option>
                    <option value="Outros">Outros Componentes</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Localização na Placa/Equipamento</label>
                  <input
                    type="text"
                    placeholder="Ex: Posição U1, próximo ao transformador chopper da fonte"
                    value={compForm.location || ''}
                    onChange={e => setCompForm({ ...compForm, location: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Função Prática</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Chaveamento de potência e modulação de pulso da fonte chaveada."
                    value={compForm.function || ''}
                    onChange={e => setCompForm({ ...compForm, function: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Como Testar (Passo a Passo de Diagnóstico)</label>
                  <textarea
                    rows={2}
                    placeholder="Ex: Com multímetro na escala de diodo, medir o dreno e source. Não deve bipar. Medir pinos de feedback..."
                    value={compForm.howToTest || ''}
                    onChange={e => setCompForm({ ...compForm, howToTest: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Valores Esperados / Grandezas Físicas</label>
                  <input
                    type="text"
                    placeholder="Ex: Resistência de 10kΩ a 25°C, queda de diodo de 0.5V0"
                    value={compForm.expectedValues || ''}
                    onChange={e => setCompForm({ ...compForm, expectedValues: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Datasheet Oficial (URL)</label>
                  <input
                    type="url"
                    placeholder="Ex: https://www.power.com/datasheet.pdf"
                    value={compForm.datasheet || ''}
                    onChange={e => setCompForm({ ...compForm, datasheet: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Principais Defeitos Associados</label>
                  <input
                    type="text"
                    placeholder="Ex: Curto-circuito interno, fuga de corrente, rompimento de encapsulamento"
                    value={compForm.mainDefects || ''}
                    onChange={e => setCompForm({ ...compForm, mainDefects: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Sintomas Relacionados</label>
                  <input
                    type="text"
                    placeholder="Ex: Placa totalmente apaga, não inicia, erro de sensor de temperatura"
                    value={compForm.relatedSymptoms || ''}
                    onChange={e => setCompForm({ ...compForm, relatedSymptoms: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Descrição Física & Notas Técnicas</label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Ex: Encapsulamento DIP-7, com pino ausente. Suporta correntes de dreno de até 360mA."
                    value={compForm.description || ''}
                    onChange={e => setCompForm({ ...compForm, description: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>

                {/* Link Related Parts */}
                <div className="md:col-span-2 space-y-2 pt-2">
                  <label className="block text-[10px] font-black text-zinc-400 uppercase">Vincular Peças Relacionadas ({compForm.partIds?.length || 0})</label>
                  <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-zinc-950/50 border border-zinc-850 max-h-[140px] overflow-y-auto">
                    {techDb.parts.map(p => {
                      const isLinked = compForm.partIds?.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleRelation('partIds', p.id)}
                          className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                            isLinked 
                              ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' 
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-300'
                          }`}
                        >
                          <span>{p.name} ({p.code})</span>
                          {isLinked && <Check className="w-3 h-3 text-indigo-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* PARTS FORM */}
            {activeEntity === 'parts' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Código do Fabricante (Original)</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: W10531315"
                    value={partForm.code || ''}
                    onChange={e => setPartForm({ ...partForm, code: e.target.value.toUpperCase() })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Código Interno da Assistência</label>
                  <input
                    type="text"
                    placeholder="Ex: PEC-BRA-4391"
                    value={partForm.internalCode || ''}
                    onChange={e => setPartForm({ ...partForm, internalCode: e.target.value.toUpperCase() })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Nome da Peça de Reposição</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Eletrobomba de dreno de água"
                    value={partForm.name || ''}
                    onChange={e => setPartForm({ ...partForm, name: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Fabricante / Marca da Peça</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Brastemp"
                    value={partForm.brand || ''}
                    onChange={e => setPartForm({ ...partForm, brand: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Categoria da Peça</label>
                  <input
                    type="text"
                    placeholder="Ex: Hidráulica, Placas, Transmissão, Sensores"
                    value={partForm.category || ''}
                    onChange={e => setPartForm({ ...partForm, category: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Local de Aplicação</label>
                  <input
                    type="text"
                    placeholder="Ex: Base inferior traseira esquerda"
                    value={partForm.application || ''}
                    onChange={e => setPartForm({ ...partForm, application: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Preço Estimado de Mercado (BRL)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="45.00"
                    value={partForm.marketPrice || ''}
                    onChange={e => setPartForm({ ...partForm, marketPrice: parseFloat(e.target.value) })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Imagem da Peça (URL)</label>
                  <input
                    type="text"
                    placeholder="Ex: https://link-da-imagem.com/peca.jpg"
                    value={partForm.image || ''}
                    onChange={e => setPartForm({ ...partForm, image: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Similaridades / Códigos Equivalentes</label>
                  <input
                    type="text"
                    placeholder="Ex: W10531315, CP3512, Askoll M231"
                    value={partForm.similarities || ''}
                    onChange={e => setPartForm({ ...partForm, similarities: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Substituições Equivalentes (Compatíveis)</label>
                  <input
                    type="text"
                    placeholder="Ex: Substituir por bomba Askoll Universal de 3 parafusos"
                    value={partForm.substitutions || ''}
                    onChange={e => setPartForm({ ...partForm, substitutions: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Observações Técnicas Importantes</label>
                  <textarea
                    rows={2}
                    placeholder="Ex: Atenção ao sentido de encaixe da fiação e ao anel o-ring de vedação interna."
                    value={partForm.technicalNotes || ''}
                    onChange={e => setPartForm({ ...partForm, technicalNotes: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Descrição Técnica e Compatibilidade Detalhada</label>
                  <textarea
                    rows={2}
                    placeholder="Ex: Utilizada em toda a linha de lavadoras automáticas Brastemp Consul de 10kg a 15kg fabricadas após 2018."
                    value={partForm.description || ''}
                    onChange={e => setPartForm({ ...partForm, description: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
              </>
            )}

            {/* PROCEDURES FORM */}
            {activeEntity === 'procedures' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Título do Roteiro de Serviço</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Troca de Retentor e Tubo Brastemp Ative!"
                    value={procForm.title || ''}
                    onChange={e => setProcForm({ ...procForm, title: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Tipo de Roteiro</label>
                  <select
                    value={procForm.type || ''}
                    onChange={e => setProcForm({ ...procForm, type: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                    required
                  >
                    <option value="disassembly">Desmontagem</option>
                    <option value="electrical">Análise Elétrica</option>
                    <option value="mechanical">Análise Mecânica</option>
                    <option value="electronic">Análise de Placas/Sensores</option>
                    <option value="calibration">Calibração e Parâmetros</option>
                  </select>
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Conteúdo do Procedimento (Passo-a-passo Markdown)</label>
                  <textarea
                    rows={6}
                    required
                    placeholder="Ex: ### Etapa 1...\n1. Use a chave canhão...\n2. Retire o agitador sacando com cuidado."
                    value={procForm.content || ''}
                    onChange={e => setProcForm({ ...procForm, content: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white font-mono text-[11px]"
                  />
                </div>
              </>
            )}

            {/* SYMPTOMS FORM */}
            {activeEntity === 'symptoms' && (
              <>
                <div className="space-y-1.5 md:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Sintoma Relatado pelo Cliente/Painel</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Máquina transborda e derrama água por toda a lavanderia"
                    value={symptomForm.name || ''}
                    onChange={e => setSymptomForm({ ...symptomForm, name: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Comportamento Técnico Observado</label>
                  <textarea
                    rows={2}
                    placeholder="Ex: As válvulas de entrada de água permanecem energizadas ininterruptamente mesmo atingindo o nível selecionado."
                    value={symptomForm.description || ''}
                    onChange={e => setSymptomForm({ ...symptomForm, description: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>

                {/* Relation to Defects */}
                <div className="md:col-span-2 space-y-2">
                  <label className="block text-[10px] font-black uppercase text-zinc-400">Vincular Possíveis Defeitos Causadores ({symptomForm.defectIds?.length || 0})</label>
                  <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-zinc-950/50 border border-zinc-850">
                    {techDb.defects.map(d => {
                      const isLinked = symptomForm.defectIds?.includes(d.id);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => toggleRelation('defectIds', d.id)}
                          className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                            isLinked 
                              ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' 
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-300'
                          }`}
                        >
                          <span>{d.name}</span>
                          {isLinked && <Check className="w-3 h-3 text-indigo-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* DEFECTS FORM */}
            {activeEntity === 'defects' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Defeito Identificado</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Sensor de degelo NTC de 10kΩ em curto-circuito"
                    value={defectForm.name || ''}
                    onChange={e => setDefectForm({ ...defectForm, name: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Causa Raiz Operacional</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Umidade quebra o encapsulamento plástico do termistor gerando curto."
                    value={defectForm.probableCause || ''}
                    onChange={e => setDefectForm({ ...defectForm, probableCause: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>

                {/* Relations solutionIds and partIds */}
                <div className="md:col-span-2 space-y-4 pt-2">
                  {/* Solutions */}
                  <div className="space-y-2">
                    <label className="block text-[10px] font-black uppercase text-zinc-400">Vincular Soluções Recomendadas ({defectForm.solutionIds?.length || 0})</label>
                    <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-zinc-950/50 border border-zinc-850">
                      {techDb.solutions.map(s => {
                        const isLinked = defectForm.solutionIds?.includes(s.id);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => toggleRelation('solutionIds', s.id)}
                            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                              isLinked 
                                ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' 
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-300'
                            }`}
                          >
                            <span>{s.name}</span>
                            {isLinked && <Check className="w-3 h-3 text-indigo-400" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Parts */}
                  <div className="space-y-2">
                    <label className="block text-[10px] font-black uppercase text-zinc-400">Vincular Peças de Reposição Usadas ({defectForm.partIds?.length || 0})</label>
                    <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-zinc-950/50 border border-zinc-850">
                      {techDb.parts.map(p => {
                        const isLinked = defectForm.partIds?.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => toggleRelation('partIds', p.id)}
                            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                              isLinked 
                                ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' 
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-300'
                            }`}
                          >
                            <span>{p.name} ({p.code})</span>
                            {isLinked && <Check className="w-3 h-3 text-indigo-400" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* SOLUTIONS FORM */}
            {activeEntity === 'solutions' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Nome Prático da Solução</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Troca completa do retentor interno"
                    value={solForm.name || ''}
                    onChange={e => setSolForm({ ...solForm, name: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Procedimento Detalhado</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Remover mecânica central e prensar o retentor com ferramenta especial."
                    value={solForm.description || ''}
                    onChange={e => setSolForm({ ...solForm, description: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>

                {/* Relations procedureIds and toolIds */}
                <div className="md:col-span-2 space-y-4 pt-2">
                  {/* Procedures */}
                  <div className="space-y-2">
                    <label className="block text-[10px] font-black uppercase text-zinc-400">Vincular Roteiros de Execução ({solForm.procedureIds?.length || 0})</label>
                    <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-zinc-950/50 border border-zinc-850">
                      {techDb.procedures.map(p => {
                        const isLinked = solForm.procedureIds?.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => toggleRelation('procedureIds', p.id)}
                            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                              isLinked 
                                ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' 
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-300'
                            }`}
                          >
                            <span>{p.title}</span>
                            {isLinked && <Check className="w-3 h-3 text-indigo-400" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tools */}
                  <div className="space-y-2">
                    <label className="block text-[10px] font-black uppercase text-zinc-400">Vincular Ferramentas Necessárias ({solForm.toolIds?.length || 0})</label>
                    <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-zinc-950/50 border border-zinc-850">
                      {techDb.tools.map(t => {
                        const isLinked = solForm.toolIds?.includes(t.id);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleRelation('toolIds', t.id)}
                            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                              isLinked 
                                ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' 
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-300'
                            }`}
                          >
                            <span>{t.name}</span>
                            {isLinked && <Check className="w-3 h-3 text-indigo-400" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* ERROR CODES FORM */}
            {activeEntity === 'errorCodes' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Código de Alarme / Código de Erro</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: F1"
                    value={errorForm.code || ''}
                    onChange={e => setErrorForm({ ...errorForm, code: e.target.value.toUpperCase() })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Nome Oficial do Alarme</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Falha de pressostato eletrônico linear"
                    value={errorForm.name || ''}
                    onChange={e => setErrorForm({ ...errorForm, name: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Linha de Rastreamento (Trace PCB)</label>
                  <select
                    value={errorForm.relatedTrace || ''}
                    onChange={e => setErrorForm({ ...errorForm, relatedTrace: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                    required
                  >
                    <option value="">-- Selecione o Circuito --</option>
                    <option value="Alimentação AC">Alimentação AC</option>
                    <option value="Fonte Principal">Fonte Principal</option>
                    <option value="Linha do Motor">Linha do Motor</option>
                    <option value="Linha da Bomba">Linha da Bomba</option>
                    <option value="Linha da Resistência">Linha da Resistência</option>
                    <option value="Linha da Trava">Linha da Trava</option>
                    <option value="Linha dos Sensores">Linha dos Sensores</option>
                    <option value="Linha de Comunicação">Linha de Comunicação</option>
                    <option value="Circuitos de Proteção">Circuitos de Proteção</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Descrição Detalhada do Código</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: A placa não detecta resposta de frequência entre 10Hz e 40Hz no conector CN3."
                    value={errorForm.description || ''}
                    onChange={e => setErrorForm({ ...errorForm, description: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Causa Provável e Guia de Reparo Rápido</label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Ex: Mangueira do pressostato linear furada ou fiação dos conectores com oxidação."
                    value={errorForm.probableCause || ''}
                    onChange={e => setErrorForm({ ...errorForm, probableCause: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
              </>
            )}

            {/* TOOLS FORM */}
            {activeEntity === 'tools' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Nome da Ferramenta Especial</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Saca-Cesto Especial Whirlpool"
                    value={toolForm.name || ''}
                    onChange={e => setToolForm({ ...toolForm, name: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Especificações / Descrição de Uso</label>
                  <input
                    type="text"
                    placeholder="Ex: Garante a extração segura do cesto de inox sem ovalizar as buchas do tanque."
                    value={toolForm.description || ''}
                    onChange={e => setToolForm({ ...toolForm, description: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
              </>
            )}

            {/* DOCUMENTATIONS FORM */}
            {activeEntity === 'documentations' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Título do Documento</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Manual de Serviço de Fábrica Brastemp Ative!"
                    value={docForm.title || ''}
                    onChange={e => setDocForm({ ...docForm, title: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Tipo de Documento</label>
                  <select
                    value={docForm.type || ''}
                    onChange={e => setDocForm({ ...docForm, type: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                    required
                  >
                    <option value="Manual de Serviço">Manual de Serviço</option>
                    <option value="Manual Técnico">Manual Técnico</option>
                    <option value="Boletim Técnico">Boletim Técnico</option>
                    <option value="Esquema Elétrico">Esquema Elétrico</option>
                    <option value="Manual do Usuário">Manual do Usuário</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Link de Download / Visualização (URL)</label>
                  <input
                    type="url"
                    placeholder="Ex: https://fabricante.com/downloads/manual.pdf"
                    value={docForm.link || ''}
                    onChange={e => setDocForm({ ...docForm, link: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-zinc-400">Descrição Curta</label>
                  <input
                    type="text"
                    placeholder="Ex: Esquemas elétricos, guias de testes de bancada oficiais Whirlpool."
                    value={docForm.description || ''}
                    onChange={e => setDocForm({ ...docForm, description: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-white focus:outline-none"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-5 border-t border-zinc-800">
            <button
              type="button"
              onClick={handleResetForm}
              className="bg-zinc-850 hover:bg-zinc-800 text-zinc-300 text-xs font-black uppercase px-5 py-3 rounded-xl transition-all cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase px-6 py-3 rounded-xl transition-all cursor-pointer shadow-lg active:scale-95 flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>Salvar Alterações</span>
            </button>
          </div>
        </form>
      ) : (
        /* List with filters */
        <div className="space-y-4">
          <div className="relative">
            <input
              type="text"
              placeholder={`Pesquisar nos registros de ${entityMetadata[activeEntity].label}...`}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl pl-10 pr-4 py-3.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <Plus className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          </div>

          {currentList.length === 0 ? (
            <div className="p-12 border border-dashed border-zinc-800 rounded-3xl text-center space-y-2">
              <Database className="w-8 h-8 text-zinc-600 mx-auto" />
              <div>
                <h5 className="text-xs font-bold text-zinc-300">Nenhum registro localizado</h5>
                <p className="text-[11px] text-zinc-500 mt-1">Nenhum dado cadastrado para esta pesquisa técnica relacional.</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {currentList.map(item => (
                <div
                  key={item.id}
                  className="bg-zinc-900/40 border border-zinc-800/80 p-5 rounded-2xl hover:border-zinc-700 transition-all flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] bg-indigo-950 border border-indigo-900 text-indigo-400 font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wider font-mono">
                        {item.brand || item.type || item.code || activeEntity.substring(0, 4).toUpperCase()}
                      </span>
                      <span className="text-[9px] text-zinc-500 font-bold">{item.id.substring(0, 10)}</span>
                    </div>

                    <div>
                      <h5 className="text-xs font-black text-white">{item.name || item.title || item.model || 'Registro Relacional'}</h5>
                      <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                        {item.description || item.content || item.probableCause || item.function || 'Sem detalhes cadastrados.'}
                      </p>
                    </div>

                    {/* Show linked entities count */}
                    {activeEntity === 'models' && (
                      <div className="flex flex-wrap gap-1.5 pt-2 text-[8px] text-zinc-500 border-t border-zinc-850">
                        <span className="bg-zinc-950/40 px-2 py-0.5 rounded border border-zinc-850">Componentes: <strong>{item.componentIds?.length || 0}</strong></span>
                        <span className="bg-zinc-950/40 px-2 py-0.5 rounded border border-zinc-850">Peças: <strong>{item.partIds?.length || 0}</strong></span>
                        <span className="bg-zinc-950/40 px-2 py-0.5 rounded border border-zinc-850">Erros: <strong>{item.errorCodeIds?.length || 0}</strong></span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-zinc-850">
                    {(activeEntity === 'components' || activeEntity === 'parts') && (
                      <button
                        type="button"
                        onClick={() => setSelectedExplorerItem({ entity: activeEntity, item })}
                        className="flex-1 bg-indigo-950/40 hover:bg-indigo-900/40 border border-indigo-500/30 text-indigo-300 text-[10px] font-bold py-2 rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer"
                        title="Abrir Fluxo Inteligente e Diagnóstico Visual"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Explorar</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(activeEntity, item)}
                      className={`flex-1 bg-zinc-800 hover:bg-zinc-750 text-zinc-200 text-[10px] font-bold py-2 rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer ${
                        (activeEntity === 'components' || activeEntity === 'parts') ? 'max-w-[75px]' : ''
                      }`}
                    >
                      <Edit className="w-3 h-3" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(activeEntity, item.id)}
                      className="bg-red-950/30 hover:bg-red-900/30 border border-red-900/30 text-red-400 p-2 rounded-xl transition-all cursor-pointer"
                      title="Excluir Registro"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Relational Explorer Modal with Intelligent Flow & Visual Diagnostics */}
      {selectedExplorerItem && (
        <RelationalExplorerModal
          entity={selectedExplorerItem.entity}
          item={selectedExplorerItem.item}
          techDb={techDb}
          onClose={() => setSelectedExplorerItem(null)}
          onShowNotification={onShowNotification}
        />
      )}
    </div>
  );
}
