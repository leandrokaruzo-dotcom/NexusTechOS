import React, { useState } from 'react';
import {
  ListOrdered, Gauge, AlertTriangle, CheckSquare, Stethoscope,
  CheckCircle2, ArrowRight, Activity, Plus
} from 'lucide-react';
import { DiagnosticStep } from '../../types/nexusAiSpecialist';

interface GuidedDiagnosticCardProps {
  currentStep: DiagnosticStep;
  onSelectOption: (optionText: string) => void;
  disabled?: boolean;
  totalStepsEstimate?: number;
}

export const GuidedDiagnosticCard: React.FC<GuidedDiagnosticCardProps> = ({
  currentStep,
  onSelectOption,
  disabled = false,
  totalStepsEstimate = 4
}) => {
  const [measurementInput, setMeasurementInput] = useState('');
  const [showMeasurementForm, setShowMeasurementForm] = useState(false);

  const handleSendMeasurement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!measurementInput.trim()) return;
    const formatted = `Medição realizada no componente ${currentStep.targetComponent || ''}: ${measurementInput.trim()}`;
    onSelectOption(formatted);
    setMeasurementInput('');
    setShowMeasurementForm(false);
  };

  return (
    <div className="p-3.5 sm:p-5 bg-gradient-to-br from-indigo-950/50 via-zinc-900 to-blue-950/40 border-2 border-indigo-500/60 rounded-2xl space-y-3.5 shadow-xl text-xs">
      {/* Top Banner: Step Number & Target Component */}
      <div className="flex items-center justify-between pb-2.5 border-b border-indigo-500/30 gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 shrink-0">
            <ListOrdered className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-indigo-300 block">
              Diagnóstico Guiado • Passo {currentStep.stepNumber} de {Math.max(currentStep.stepNumber, totalStepsEstimate)}
            </span>
            <span className="text-sm font-extrabold text-white tracking-tight">
              {currentStep.title}
            </span>
          </div>
        </div>

        {currentStep.targetComponent && (
          <span className="px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-500/40 font-mono font-bold text-[10px] uppercase">
            {currentStep.targetComponent}
          </span>
        )}
      </div>

      {/* 1. O que testar / Instrução Técnica */}
      <div className="p-3 bg-black/40 border border-zinc-800 rounded-xl space-y-1">
        <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
          O que testar & Procedimento:
        </span>
        <p className="text-zinc-200 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line font-medium">
          {currentStep.instruction}
        </p>
      </div>

      {/* 2. Como medir (Escala + Pontos) */}
      {(currentStep.multimeterScale || currentStep.measurementPoints) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {currentStep.multimeterScale && (
            <div className="p-2.5 bg-zinc-950/80 border border-zinc-800 rounded-xl flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">Escala:</span>
              <span className="font-mono text-[11px] font-extrabold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                {currentStep.multimeterScale}
              </span>
            </div>
          )}
          {currentStep.measurementPoints && (
            <div className="p-2.5 bg-zinc-950/80 border border-zinc-800 rounded-xl flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">Pontos / Pinos:</span>
              <span className="font-mono text-[11px] font-extrabold text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/30">
                {currentStep.measurementPoints}
              </span>
            </div>
          )}
        </div>
      )}

      {/* 3. Resultado Esperado Homologado */}
      {currentStep.expectedValueDescription && (
        <div className="p-3 bg-emerald-950/30 border border-emerald-500/30 rounded-xl flex items-start gap-2 text-emerald-200">
          <Gauge className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <strong className="block text-emerald-300 font-bold text-[11px]">
              Resultado Esperado Homologado:
            </strong>
            <p className="text-[11px] text-emerald-200/90 leading-normal">
              {currentStep.expectedValueDescription}
            </p>
          </div>
        </div>
      )}

      {/* 4. Alerta de Segurança */}
      {currentStep.safetyNotice && (
        <div className="p-2.5 bg-amber-950/30 border border-amber-500/40 rounded-xl flex items-center gap-2 text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="text-[11px] font-bold">{currentStep.safetyNotice}</span>
        </div>
      )}

      {/* 5. Ações Rápidas de Campo / Resposta do Técnico */}
      <div className="pt-2 border-t border-zinc-800 space-y-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
          Registrar resultado do teste:
        </span>

        {/* Action Buttons for Normal / Abnormal */}
        <div className="flex flex-wrap gap-2">
          {currentStep.optionsToReport && currentStep.optionsToReport.length > 0 ? (
            currentStep.optionsToReport.map((opt, optIdx) => (
              <button
                key={optIdx}
                type="button"
                disabled={disabled}
                onClick={() => onSelectOption(opt)}
                className="py-2 px-3.5 rounded-xl text-xs font-extrabold bg-zinc-800 hover:bg-indigo-600 hover:text-white text-zinc-200 border border-zinc-700 hover:border-indigo-500 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm disabled:opacity-50 active:scale-95 min-h-[40px]"
              >
                <CheckSquare className="w-3.5 h-3.5 text-indigo-400" />
                <span>{opt}</span>
              </button>
            ))
          ) : (
            <>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelectOption('Resultado normal / dentro do especificado')}
                className="py-2 px-3.5 rounded-xl text-xs font-extrabold bg-emerald-950/50 hover:bg-emerald-600 text-emerald-200 hover:text-white border border-emerald-600/40 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm disabled:opacity-50 active:scale-95 min-h-[40px]"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Resultado Normal</span>
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelectOption('Resultado anormal / valor divergente')}
                className="py-2 px-3.5 rounded-xl text-xs font-extrabold bg-amber-950/50 hover:bg-amber-600 text-amber-200 hover:text-white border border-amber-600/40 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm disabled:opacity-50 active:scale-95 min-h-[40px]"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span>Resultado Divergente</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setShowMeasurementForm(!showMeasurementForm)}
            className="py-2 px-3.5 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-indigo-300 border border-indigo-500/30 transition-all cursor-pointer flex items-center gap-1.5 min-h-[40px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Inserir Medição Numérica</span>
          </button>
        </div>

        {/* Numeric Measurement Form with inputMode="decimal" */}
        {showMeasurementForm && (
          <form onSubmit={handleSendMeasurement} className="pt-2 flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                inputMode="decimal"
                value={measurementInput}
                onChange={(e) => setMeasurementInput(e.target.value)}
                placeholder="Ex: 9.8 kΩ ou 220V ou Aberto/Infinito"
                className="w-full bg-zinc-950 border border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-hidden min-h-[40px]"
                autoFocus
              />
            </div>
            <button
              type="submit"
              disabled={disabled || !measurementInput.trim()}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-1 transition-all cursor-pointer min-h-[40px]"
            >
              <span>Enviar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
