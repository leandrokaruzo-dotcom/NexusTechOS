export type EquipmentCategory = 
  | 'Refrigeradores'
  | 'Freezers'
  | 'Lavadoras'
  | 'Lava e Seca'
  | 'Ar Condicionado'
  | 'Micro-ondas'
  | 'Adegas'
  | 'Expositores'
  | 'Placas Eletrônicas'
  | 'Geral';

export interface TechnicalHypothesis {
  id: string;
  cause: string;
  probability: 'Alta' | 'Média' | 'Baixa';
  justification: string;
  status: 'active' | 'eliminated' | 'confirmed';
  eliminationReason?: string;
}

export interface BenchMeasurementSpec {
  stepNumber: number;
  testTitle: string;
  targetComponent: string;
  multimeterScale: string; // Ex: Escala 200V AC, Escala 200kΩ, Bip/Continuidade, Hz
  measurementPoints: string; // Ex: Bornes CN1-1 e CN1-3, Pino 2 da PCB, Terminais U-V-W
  expectedTension?: string; // Ex: 127V AC ± 10%, 12V DC contínuo
  expectedResistance?: string; // Ex: 10.0 kΩ ± 5% a 25°C
  continuityOrFrequency?: string; // Ex: Bip contínuo (<50Ω), Frequência 60Hz
  expectedValueSummary: string; // Resumo do valor nominal
  resultInterpretation: string; // Se normal -> próximo passo; Se alterado -> substituição
}

export interface EquipmentIdentity {
  category: EquipmentCategory;
  brand: string;
  model: string;
  line: string;
  technology: string;
  errorCode: string | null;
  component: string | null;
  symptom: string | null;
  rawQuery: string;
}

export interface DiagnosticStep extends BenchMeasurementSpec {
  actionIfFailed: string;
}

export interface DiagnosticCause {
  cause: string;
  priority: number;
  probability: 'Alta' | 'Média' | 'Baixa';
  justification?: string;
}

export interface DiagnosticTree {
  symptom: string;
  equipment: string;
  hypotheses: TechnicalHypothesis[];
  possibleCauses: DiagnosticCause[];
  testsSequence: DiagnosticStep[];
  conclusion: string;
}

export interface TechnicalCitation {
  documentName: string;
  pageNumber?: number;
  version?: string;
  snippet?: string;
  url?: string;
}

export interface StandardizedTechnicalResponse {
  problemIdentified: string;
  equipmentRecognized: EquipmentIdentity;
  documentUsed: {
    id: string;
    name: string;
    version: string;
    fileType: string;
    category?: string;
  } | null;
  pageUsed: number | null;
  snippetFound: string | null;
  diagnosis: string; // Diagnóstico provável + causa raiz
  technicalReasoning: string; // Fundamentação técnica e eliminação de hipóteses
  hypotheses: TechnicalHypothesis[];
  possibleCauses: string[];
  testsSequence: DiagnosticStep[];
  benchMeasurements: BenchMeasurementSpec[];
  componentsInvolved: string[];
  recommendedProcedure: string;
  observations: string;
  confidenceLevel: 'Alta' | 'Média' | 'Baixa';
  confidenceReason: string;
  citations: TechnicalCitation[];
  fieldModeText: string;
  hasSufficientData: boolean;
}

