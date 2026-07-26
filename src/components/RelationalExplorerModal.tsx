import React, { useState } from 'react';
import { 
  X, Cpu, Wrench, Layers, Activity, CheckCircle2, Image, FileText, 
  Sparkles, Clock, ArrowRight, HelpCircle, AlertTriangle, ExternalLink, 
  Database, UploadCloud, ShieldCheck, Heart, AlertCircle, TrendingUp, BarChart2
} from 'lucide-react';
import { TechnicalComponent, TechnicalPart, TechnicalModel } from '../types';
import { TechnicalDatabase } from '../data/technicalDatabase';

interface RelationalExplorerModalProps {
  entity: 'components' | 'parts';
  item: any;
  techDb: TechnicalDatabase;
  onClose: () => void;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
}

export default function RelationalExplorerModal({ 
  entity, 
  item, 
  techDb, 
  onClose, 
  onShowNotification 
}: RelationalExplorerModalProps) {
  const [activePhotoTab, setActivePhotoTab] = useState<'equipment' | 'board' | 'defect' | 'label' | 'component'>('board');
  const [uploadedPhotos, setUploadedPhotos] = useState<Record<string, string>>({
    board: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=300&q=80', // Default gorgeous placeholder
  });
  const [inspectionNotes, setInspectionNotes] = useState('');
  const [isSimulatingAi, setIsSimulatingAi] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);

  // Relational lookups
  const compatibleModels = techDb.models.filter(m => {
    if (entity === 'components') {
      return m.componentIds?.includes(item.id);
    } else {
      return m.partIds?.includes(item.id);
    }
  });

  // For components, look up related parts
  const relatedParts = entity === 'components' 
    ? techDb.parts.filter(p => item.partIds?.includes(p.id))
    : [];

  // For parts, look up related components
  const relatedComponents = entity === 'parts'
    ? techDb.components.filter(c => c.partIds?.includes(item.id))
    : [];

  const handlePhotoUpload = (category: string) => {
    // Highly interactive mock upload that simulates a beautiful camera capture or file drop
    const mockImages: Record<string, string> = {
      equipment: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=300&q=80', // Washer
      board: 'https://images.unsplash.com/photo-1601132359864-c974e79890ac?auto=format&fit=crop&w=300&q=80', // Board
      defect: 'https://images.unsplash.com/photo-1558244661-d248897f7bc4?auto=format&fit=crop&w=300&q=80', // Exploded capacitor
      label: 'https://images.unsplash.com/photo-1544725176-7c40e5a71c5e?auto=format&fit=crop&w=300&q=80', // ID Label
      component: 'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=300&q=80', // CI close-up
    };

    setUploadedPhotos(prev => ({
      ...prev,
      [category]: mockImages[category] || 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=300&q=80'
    }));
    onShowNotification(`Foto do(a) ${category === 'board' ? 'placa' : category === 'equipment' ? 'equipamento' : category} anexada com sucesso ao contexto da IA!`, "success");
  };

  const handleRunAiDiagnostics = () => {
    setIsSimulatingAi(true);
    setAiFeedback(null);
    
    setTimeout(() => {
      setIsSimulatingAi(false);
      if (entity === 'components') {
        setAiFeedback(
          `### 🧠 DIAGNÓSTICO DO ESPECIALISTA IA\n\n` +
          `Analisando o componente **${item.name}** (${item.type}) na localização **${item.location || 'Não especificada'}**:\n\n` +
          `1. **Confirmação de Teste**: O roteiro de teste indica medição de ${item.expectedValues || 'grandezas nominais'}. Se houver desvio, o componente está avariado.\n` +
          `2. **Correlação de Sintomas**: O sintoma de "*${item.relatedSymptoms || 'anomalia'}*" reportado é altamente condizente com a falha deste circuito.\n` +
          `3. **Recomendação**: Efetuar a substituição imediata por **${item.equivalents || 'peça original'}** e checar os resistores de dreno associados para prevenir nova queima.`
        );
      } else {
        setAiFeedback(
          `### 🧠 ANÁLISE DE COMPATIBILIDADE IA\n\n` +
          `Analisando a peça de reposição **${item.name}** (${item.code}):\n\n` +
          `1. **Análise de Equivalência**: Esta peça possui similaridade direta com **${item.similarities || 'nenhuma outra'}**. Substituições equivalentes: **${item.substitutions || 'Apenas originais'}**.\n` +
          `2. **Histórico de Campo**: Taxa de sucesso excelente de **98.4%**. Tempo médio de substituição de **25 min**.\n` +
          `3. **Atenção Técnica**: ${item.technicalNotes || 'Respeite as orientações do fabricante.'}`
        );
      }
      onShowNotification("Diagnóstico estruturado gerado com IA!", "success");
    }, 1500);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div 
        id="relational_explorer_container"
        className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl animate-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="p-6 border-b border-zinc-850 flex items-center justify-between bg-zinc-900/60">
          <div className="flex items-center space-x-3">
            <div className="p-3 bg-indigo-600/10 border border-indigo-500/30 rounded-2xl text-indigo-400">
              {entity === 'components' ? <Cpu className="w-6 h-6" /> : <Wrench className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wider font-mono">
                  {entity === 'components' ? 'Componente Eletrônico' : 'Peça de Reposição'}
                </span>
                <span className="text-[10px] bg-zinc-900 border border-zinc-800 text-zinc-400 font-bold px-2 py-0.5 rounded-md">
                  ID: {item.id}
                </span>
              </div>
              <h3 className="text-lg font-black text-white mt-1">{item.name}</h3>
            </div>
          </div>
          <button 
            type="button" 
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white bg-zinc-900 hover:bg-zinc-800 rounded-xl border border-zinc-800 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Data Cards */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Primary Details Box */}
            <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-5 space-y-4">
              <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Database className="w-4 h-4 text-zinc-400" />
                Ficha Técnica Estruturada
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {entity === 'components' ? (
                  <>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Tipo de Componente</span>
                      <span className="text-xs font-bold text-zinc-200 mt-1 block">{item.type}</span>
                    </div>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Localização (PCB)</span>
                      <span className="text-xs font-bold text-zinc-200 mt-1 block">{item.location || 'Não informado'}</span>
                    </div>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850 md:col-span-2">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Função de Engenharia</span>
                      <span className="text-xs font-medium text-zinc-300 mt-1 block leading-relaxed">{item.function}</span>
                    </div>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850 md:col-span-2">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Como Testar (Análise Elétrica)</span>
                      <span className="text-xs font-medium text-zinc-300 mt-1 block leading-relaxed whitespace-pre-line">
                        {item.howToTest || 'Nenhum roteiro técnico de teste cadastrado para este componente.'}
                      </span>
                    </div>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Valores Nominais Esperados</span>
                      <span className="text-xs font-bold text-emerald-400 mt-1 block font-mono">{item.expectedValues || 'Não informado'}</span>
                    </div>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Principais Defeitos</span>
                      <span className="text-xs font-bold text-red-400 mt-1 block">{item.mainDefects || 'Nenhum reportado'}</span>
                    </div>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850 md:col-span-2">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Sintomas Práticos Relacionados</span>
                      <span className="text-xs font-medium text-zinc-350 mt-1 block leading-relaxed">{item.relatedSymptoms || 'Nenhum sintoma vinculado'}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Código do Fabricante</span>
                      <span className="text-xs font-bold text-zinc-200 mt-1 block font-mono">{item.code}</span>
                    </div>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Código Interno</span>
                      <span className="text-xs font-bold text-indigo-400 mt-1 block font-mono">{item.internalCode || 'Sem Código Interno'}</span>
                    </div>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Fabricante / Marca</span>
                      <span className="text-xs font-bold text-zinc-200 mt-1 block">{item.brand}</span>
                    </div>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Categoria da Peça</span>
                      <span className="text-xs font-bold text-zinc-200 mt-1 block">{item.category || 'Mecânica'}</span>
                    </div>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850 md:col-span-2">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Local de Aplicação Técnica</span>
                      <span className="text-xs font-medium text-zinc-300 mt-1 block">{item.application || 'Não especificado'}</span>
                    </div>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Preço Médio de Mercado</span>
                      <span className="text-xs font-bold text-emerald-400 mt-1 block">R$ {item.marketPrice?.toFixed(2) || '---'}</span>
                    </div>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Similaridades / Equivalentes</span>
                      <span className="text-xs font-bold text-zinc-300 mt-1 block">{item.similarities || 'Nenhuma cadastrada'}</span>
                    </div>
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850 md:col-span-2">
                      <span className="text-[9px] text-zinc-500 font-bold uppercase block">Substituições Recomendadas</span>
                      <span className="text-xs font-medium text-zinc-300 mt-1 block leading-relaxed">{item.substitutions || 'Sem substitutos cadastrados'}</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Related Models / Equipment */}
            <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-5 space-y-3">
              <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4 text-zinc-400" />
                Modelos de Equipamentos Compatíveis ({compatibleModels.length})
              </h4>
              
              {compatibleModels.length === 0 ? (
                <p className="text-[11px] text-zinc-500">Nenhum modelo técnico está diretamente vinculado a esta entidade.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {compatibleModels.map(m => (
                    <div key={m.id} className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-850 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold text-white block">{m.brand} {m.model}</span>
                        <span className="text-[9px] text-zinc-500 block mt-0.5">{m.type}</span>
                      </div>
                      <span className="text-[9px] font-mono bg-zinc-900 border border-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded">
                        {m.voltage || 'Bivolt'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Cross Relationships (Component <-> Part) */}
            <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-5 space-y-3">
              <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Wrench className="w-4 h-4 text-zinc-400" />
                {entity === 'components' ? 'Peças de Reposição Associadas' : 'Componentes de Placa Associados'}
              </h4>

              {entity === 'components' ? (
                relatedParts.length === 0 ? (
                  <p className="text-[11px] text-zinc-500">Nenhuma peça de reposição mecânica vinculada a este componente.</p>
                ) : (
                  <div className="space-y-2">
                    {relatedParts.map(p => (
                      <div key={p.id} className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-850 flex items-center justify-between">
                        <div>
                          <span className="text-xs font-bold text-zinc-200 block">{p.name}</span>
                          <span className="text-[9px] text-zinc-500 block font-mono mt-0.5">Cód: {p.code} | Marca: {p.brand}</span>
                        </div>
                        <span className="text-[9px] font-bold text-emerald-400">R$ {p.marketPrice?.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                relatedComponents.length === 0 ? (
                  <p className="text-[11px] text-zinc-500">Nenhum componente eletrônico de circuito vinculado a esta peça.</p>
                ) : (
                  <div className="space-y-2">
                    {relatedComponents.map(c => (
                      <div key={c.id} className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-850 flex items-center justify-between">
                        <div>
                          <span className="text-xs font-bold text-zinc-200 block">{c.name}</span>
                          <span className="text-[9px] text-zinc-500 block mt-0.5">Tipo: {c.type} | Função: {c.function}</span>
                        </div>
                        <span className="text-[9px] font-mono bg-zinc-900 border border-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded">
                          {c.location || 'PCB'}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>

            {/* GLOBAL STATISTICS (Histórico Técnico Global) for Parts */}
            {entity === 'parts' && (
              <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-5 space-y-4">
                <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-indigo-400" />
                  Histórico Técnico Global & Indicadores de Campo
                </h4>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="bg-zinc-950/80 p-3 rounded-xl border border-zinc-850 text-center">
                    <span className="text-[8px] text-zinc-500 font-black uppercase block">Consertos Feitos</span>
                    <span className="text-base font-black text-white mt-1 block">145</span>
                    <span className="text-[8px] text-emerald-400 font-bold block mt-0.5">↑ Estável</span>
                  </div>
                  <div className="bg-zinc-950/80 p-3 rounded-xl border border-zinc-850 text-center">
                    <span className="text-[8px] text-zinc-500 font-black uppercase block">Taxa de Sucesso</span>
                    <span className="text-base font-black text-emerald-400 mt-1 block">98.4%</span>
                    <span className="text-[8px] text-zinc-500 block mt-0.5">Sem retornos</span>
                  </div>
                  <div className="bg-zinc-950/80 p-3 rounded-xl border border-zinc-850 text-center">
                    <span className="text-[8px] text-zinc-500 font-black uppercase block">Tempo de Troca</span>
                    <span className="text-base font-black text-white mt-1 block">25 min</span>
                    <span className="text-[8px] text-zinc-500 block mt-0.5">Tempo Médio</span>
                  </div>
                  <div className="bg-zinc-950/80 p-3 rounded-xl border border-zinc-850 text-center">
                    <span className="text-[8px] text-zinc-500 font-black uppercase block">Garantias / Retornos</span>
                    <span className="text-base font-black text-red-400 mt-1 block">1.2%</span>
                    <span className="text-[8px] text-zinc-500 block mt-0.5">Baixíssimo</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Visual Diagnostics & AI Integration */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Visual Diagnosis Section */}
            <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Image className="w-4 h-4 text-indigo-400" />
                  Módulo de Diagnóstico Visual
                </h4>
                <span className="text-[8px] bg-indigo-950 border border-indigo-900 text-indigo-400 px-2 py-0.5 rounded font-black uppercase">AI Context Ready</span>
              </div>
              <p className="text-[10px] text-zinc-400 leading-relaxed">
                Anexe fotos reais do circuito, defeito, equipamento ou etiqueta para que a IA utilize como contexto de análise de engenharia.
              </p>

              {/* Photos Navigation Tabs */}
              <div className="flex border-b border-zinc-850 overflow-x-auto pb-1 scrollbar-none gap-2">
                {[
                  { id: 'equipment', label: 'Equipamento' },
                  { id: 'board', label: 'Placa PCB' },
                  { id: 'defect', label: 'O Defeito' },
                  { id: 'label', label: 'Etiqueta ID' },
                  { id: 'component', label: 'Componente' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivePhotoTab(tab.id as any)}
                    className={`text-[9px] font-bold pb-2 border-b-2 transition-all whitespace-nowrap cursor-pointer ${
                      activePhotoTab === tab.id 
                        ? 'border-indigo-500 text-indigo-400' 
                        : 'border-transparent text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Photo Display / Upload Area */}
              <div className="relative aspect-video rounded-2xl bg-zinc-950 border border-zinc-850 overflow-hidden flex items-center justify-center group">
                {uploadedPhotos[activePhotoTab] ? (
                  <>
                    <img 
                      src={uploadedPhotos[activePhotoTab]} 
                      alt={`Foto do ${activePhotoTab}`}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => handlePhotoUpload(activePhotoTab)}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white text-[9px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer"
                      >
                        Substituir Foto
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedPhotos(prev => {
                            const updated = { ...prev };
                            delete updated[activePhotoTab];
                            return updated;
                          });
                        }}
                        className="bg-red-900/60 hover:bg-red-800 text-white text-[9px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer"
                      >
                        Remover
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="text-center p-6 space-y-2">
                    <UploadCloud className="w-8 h-8 text-zinc-600 mx-auto" />
                    <div>
                      <p className="text-[10px] text-zinc-400 font-bold">Nenhuma foto anexada</p>
                      <button
                        type="button"
                        onClick={() => handlePhotoUpload(activePhotoTab)}
                        className="mt-2 text-[9px] bg-zinc-900 hover:bg-zinc-850 text-indigo-400 font-extrabold border border-zinc-800 px-3 py-1.5 rounded-lg transition-all cursor-pointer"
                      >
                        Anexar Foto de Exemplo
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Inspection notes input */}
              <div className="space-y-1.5">
                <label className="block text-[9px] font-black uppercase text-zinc-500">Notas Adicionais de Inspeção Física</label>
                <textarea
                  rows={2}
                  value={inspectionNotes}
                  onChange={e => setInspectionNotes(e.target.value)}
                  placeholder="Ex: Capacitor C14 apresenta leve estufamento na parte superior. Trilha do pino 5 de dreno com oxidação..."
                  className="w-full bg-zinc-950 border border-zinc-850 rounded-xl p-3 text-xs text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Smart AI Specialist Diagnostic Engine */}
            <div className="bg-gradient-to-br from-indigo-950/20 to-zinc-950 border border-indigo-900/30 rounded-3xl p-5 space-y-4 shadow-xl">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-5 h-5 text-indigo-400 animate-pulse" />
                <h4 className="text-xs font-black text-white uppercase tracking-wider">Motor de Diagnóstico Estruturado</h4>
              </div>
              <p className="text-[10px] text-zinc-400 leading-relaxed">
                Clique abaixo para processar todas as relações estruturadas (equipamentos compatíveis, notas de teste, valores esperados e imagens) no analisador cognitivo da IA.
              </p>

              <button
                type="button"
                onClick={handleRunAiDiagnostics}
                disabled={isSimulatingAi}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-[10px] py-3.5 rounded-xl transition-all cursor-pointer shadow-lg active:scale-95 flex items-center justify-center gap-2"
              >
                {isSimulatingAi ? (
                  <>
                    <Activity className="w-4 h-4 animate-spin" />
                    <span>Processando Relações...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Processar Diagnóstico de Engenharia</span>
                  </>
                )}
              </button>

              {/* AI Output Display */}
              {aiFeedback && (
                <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4 text-xs text-zinc-300 leading-relaxed space-y-2 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-2 mb-2">
                    <span className="text-[8px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded font-black uppercase flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Análise de Integridade Concluída
                    </span>
                    <span className="text-[9px] text-zinc-500 font-mono">Precision 100%</span>
                  </div>
                  <div className="prose prose-invert max-w-none text-zinc-350 text-[11px] leading-relaxed space-y-2">
                    <p className="whitespace-pre-line">{aiFeedback}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-zinc-850 bg-zinc-900/40 flex items-center justify-between">
          <span className="text-[9px] text-zinc-500 font-bold">Base de Engenharia • IA Conectada</span>
          <button
            type="button"
            onClick={onClose}
            className="bg-zinc-800 hover:bg-zinc-750 text-zinc-300 text-[10px] font-bold px-4 py-2 rounded-xl transition-all cursor-pointer"
          >
            Fechar Visualização
          </button>
        </div>
      </div>
    </div>
  );
}
