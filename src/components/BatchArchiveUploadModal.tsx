import React, { useState } from 'react';
import {
  UploadCloud, FileText, FolderArchive, CheckCircle2, AlertCircle,
  X, Sparkles, Loader2, Edit2, Layers, Check, RefreshCw, Cpu, Database
} from 'lucide-react';
import { GlobalKnowledgeCategory, GlobalUserRef } from '../types/globalKnowledge';
import { ExtractedBatchItem, processFilesOrArchives } from '../utils/archiveProcessor';
import { batchUploadGlobalDocuments, getGlobalDocuments } from '../services/GlobalKnowledgeService';

interface BatchArchiveUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: GlobalUserRef;
  onSuccess: (count: number) => void;
  onShowNotification?: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

const CATEGORY_OPTIONS: { value: GlobalKnowledgeCategory; label: string }[] = [
  { value: 'manuals', label: 'Manuais de Serviço' },
  { value: 'diagrams', label: 'Diagramas & Esquemas Elétricos' },
  { value: 'technical_bulletins', label: 'Boletins Técnicos / Informativos' },
  { value: 'error_codes', label: 'Códigos de Erro / Tabelas' },
  { value: 'components', label: 'Placas & Componentes' },
  { value: 'procedures', label: 'Procedimentos & Testes' }
];

