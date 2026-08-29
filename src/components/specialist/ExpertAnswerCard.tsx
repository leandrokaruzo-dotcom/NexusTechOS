import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  ShieldCheck, ShieldAlert, AlertTriangle, Clock, Copy, Check,
  Wrench, Cpu, FileCode, CheckCircle2, ChevronRight, Stethoscope,
  ClipboardCheck, RotateCcw, ArrowRight, Gauge, Layers
} from 'lucide-react';
import {
  SpecialistAiMessage,
  DiagnosticConclusion,
  CitedDocumentRef
} from '../../types/nexusAiSpecialist';
import { EvidenceAccordion } from './EvidenceAccordion';
import { TechnicalDetailsAccordion } from './TechnicalDetailsAccordion';
import { GuidedDiagnosticCard } from './GuidedDiagnosticCard';
import { PcbGroundingCard } from './PcbGroundingCard';

interface ExpertAnswerCardProps {
  message: SpecialistAiMessage;
  onOpenDocument?: (doc: CitedDocumentRef) => void;
  onSelectOption?: (option: string) => void;
  onSaveToOs?: (conclusion: DiagnosticConclusion) => void;
  onResetSession?: () => void;
  onApproveCandidate?: (id: string) => void;
  onRejectCandidate?: (id: string) => void;
  isQuerying?: boolean;
}

