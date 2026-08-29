import React, { useState } from 'react';
import {
  BookOpen, ChevronDown, ChevronUp, FileText, ExternalLink, Globe,
  FileCode, Layers, CheckCircle2, ShieldCheck, HelpCircle
} from 'lucide-react';
import {
  CitedDocumentRef,
  LinkedDiagramRef,
  LinkedBulletinRef,
  ExternalValidatedSource
} from '../../types/nexusAiSpecialist';

interface EvidenceAccordionProps {
  citedDocuments?: CitedDocumentRef[];
  linkedDiagrams?: LinkedDiagramRef[];
  linkedBulletins?: LinkedBulletinRef[];
  externalSources?: ExternalValidatedSource[];
  onOpenDocument?: (doc: CitedDocumentRef) => void;
  evidenceStatus?: 'CONFIRMED' | 'PARCIALMENTE CONFIRMADO' | 'NÃO CONFIRMADO';
}

export const EvidenceAccordion: React.FC<EvidenceAccordionProps> = ({
  citedDocuments = [],
  linkedDiagrams = [],
  linkedBulletins = [],
  externalSources = [],
  onOpenDocument,
  evidenceStatus
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const totalCount =
    citedDocuments.length +
    linkedDiagrams.length +
    linkedBulletins.length +
    externalSources.length;

  if (totalCount === 0) return null;

  return (
    <div className="rounded-xl border border-zinc-800 bg-[#16171A] overflow-hidden shadow-xs">
      {/* Header bar / Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-zinc-850/60 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 shrink-0">
            <BookOpen className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-zinc-200 truncate">
            Fontes e Evidências ({totalCount})
          </span>
          {evidenceStatus && (
            <span className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider ${
              evidenceStatus === 'CONFIRMED'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : evidenceStatus === 'PARCIALMENTE CONFIRMADO'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
            }`}>
              {evidenceStatus}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs text-indigo-400 font-bold shrink-0">
          <span className="text-[11px]">{isOpen ? 'Ocultar' : 'Ver'}</span>
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {/* Expanded Accordion Body */}
      {isOpen && (
        <div className="p-3 sm:p-4 border-t border-zinc-800 space-y-3 bg-[#131417] text-xs">
          {/* Cited Official Documents */}
          {citedDocuments.length > 0 && (
            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-blue-400" />
                Manuais Oficiais e Documentos ({citedDocuments.length})
              </span>
              <div className="grid grid-cols-1 gap-2">
                {citedDocuments.map((doc, idx) => (
                  <div
                    key={doc.id || idx}
                    className="p-2.5 sm:p-3 bg-zinc-900/90 border border-zinc-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="text-zinc-100 font-bold text-xs truncate">
                          {doc.nome}
                        </strong>
                        {doc.pageNumber && (
                          <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono text-[10px] font-bold border border-blue-500/30">
                            Pág. {doc.pageNumber}
                          </span>
                        )}
                        {doc.fabricante && (
                          <span className="text-[10px] text-zinc-400">
                            {doc.fabricante} {doc.modelo ? `• ${doc.modelo}` : ''}
                          </span>
                        )}
                      </div>
                      {doc.snippet && (
                        <p className="text-[11px] text-zinc-300 bg-zinc-950/80 p-2 rounded-lg border border-zinc-850/80 italic line-clamp-3">
                          "{doc.snippet}"
                        </p>
                      )}
                    </div>

                    {onOpenDocument && (
                      <button
                        type="button"
                        onClick={() => onOpenDocument(doc)}
                        className="px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/30 text-[11px] font-bold transition-all flex items-center justify-center gap-1 shrink-0 cursor-pointer min-h-[32px]"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Visualizar PDF</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Linked Diagrams and Schematics */}
          {linkedDiagrams.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-zinc-850">
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <FileCode className="w-3.5 h-3.5 text-purple-400" />
                Esquemas Elétricos e Diagramas ({linkedDiagrams.length})
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {linkedDiagrams.map((diag, idx) => (
                  <div
                    key={diag.id || idx}
                    className="p-2.5 bg-zinc-900 border border-zinc-800 rounded-xl space-y-1"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <strong className="text-zinc-200 font-bold text-xs truncate">
                        {diag.title}
                      </strong>
                      <span className="px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 text-[10px] font-mono uppercase">
                        {diag.type}
                      </span>
                    </div>
                    {diag.description && (
                      <p className="text-[11px] text-zinc-400 line-clamp-2">
                        {diag.description}
                      </p>
                    )}
                    {diag.pageNumber && (
                      <span className="text-[10px] text-zinc-500 font-mono block">
                        Página {diag.pageNumber}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* External Grounded Web Sources */}
          {externalSources.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-zinc-850">
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-emerald-400" />
                Fontes Externas Validadas ({externalSources.length})
              </span>
              <div className="space-y-1.5">
                {externalSources.map((src, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 bg-zinc-900 border border-zinc-800 rounded-xl flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-zinc-200 block truncate">
                        {src.title || src.domain || 'Fonte Técnica Homologada'}
                      </span>
                      <span className="text-[10px] text-zinc-400 font-mono truncate block">
                        {src.url}
                      </span>
                    </div>
                    {src.relevanceScore !== undefined && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono font-bold shrink-0">
                        Score: {Math.round(src.relevanceScore * 100)}%
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