export default function BatchArchiveUploadModal({
  isOpen,
  onClose,
  currentUser,
  onSuccess,
  onShowNotification
}: BatchArchiveUploadModalProps) {
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [extractionProgressMsg, setExtractionProgressMsg] = useState<string>('');
  const [extractedItems, setExtractedItems] = useState<ExtractedBatchItem[]>([]);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [currentPublishIndex, setCurrentPublishIndex] = useState<number>(0);
  const [selectedArchiveName, setSelectedArchiveName] = useState<string>('');

  if (!isOpen) return null;

  const handleFileInput = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsExtracting(true);
    setExtractionProgressMsg('Analisando arquivos e estruturas de pastas...');
    setSelectedArchiveName(files.length === 1 ? files[0].name : `${files.length} arquivos selecionados`);

    try {
      const items = await processFilesOrArchives(files, (curr, total, msg) => {
        setExtractionProgressMsg(`[${curr}/${total}] ${msg}`);
      });
      setExtractedItems(items);
      setIsExtracting(false);
      if (onShowNotification) {
        onShowNotification(`Lote processado! ${items.length} documento(s) identificados e catalogados.`, 'info');
      }
    } catch (err: any) {
      console.error('Erro ao descompactar pacote:', err);
      setIsExtracting(false);
      if (onShowNotification) {
        onShowNotification('Erro ao descompactar arquivo .ZIP / .RAR. Verifique o formato.', 'error');
      }
    }
  };

  const handleUpdateItem = (id: string, updates: Partial<ExtractedBatchItem>) => {
    setExtractedItems(prev => prev.map(item => item.id === id ? { ...item, ...updates } : item));
  };

  const handleRemoveItem = (id: string) => {
    setExtractedItems(prev => prev.filter(item => item.id !== id));
  };

  const handlePublishBatch = async () => {
    if (extractedItems.length === 0) return;

    // Check if any extracted item matches existing global docs
    let overwriteDuplicates = false;
    try {
      const existingDocs = await getGlobalDocuments();
      const duplicates = extractedItems.filter(item => {
        const titleNorm = item.detectedTitle.trim().toLowerCase();
        const fileNorm = item.fileName.trim().toLowerCase();
        return existingDocs.some(d =>
          d.status !== 'deleted' && (
            d.nome.trim().toLowerCase() === titleNorm ||
            (d.nomeArquivoOriginal && d.nomeArquivoOriginal.trim().toLowerCase() === fileNorm)
          )
        );
      });

      if (duplicates.length > 0) {
        const confirmReplace = window.confirm(
          `Foram identificados ${duplicates.length} arquivo(s) que já existem na Base Oficial (ex: "${duplicates[0].detectedTitle}").\n\nDeseja substituir os arquivos existentes e gerar novas versões?`
        );
        overwriteDuplicates = confirmReplace;
      }
    } catch (e) {}

    const startTime = Date.now();
    console.log('[FORENSIC-LOG] [handlePublishBatch] INÍCIO', {
      timestamp: new Date().toISOString(),
      itemsCount: extractedItems.length,
      user: currentUser?.userEmail || currentUser?.userId
    });

    setIsPublishing(true);
    setCurrentPublishIndex(0);

    try {
      const published = await batchUploadGlobalDocuments(
        extractedItems,
        currentUser,
        (idx, total, doc) => {
          console.log(`[FORENSIC-LOG] [handlePublishBatch] Progresso item ${idx}/${total}:`, doc?.nome);
          setCurrentPublishIndex(idx);
        },
        overwriteDuplicates
      );

      const duration = Date.now() - startTime;
      console.log('[FORENSIC-LOG] [handlePublishBatch] FIM', {
        timestamp: new Date().toISOString(),
        durationMs: duration,
        publishedCount: published.length,
        totalItems: extractedItems.length
      });

      if (onShowNotification) {
        onShowNotification(
          `Processo concluído: ${published.length} de ${extractedItems.length} arquivo(s) indexado(s) com sucesso.`,
          published.length > 0 ? 'success' : 'warning'
        );
      }
      onSuccess(published.length);
      onClose();
    } catch (err: any) {
      const duration = Date.now() - startTime;
      console.error('[FORENSIC-LOG] [handlePublishBatch] ERRO', {
        timestamp: new Date().toISOString(),
        durationMs: duration,
        error: err?.message || String(err)
      });

      if (onShowNotification) {
        onShowNotification(`Falha no envio em lote: ${err?.message || 'Erro desconhecido'}`, 'warning');
      }
    } finally {
      setIsPublishing(false);
    }
  };

  const totalMb = extractedItems.reduce((acc, i) => acc + i.fileSizeMb, 0).toFixed(1);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <FolderArchive className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Importação em Lote & Descompactador .ZIP / .RAR
                <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-medium">Acervo Privado</span>
              </h2>
              <p className="text-xs text-slate-400">
                Envie arquivos em lote ou pacotes compactados. A IA organiza fabricante, modelos e categorias automaticamente.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isPublishing || isExtracting}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Upload Drop Zone if no items */}
          {extractedItems.length === 0 && !isExtracting && (
            <div className="border-2 border-dashed border-slate-700 hover:border-cyan-500/50 bg-slate-950/40 hover:bg-slate-950/80 rounded-2xl p-8 text-center transition-all group">
              <input
                type="file"
                id="batchFileInput"
                multiple
                accept=".zip,.rar,.pdf,.docx,.xlsx,.txt"
                onChange={(e) => handleFileInput(e.target.files)}
                className="hidden"
              />
              <label htmlFor="batchFileInput" className="cursor-pointer flex flex-col items-center justify-center gap-3">
                <div className="p-4 rounded-2xl bg-cyan-500/10 text-cyan-400 group-hover:scale-110 transition-transform">
                  <UploadCloud className="w-10 h-10" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-200">
                    Clique ou arraste um arquivo <span className="text-cyan-400">.ZIP</span>, <span className="text-cyan-400">.RAR</span> ou múltiplos <span className="text-cyan-400">PDFs</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-lg mx-auto">
                    A IA vai extrair todos os manuais internos, identificar o Fabricante (Brastemp, Electrolux, Consul, etc.), Categoria e Códigos de Modelo das pastas e nomes de arquivos.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 mt-2 justify-center">
                  <span className="text-[11px] px-2.5 py-1 rounded-md bg-slate-800 text-slate-300 font-mono">📦 Pacotes .ZIP e .RAR</span>
                  <span className="text-[11px] px-2.5 py-1 rounded-md bg-slate-800 text-slate-300 font-mono">📄 Múltiplos PDFs simultâneos</span>
                  <span className="text-[11px] px-2.5 py-1 rounded-md bg-slate-800 text-slate-300 font-mono">🤖 Organização Inteligente</span>
                </div>
              </label>
            </div>
          )}

          {/* Loading / Extraction State */}
          {isExtracting && (
            <div className="py-12 flex flex-col items-center justify-center space-y-4">
              <Loader2 className="w-10 h-10 text-cyan-400 animate-spin" />
              <div className="text-center">
                <h3 className="text-sm font-semibold text-slate-200">Descompactando e Analisando Estrutura de Pastas...</h3>
                <p className="text-xs text-cyan-400 font-mono mt-1">{extractionProgressMsg}</p>
              </div>
            </div>
          )}

          {/* Extracted Items Grid / Table */}
          {extractedItems.length > 0 && !isExtracting && (
            <div className="space-y-4">
              {/* Summary Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 p-3 bg-slate-950/60 border border-slate-800 rounded-xl">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-cyan-400 bg-cyan-500/10 px-2.5 py-1 rounded-lg border border-cyan-500/20">
                    {extractedItems.length} documento(s) identificados
                  </span>
                  <span className="text-xs text-slate-400">
                    Tamanho total: <strong className="text-slate-200">{totalMb} MB</strong>
                  </span>
                  {selectedArchiveName && (
                    <span className="text-xs text-slate-500 truncate max-w-xs">
                      Origem: {selectedArchiveName}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="batchFileInputMore" className="cursor-pointer text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1.5 transition-colors">
                    <UploadCloud className="w-3.5 h-3.5" />
                    Adicionar mais
                  </label>
                  <input
                    type="file"
                    id="batchFileInputMore"
                    multiple
                    accept=".zip,.rar,.pdf,.docx,.xlsx,.txt"
                    onChange={(e) => handleFileInput(e.target.files)}
                    className="hidden"
                  />
                  <button
                    onClick={() => setExtractedItems([])}
                    disabled={isPublishing}
                    className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors disabled:opacity-50"
                  >
                    Limpar Tudo
                  </button>
                </div>
              </div>

              {/* Items List */}
              <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/40 max-h-[50vh] overflow-y-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-900/80 text-slate-400 uppercase font-semibold border-b border-slate-800 sticky top-0 backdrop-blur-sm">
                    <tr>
                      <th className="p-3">Documento & Título</th>
                      <th className="p-3">Fabricante</th>
                      <th className="p-3">Modelo</th>
                      <th className="p-3">Categoria</th>
                      <th className="p-3">Tamanho</th>
                      <th className="p-3 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {extractedItems.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-900/50 transition-colors">
                        {/* Title */}
                        <td className="p-3">
                          <input
                            type="text"
                            value={item.detectedTitle}
                            onChange={(e) => handleUpdateItem(item.id, { detectedTitle: e.target.value })}
                            className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-500 rounded px-2 py-1 text-xs text-white font-medium"
                          />
                          <span className="text-[10px] text-slate-500 block mt-0.5 truncate max-w-xs font-mono">
                            {item.filePath}
                          </span>
                        </td>

                        {/* Brand */}
                        <td className="p-3">
                          <input
                            type="text"
                            value={item.detectedBrand}
                            onChange={(e) => handleUpdateItem(item.id, { detectedBrand: e.target.value })}
                            className="w-28 bg-slate-900 border border-slate-700 focus:border-cyan-500 rounded px-2 py-1 text-xs text-slate-200"
                          />
                        </td>

                        {/* Model */}
                        <td className="p-3">
                          <input
                            type="text"
                            value={item.detectedModel}
                            onChange={(e) => handleUpdateItem(item.id, { detectedModel: e.target.value })}
                            className="w-24 bg-slate-900 border border-slate-700 focus:border-cyan-500 rounded px-2 py-1 text-xs text-slate-200 uppercase font-mono"
                          />
                        </td>

                        {/* Category */}
                        <td className="p-3">
                          <select
                            value={item.detectedCategory}
                            onChange={(e) => handleUpdateItem(item.id, { detectedCategory: e.target.value as GlobalKnowledgeCategory })}
                            className="bg-slate-900 border border-slate-700 focus:border-cyan-500 rounded px-2 py-1 text-xs text-slate-200"
                          >
                            {CATEGORY_OPTIONS.map(c => (
                              <option key={c.value} value={c.value}>{c.label}</option>
                            ))}
                          </select>
                        </td>

                        {/* Size */}
                        <td className="p-3 font-mono text-slate-400 text-[11px]">
                          {item.fileSizeMb} MB
                        </td>

                        {/* Delete Action */}
                        <td className="p-3 text-right">
                          <button
                            onClick={() => handleRemoveItem(item.id)}
                            disabled={isPublishing}
                            className="p-1.5 text-slate-500 hover:text-red-400 rounded hover:bg-slate-800 transition-colors disabled:opacity-50"
                            title="Remover do lote"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Publishing Progress Bar */}
          {isPublishing && (
            <div className="p-4 bg-cyan-950/40 border border-cyan-500/30 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-cyan-300">
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                  Indexando no Acervo...
                </span>
                <span>{currentPublishIndex} de {extractedItems.length}</span>
              </div>
              <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-cyan-500 to-blue-500 h-full transition-all duration-300"
                  style={{ width: `${(currentPublishIndex / extractedItems.length) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-900/90 border-t border-slate-800 flex items-center justify-between">
          <button
            onClick={onClose}
            disabled={isPublishing || isExtracting}
            className="px-4 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 text-xs font-medium transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>

          {extractedItems.length > 0 && (
            <button
              onClick={handlePublishBatch}
              disabled={isPublishing || isExtracting}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold text-xs shadow-lg shadow-cyan-500/20 flex items-center gap-2 transition-all disabled:opacity-50"
            >
              {isPublishing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Publicando Lote...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-cyan-200" />
                  Publicar {extractedItems.length} Arquivo(s) no Acervo
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