export const ExpertAnswerCard: React.FC<ExpertAnswerCardProps> = ({
  message,
  onOpenDocument,
  onSelectOption,
  onSaveToOs,
  onResetSession,
  onApproveCandidate,
  onRejectCandidate,
  isQuerying = false
}) => {
  const [copiedPart, setCopiedPart] = useState<string | null>(null);
  const [copiedAnswer, setCopiedAnswer] = useState(false);

  // Confidence & Verification status mapping
  const verifStatus = message.technicalVerification?.status;
  const confidence = message.confidence || 'Alta';

  let statusBadgeColor = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
  let statusLabel = 'Confirmado';

  if (verifStatus === 'BLOCKED') {
    statusBadgeColor = 'bg-rose-500/20 text-rose-300 border-rose-500/40';
    statusLabel = 'Bloqueado';
  } else if (verifStatus === 'CONFLICTING_EVIDENCE') {
    statusBadgeColor = 'bg-purple-500/20 text-purple-300 border-purple-500/40';
    statusLabel = 'Fontes Divergentes';
  } else if (verifStatus === 'INSUFFICIENT_EVIDENCE' || message.insufficientData) {
    statusBadgeColor = 'bg-amber-500/20 text-amber-300 border-amber-500/40';
    statusLabel = 'Não Confirmado';
  } else if (verifStatus === 'VERIFIED_WITH_WARNINGS' || confidence === 'Média') {
    statusBadgeColor = 'bg-blue-500/20 text-blue-300 border-blue-500/40';
    statusLabel = 'Parcialmente Confirmado';
  } else if (confidence === 'Baixa') {
    statusBadgeColor = 'bg-zinc-800 text-zinc-400 border-zinc-700';
    statusLabel = 'Não Confirmado';
  }

  const handleCopyText = (textToCopy: string, partCode?: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(textToCopy);
      if (partCode) {
        setCopiedPart(partCode);
        setTimeout(() => setCopiedPart(null), 2000);
      } else {
        setCopiedAnswer(true);
        setTimeout(() => setCopiedAnswer(false), 2000);
      }
    }
  };

  const nextTest = message.diagnosticEngine?.proximoTesteMaisEficiente;
  const probableCause = message.diagnosticEngine?.causaRaizProvavel;

  return (
    <div className="w-full max-w-4xl bg-[#18191D] border border-zinc-800 rounded-2xl p-3.5 sm:p-5 shadow-xl space-y-4 text-xs sm:text-sm text-zinc-200">
      
      {/* 1. Status and Confidence Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-800/80">
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Status Badge */}
          <span className={`px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider flex items-center gap-1 border ${statusBadgeColor}`}>
            <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span>{statusLabel}</span>
          </span>

          {message.documentsCount !== undefined && message.documentsCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-800/80 text-zinc-300 border border-zinc-700">
              {message.documentsCount} doc(s)
            </span>
          )}

          {message.queryUnderstanding?.intent && (
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded text-[10px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-800">
              {message.queryUnderstanding.intent}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-[10px] sm:text-xs text-zinc-500 font-mono">
          {message.ragQueryTimeMs && (
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-zinc-500" />
              <span>{message.ragQueryTimeMs}ms</span>
            </span>
          )}
          
          <button
            type="button"
            onClick={() => handleCopyText(message.text || message.technicalAnswer || '')}
            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer"
            title="Copiar resposta"
          >
            {copiedAnswer ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Insufficient Data Warning Banner */}
      {message.insufficientData && (
        <div className="p-3 sm:p-4 bg-amber-950/30 border border-amber-500/40 rounded-xl text-amber-200 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
          <div className="space-y-0.5">
            <strong className="block text-amber-300 font-bold text-xs">
              Evidência Oficial Não Localizada
            </strong>
            <p className="text-[11px] text-amber-200/90 leading-relaxed">
              Não foram encontradas evidências homologadas na Biblioteca Técnica Global para garantir essa afirmação. Resposta protegida pelo protocolo estrito de não-alucinação do NexusTech OS.
            </p>
          </div>
        </div>
      )}

      {/* 2. Main Technical Answer (Prose Markdown) */}
      <div className="prose prose-invert prose-xs sm:prose-sm max-w-none text-zinc-200 space-y-2 leading-relaxed break-words">
        <ReactMarkdown>{message.text || message.technicalAnswer || ''}</ReactMarkdown>
      </div>

      {/* PCB Deterministic OCR Grounding Card */}
      {message.pcbOcrExtraction && message.pcbOcrExtraction.isPcbImage && (
        <PcbGroundingCard
          pcbOcrExtraction={message.pcbOcrExtraction}
          isBoardOnlyAnalysis={true}
          applianceModelConfirmed={message.pcbOcrExtraction.modelStatus === 'CONFIRMED'}
        />
      )}

      {/* OEM Part Number Fast Card (if confirmed in conclusion or components) */}
      {message.diagnosticConclusion?.partNumber && (
        <div className="p-3 bg-zinc-900/90 border border-zinc-700/80 rounded-xl flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider block">
              Part Number OEM Homologado:
            </span>
            <span className="font-mono font-black text-emerald-400 text-sm truncate block">
              {message.diagnosticConclusion.partNumber}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleCopyText(message.diagnosticConclusion!.partNumber!, message.diagnosticConclusion!.partNumber!)}
            className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer border border-zinc-700 active:scale-95"
          >
            {copiedPart === message.diagnosticConclusion.partNumber ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-zinc-400" />
                <span>Copiar Código</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* 3. Operational Next Best Test Callout (Próximo Passo) */}
      {nextTest && !message.currentDiagnosticStep && !message.diagnosticConclusion && (
        <div className="p-3.5 bg-indigo-950/40 border border-indigo-500/40 rounded-xl space-y-2 text-xs">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shrink-0">
              <Stethoscope className="w-3.5 h-3.5" />
            </div>
            <strong className="text-xs font-black uppercase text-indigo-300 tracking-wider">
              Próximo Teste Mais Eficiente
            </strong>
          </div>
          <p className="text-zinc-200 text-xs sm:text-[13px] leading-relaxed pl-6">
            {nextTest}
          </p>
          {onSelectOption && (
            <div className="pt-1 pl-6 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onSelectOption(`Realizei o teste: ${nextTest}`)}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-95 min-h-[36px]"
              >
                <span>Registrar resultado do teste</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* 4. Active Guided Step Card (if session in progress) */}
      {message.currentDiagnosticStep && onSelectOption && (
        <GuidedDiagnosticCard
          currentStep={message.currentDiagnosticStep}
          onSelectOption={onSelectOption}
          disabled={isQuerying}
        />
      )}

      {/* 5. Definitive Conclusion Card */}
      {message.diagnosticConclusion && (
        <div className="p-4 bg-gradient-to-br from-emerald-950/40 via-zinc-900 to-teal-950/30 border-2 border-emerald-500/60 rounded-2xl space-y-3 shadow-xl">
          <div className="flex items-center justify-between pb-2 border-b border-emerald-500/30 gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 shrink-0">
                <ClipboardCheck className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
                  Laudo Técnico Conclusivo
                </span>
                <span className="text-sm font-extrabold text-white">
                  {message.diagnosticConclusion.rootCause}
                </span>
              </div>
            </div>

            <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-bold text-[10px] uppercase">
              {message.diagnosticConclusion.classification === 'CONFIRMED' ? 'Confirmado' : 'Fortemente Suportado'}
            </span>
          </div>

          <div className="p-3 bg-black/40 border border-zinc-800 rounded-xl space-y-1 text-xs">
            <span className="text-[10px] font-bold text-zinc-400 uppercase block">Procedimento Recomendado:</span>
            <p className="text-zinc-200 leading-relaxed">{message.diagnosticConclusion.recommendedProcedure}</p>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-emerald-500/20 flex-wrap">
            {onSaveToOs && (
              <button
                type="button"
                onClick={() => onSaveToOs(message.diagnosticConclusion!)}
                className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-lg active:scale-95 min-h-[40px]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salvar Laudo na OS / Copiar</span>
              </button>
            )}
            {onResetSession && (
              <button
                type="button"
                onClick={onResetSession}
                className="py-2 px-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer min-h-[40px]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Nova Consulta</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 6. Collapsible Sources & Evidences (EvidenceAccordion) */}
      <EvidenceAccordion
        citedDocuments={message.citedDocuments}
        linkedDiagrams={message.linkedDiagrams}
        linkedBulletins={message.linkedBulletins}
        externalSources={message.externalSourcesValidated}
        onOpenDocument={onOpenDocument}
        evidenceStatus={message.evidenceStatus}
      />

      {/* 7. Collapsible Technical Audit & Deep Engine Details */}
      <TechnicalDetailsAccordion
        message={message}
        onApproveCandidate={onApproveCandidate}
        onRejectCandidate={onRejectCandidate}
      />
    </div>
  );
};
