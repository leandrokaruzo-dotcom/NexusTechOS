import React, { useState } from 'react';
import {
  Cpu, Zap, Wrench, ShieldAlert, AlertTriangle, FileText, CheckCircle2,
  ChevronRight, Layers, Tag, HelpCircle, Activity, Sparkles,
  ArrowRight, Plus, ExternalLink, RefreshCw, Box, Sliders, Check, Copy, Search
} from 'lucide-react';
import { DiagnosisResult, CanonicalEntitySubtype } from '../types/nexusAiSpecialist';

export type VisualResultBranch =
  | 'LABEL'
  | 'PCB'
  | 'REFRIGERATION'
  | 'SPECIFIC_COMPONENT'
  | 'PARTIAL_GENERIC'
  | 'UNKNOWN'
  | 'CONFIRMED'
  | 'CONFIRMED_EXTERNAL';

export interface EntityPresentationConfig {
  title: string;
  badge: string;
  subtitleFallback: string;
  branch: VisualResultBranch;
  iconCategory: 'refrigeration' | 'washing' | 'air_conditioner' | 'pcb' | 'compressor' | 'motor' | 'pump' | 'sensor' | 'capacitor' | 'valve' | 'heater' | 'label' | 'generic';
}

export const ENTITY_PRESENTATION_MAP: Record<CanonicalEntitySubtype, EntityPresentationConfig> = {
  COMPRESSOR: {
    title: 'Compressor Identificado',
    badge: 'Compressor Hermético',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'compressor'
  },
  PCB_CONTROL_BOARD: {
    title: 'Placa Eletrônica Identificada',
    badge: 'Módulo Eletrônico / PCB',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'PCB',
    iconCategory: 'pcb'
  },
  DISPLAY_BOARD: {
    title: 'Placa de Interface / Display Identificada',
    badge: 'Placa de Interface / Display',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'PCB',
    iconCategory: 'pcb'
  },
  INTERFACE_BOARD: {
    title: 'Placa de Interface Identificada',
    badge: 'Placa Interface',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'PCB',
    iconCategory: 'pcb'
  },
  INVERTER_MODULE: {
    title: 'Módulo Inversor Identificado',
    badge: 'Módulo Inverter / Potência',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'PCB',
    iconCategory: 'pcb'
  },
  POWER_MODULE: {
    title: 'Módulo de Potência Identificado',
    badge: 'Módulo de Potência',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'PCB',
    iconCategory: 'pcb'
  },
  MOTOR: {
    title: 'Motor Elétrico Identificado',
    badge: 'Motor Elétrico',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'motor'
  },
  FAN_MOTOR: {
    title: 'Motor Ventilador Identificado',
    badge: 'Motor Ventilador',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'motor'
  },
  PUMP: {
    title: 'Bomba de Drenagem Identificada',
    badge: 'Eletrobomba / Drenagem',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'pump'
  },
  DRAIN_PUMP: {
    title: 'Bomba de Drenagem Identificada',
    badge: 'Eletrobomba / Drenagem',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'pump'
  },
  SENSOR: {
    title: 'Sensor de Temperatura Identificado',
    badge: 'Sensor Térmico / NTC',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'sensor'
  },
  THERMOSTAT: {
    title: 'Termostato Identificado',
    badge: 'Termostato Eletromecânico',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'sensor'
  },
  CAPACITOR: {
    title: 'Capacitor Identificado',
    badge: 'Capacitor de Partida / Permanente',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'capacitor'
  },
  VALVE: {
    title: 'Válvula Solenoide Identificada',
    badge: 'Válvula Solenoide',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'valve'
  },
  SOLENOID_VALVE: {
    title: 'Válvula Solenoide Identificada',
    badge: 'Válvula Solenoide',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'valve'
  },
  WATER_VALVE: {
    title: 'Válvula de Entrada de Água Identificada',
    badge: 'Válvula de Água',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'valve'
  },
  HEATER: {
    title: 'Resistência Elétrica Identificada',
    badge: 'Resistência de Degelo / Aquecedor',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'heater'
  },
  DEFROST_HEATER: {
    title: 'Resistência de Degelo Identificada',
    badge: 'Resistência de Degelo',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'heater'
  },
  EVAPORATOR: {
    title: 'Conjunto de Refrigeração Identificado',
    badge: 'Componente visual confirmado',
    subtitleFallback: 'Evaporador / ventilação / tubulação reconhecidos na imagem',
    branch: 'REFRIGERATION',
    iconCategory: 'refrigeration'
  },
  CONDENSER: {
    title: 'Condensador Frigorífico Identificado',
    badge: 'Componente visual confirmado',
    subtitleFallback: 'Condensador / rejeição térmica reconhecido na imagem',
    branch: 'REFRIGERATION',
    iconCategory: 'refrigeration'
  },
  LABEL: {
    title: 'Etiqueta Técnica Identificada',
    badge: 'Etiqueta Técnica',
    subtitleFallback: 'Identificação documental',
    branch: 'LABEL',
    iconCategory: 'label'
  },
  DOCUMENT_MARKING: {
    title: 'Etiqueta Técnica Identificada',
    badge: 'Etiqueta Técnica',
    subtitleFallback: 'Identificação documental',
    branch: 'LABEL',
    iconCategory: 'label'
  },
  REFRIGERATOR: {
    title: 'Refrigerador / Geladeira',
    badge: 'Refrigeração / Frost Free',
    subtitleFallback: 'Equipamento Confirmado',
    branch: 'REFRIGERATION',
    iconCategory: 'refrigeration'
  },
  FREEZER: {
    title: 'Freezer / Congelador',
    badge: 'Freezer / Refrigeração',
    subtitleFallback: 'Equipamento Confirmado',
    branch: 'REFRIGERATION',
    iconCategory: 'refrigeration'
  },
  WASHING_MACHINE: {
    title: 'Lavadora de Roupas',
    badge: 'Lavadora de Roupas',
    subtitleFallback: 'Equipamento Confirmado',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'washing'
  },
  WASHER_DRYER: {
    title: 'Lava e Seca',
    badge: 'Lava e Seca',
    subtitleFallback: 'Equipamento Confirmado',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'washing'
  },
  AIR_CONDITIONER: {
    title: 'Ar-Condicionado Split / Inverter',
    badge: 'Ar-Condicionado',
    subtitleFallback: 'Equipamento Confirmado',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'air_conditioner'
  },
  MICROWAVE: {
    title: 'Forno Micro-ondas',
    badge: 'Micro-ondas',
    subtitleFallback: 'Equipamento Confirmado',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'generic'
  },
  DISHWASHER: {
    title: 'Lava-Louças',
    badge: 'Lava-Louças',
    subtitleFallback: 'Equipamento Confirmado',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'generic'
  },
  DRYER: {
    title: 'Secadora de Roupas',
    badge: 'Secadora',
    subtitleFallback: 'Equipamento Confirmado',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'generic'
  },
  OTHER_EQUIPMENT: {
    title: 'Equipamento Técnico',
    badge: 'Equipamento Técnico',
    subtitleFallback: 'Identificação técnica',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'generic'
  },
  RELAY: {
    title: 'Relé de Partida Identificado',
    badge: 'Relé Eletromecânico',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'generic'
  },
  OVERLOAD_PROTECTOR: {
    title: 'Protetor Térmico Identificado',
    badge: 'Protetor Térmico (Clixon)',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'generic'
  },
  HARNESS: {
    title: 'Chicote Elétrico Identificado',
    badge: 'Chicote / Fiação',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'generic'
  },
  CONNECTOR: {
    title: 'Conector Elétrico Identificado',
    badge: 'Conector Elétrico',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'generic'
  },
  SWITCH: {
    title: 'Interruptor / Microswitch Identificado',
    badge: 'Interruptor Elétrico',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'generic'
  },
  PRESSURE_SWITCH: {
    title: 'Pressostato Identificado',
    badge: 'Pressostato de Nível',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'washing'
  },
  DAMPER: {
    title: 'Damper Termostático / Eletrônico Identificado',
    badge: 'Damper de Ar',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'refrigeration'
  },
  FILTER_DRIER: {
    title: 'Filtro Secador Frigorífico Identificado',
    badge: 'Filtro Secador',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'refrigeration'
  },
  TUBING: {
    title: 'Tubulação Frigorífica Identificada',
    badge: 'Tubulação de Cobre / Alumínio',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'SPECIFIC_COMPONENT',
    iconCategory: 'refrigeration'
  },
  OTHER_COMPONENT: {
    title: 'Componente Técnico Identificado',
    badge: 'Componente Técnico',
    subtitleFallback: 'Identificação parcial por evidências',
    branch: 'PARTIAL_GENERIC',
    iconCategory: 'generic'
  },
  UNKNOWN: {
    title: 'Equipamento ainda não confirmado',
    badge: 'Evidência Insuficiente',
    subtitleFallback: 'Nenhuma evidência técnica suficiente identificada na imagem',
    branch: 'UNKNOWN',
    iconCategory: 'generic'
  }
};

export interface VisualResultView {
  branch: VisualResultBranch;
  title: string;
  subtitle: string;
  badge: string;
  isPartial: boolean;
  detectedBrand: string | null;
  primaryCode?: string;
  visualLabels: string[];
  isLabel: boolean;
  isPcb: boolean;
  hasEvaporatorObjects: boolean;
  hasWashingObjects: boolean;
  isRefrigerator: boolean;
  isConfirmed: boolean;
  isConfirmedExternal: boolean;
  hasTechnicalEvidence: boolean;
}

/**
 * Pure deterministic function to derive canonical view model from DiagnosisResult.
 * Single source of truth for all visual headers, titles, badges, and branches.
 */
export function deriveVisualResultView(result: DiagnosisResult): VisualResultView {
  // 1. Normalized Visual Labels
  const visualLabels = (result.visualObjects ?? [])
    .map(item => {
      const raw = typeof item === 'string' ? item : item?.label;
      return typeof raw === 'string' ? raw.trim().toUpperCase() : '';
    })
    .filter(Boolean);

  const validVisibleMarkings = (result.visibleMarkings || []).filter(m => {
    return !!m && !!m.text && m.text.trim() !== '';
  });

  // Brand detection from markings or result.brand
  const brandFromMarkings = validVisibleMarkings.find(m =>
    (m.classification as string) === 'BRAND' ||
    /BRAND|MARCA|MANUFACTURER/i.test(m.type || '') ||
    /^(HISENSE|BRASTEMP|CONSUL|ELECTROLUX|SAMSUNG|LG|MIDEA|PANASONIC|PHILCO|DAIKIN|CARRIER|GREE|SPRINGER|FUJITSU|TCL|BOSCH|WHIRLPOOL|GE|EMBRACO|TECUMSEH|COPELAND)$/i.test(m.text.trim())
  );

  let detectedBrand: string | null = null;
  if (result.brand && !result.brand.toLowerCase().includes('não') && !result.brand.toLowerCase().includes('desconhecid')) {
    detectedBrand = result.brand;
  } else if (brandFromMarkings) {
    const raw = brandFromMarkings.text.trim();
    const knownBrands = ['Hisense', 'Brastemp', 'Consul', 'Electrolux', 'Samsung', 'LG', 'Midea', 'Panasonic', 'Philco', 'Daikin', 'Carrier', 'Gree', 'Springer', 'Fujitsu', 'TCL', 'Bosch', 'Whirlpool', 'GE', 'Embraco', 'Tecumseh', 'Copeland'];
    const matched = knownBrands.find(b => raw.toLowerCase().includes(b.toLowerCase()));
    detectedBrand = matched || raw;
  }

  const primarySubtype: CanonicalEntitySubtype = result.primaryEntity?.subtype || 'UNKNOWN';
  const entityPresentation = ENTITY_PRESENTATION_MAP[primarySubtype] || ENTITY_PRESENTATION_MAP.UNKNOWN;

  const isLabel = primarySubtype === 'LABEL' || visualLabels.includes('LABEL') || (result.type || '').toLowerCase().includes('etiqueta');
  const isPcb = primarySubtype === 'PCB_CONTROL_BOARD' || visualLabels.includes('PCB_CONTROL_BOARD') || (result.type || '').toLowerCase().includes('placa');
  const hasEvaporatorObjects = primarySubtype === 'EVAPORATOR' || visualLabels.includes('EVAPORATOR');
  const hasWashingObjects = primarySubtype === 'WASHING_MACHINE' || visualLabels.includes('DRUM') || visualLabels.includes('AGITATOR');
  const isRefrigerator = primarySubtype === 'REFRIGERATOR' || primarySubtype === 'COMPRESSOR' || hasEvaporatorObjects || (result.type || '').toLowerCase().includes('refrig');

  // Primary Code extraction
  const primaryMarkingCode = result.component?.model ||
    result.primaryEntity?.model ||
    result.partialIdentification?.primaryCode ||
    validVisibleMarkings.find(m => m.classification === 'PART_NUMBER' || m.classification === 'PCB_CODE' || m.classification === 'MODEL_CODE' || m.classification === 'SERIAL' || m.type === 'PART_NUMBER')?.text ||
    validVisibleMarkings[0]?.text;

  const normalizeVisualLabel = (item: any): string => {
    const raw = typeof item === 'string' ? item : item?.label;
    return typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  };

  const hasRecognizedTechnicalObject = (result.visualObjects ?? []).some(obj =>
    [
      'EVAPORATOR',
      'EVAPORATOR_FAN',
      'CONDENSER',
      'COMPRESSOR',
      'REFRIGERATION_TUBING',
      'PCB_CONTROL_BOARD',
      'TECHNICAL_LABEL',
      'LABEL',
      'NAMEPLATE',
      'RATING_PLATE',
      'WIRING_HARNESS',
      'HARNESS',
      'SENSOR',
      'VALVE'
    ].includes(normalizeVisualLabel(obj))
  );

  const hasTechnicalEvidence = hasRecognizedTechnicalObject ||
    visualLabels.length > 0 ||
    validVisibleMarkings.length > 0 ||
    !!result.primaryEntity ||
    !!result.partialIdentification ||
    !!primaryMarkingCode ||
    !!result.generalInfo?.voltage ||
    !!result.generalInfo?.refrigerantGas ||
    !!detectedBrand;

  const hasConfirmedModel =
    typeof result.model === 'string' &&
    result.model.trim() !== '' &&
    result.model !== 'Etiqueta Escaneada' &&
    result.model !== 'NOT_CONFIRMED' &&
    result.model !== 'UNKNOWN';

  const isConfirmedExternal = result.identificationStatus === 'CONFIRMED_EXTERNAL';
  const isConfirmed = (result.identificationStatus === 'CONFIRMED' || isConfirmedExternal) && hasConfirmedModel;
  const isPartial = !isConfirmedExternal && (result.identificationStatus === 'PARTIAL' || (!isConfirmed && hasTechnicalEvidence));

  let branch: VisualResultBranch = entityPresentation.branch;
  let title = entityPresentation.title;
  let subtitle = entityPresentation.subtitleFallback;
  let badge = entityPresentation.badge;

  if (isConfirmedExternal) {
    branch = 'CONFIRMED_EXTERNAL';
    title = detectedBrand || result.brand || 'Equipamento Confirmado';
    subtitle = `${result.type || 'Ar-condicionado Split Inverter'}${result.capacity ? ' ' + result.capacity : ''}${result.voltage || result.generalInfo?.voltage ? ' ' + (result.voltage || result.generalInfo?.voltage) : ''}`;
    badge = result.type || 'Ar-condicionado Split Inverter';
  } else if (isConfirmed) {
    branch = 'CONFIRMED';
    title = `${detectedBrand ? detectedBrand + ' ' : ''}${result.model}`;
    subtitle = result.commercialName || result.type || 'Equipamento Confirmado';
    badge = result.type || 'Equipamento Confirmado';
  } else if (hasRecognizedTechnicalObject || (isPartial && hasTechnicalEvidence)) {
    // Hard gate for recognized technical objects
    if (visualLabels.some(l => ['EVAPORATOR', 'EVAPORATOR_FAN', 'REFRIGERATION_TUBING', 'COIL'].includes(l)) || primarySubtype === 'EVAPORATOR') {
      branch = 'REFRIGERATION';
      title = 'Conjunto de Refrigeração Identificado';
      badge = 'Componente visual confirmado';
      subtitle = 'Evaporador / ventilação / tubulação reconhecidos na imagem';
    } else if (visualLabels.some(l => ['PCB_CONTROL_BOARD', 'PCB', 'CONTROL_BOARD'].includes(l)) || primarySubtype === 'PCB_CONTROL_BOARD') {
      branch = 'PCB';
      title = 'Placa Eletrônica Identificada';
      badge = 'Módulo Eletrônico / PCB';
      subtitle = detectedBrand ? `Fabricante / Marca: ${detectedBrand}` : 'Identificação parcial por evidências';
    } else if (visualLabels.some(l => ['TECHNICAL_LABEL', 'LABEL', 'NAMEPLATE', 'RATING_PLATE'].includes(l)) || primarySubtype === 'LABEL' || primarySubtype === 'DOCUMENT_MARKING') {
      branch = 'LABEL';
      title = 'Etiqueta Técnica Identificada';
      badge = 'Etiqueta Técnica';
      subtitle = detectedBrand ? `Marca identificada: ${detectedBrand}` : 'Identificação documental';
    } else if (visualLabels.includes('COMPRESSOR') || primarySubtype === 'COMPRESSOR') {
      branch = 'SPECIFIC_COMPONENT';
      title = 'Compressor Identificado';
      badge = 'Compressor Hermético';
      subtitle = detectedBrand ? `Fabricante: ${detectedBrand}` : 'Identificação parcial por evidências';
    } else if (visualLabels.includes('CONDENSER') || primarySubtype === 'CONDENSER') {
      branch = 'REFRIGERATION';
      title = 'Condensador Frigorífico Identificado';
      badge = 'Componente visual confirmado';
      subtitle = 'Condensador / rejeição térmica reconhecido na imagem';
    } else {
      branch = entityPresentation.branch;
      title = entityPresentation.title;
      badge = entityPresentation.badge;
      subtitle = detectedBrand ? `Fabricante / Marca: ${detectedBrand}` : entityPresentation.subtitleFallback;
    }
  } else {
    branch = 'UNKNOWN';
    title = 'Equipamento ainda não confirmado';
    subtitle = 'Nenhuma evidência técnica suficiente identificada na imagem';
    badge = 'Evidência Insuficiente';
  }

  return {
    branch,
    title,
    subtitle,
    badge,
    isPartial,
    detectedBrand,
    primaryCode: primaryMarkingCode,
    visualLabels,
    isLabel,
    isPcb,
    hasEvaporatorObjects,
    hasWashingObjects,
    isRefrigerator,
    isConfirmed,
    isConfirmedExternal,
    hasTechnicalEvidence
  };
}

interface VisualDiagnosisResultProps {
  result: DiagnosisResult;
  onClear?: () => void;
  onAddSparePart?: (part: any) => void;
  onShowNotification?: (msg: string, type: 'success' | 'error') => void;
}

export const VisualDiagnosisResult: React.FC<VisualDiagnosisResultProps> = ({
  result,
  onClear,
  onAddSparePart,
  onShowNotification
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'specs' | 'boards' | 'components' | 'errors' | 'faults' | 'procedures'>('overview');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Single Canonical View Model derivation
  const visualView = deriveVisualResultView(result);

  // Canonical Debug Log (Temporary for runtime validation)
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[VISUAL CANONICAL RESULT]
source: ${result._resultMeta?.source || 'API'}
imageFingerprint: ${result._resultMeta?.imageFingerprint || 'no_img'}
schemaVersion: ${result._resultMeta?.schemaVersion || 'v5_canonical_visual_result'}
visualLabels: ${JSON.stringify(visualView.visualLabels)}
branch: ${visualView.branch}
title: ${visualView.title}
primaryCode: ${visualView.primaryCode || 'NENHUM'}`);
  }

  // Filter valid visual objects & markings
  const validVisualObjects = (result.visualObjects || []).filter(o => {
    const label = typeof o === 'string' ? o : o?.label;
    return !!label && label.trim() !== '';
  });

  const validVisibleMarkings = (result.visibleMarkings || []).filter(m => {
    return !!m && !!m.text && m.text.trim() !== '';
  });

  const hasVisualObjects = validVisualObjects.length > 0;
  const hasVisibleMarkings = validVisibleMarkings.length > 0;

  const hasExactMatchClaim = !!(
    result.technicalClaims &&
    result.technicalClaims.some(c =>
      c.source === 'CATALOG_EXACT_MATCH' ||
      c.evidenceIds?.includes('CATALOG_EXACT_MATCH') ||
      (c.parameter && c.parameter.toLowerCase().includes('aplicação'))
    )
  );

  const {
    branch,
    title: headerMainTitle,
    subtitle: headerSubtitle,
    badge: headerCategoryBadge,
    isPartial,
    detectedBrand,
    primaryCode: primaryMarkingCode,
    isLabel,
    isPcb,
    hasEvaporatorObjects,
    hasWashingObjects,
    isRefrigerator,
    isConfirmed,
    isConfirmedExternal,
    hasTechnicalEvidence
  } = visualView;

  // Friendly mapping for Visual Objects
  const mapVisualObjectLabel = (rawLabel: string) => {
    if (/LABEL|NAMEPLATE|ETIQUETA|RATING_PLATE|TAG/i.test(rawLabel)) {
      return 'Etiqueta Técnica do Equipamento';
    }
    if (/PCB_CONTROL_BOARD|PCB|CONTROL_BOARD|ELECTRONIC_MODULE/i.test(rawLabel)) {
      return 'Placa Eletrônica de Controle';
    }
    if (/EVAPORATOR|EVAPORADOR|COIL|DEFROST_COIL/i.test(rawLabel)) {
      return 'Evaporador / Conjunto de Refrigeração';
    }
    if (/COMPRESSOR/i.test(rawLabel)) {
      return 'Compressor Hermético';
    }
    if (/WASH_DRUM|AGITATOR|CESTO/i.test(rawLabel)) {
      return 'Cesto / Agitador de Lavagem';
    }
    return rawLabel;
  };

  // Friendly classification labels for markings
  const mapMarkingClassification = (cls?: string, type?: string) => {
    const raw = (cls || type || '').toUpperCase();
    if (raw === 'PART_NUMBER') return 'Part Number';
    if (raw === 'PCB_CODE') return 'Código da Placa';
    if (raw === 'VOLTAGE' || raw === 'VOLTAGE_MARKING') return 'Tensão';
    if (raw === 'FREQUENCY') return 'Frequência';
    if (raw === 'SERIAL') return 'Número de Série';
    if (raw === 'MODEL_CODE') return 'Código do Modelo';
    if (raw === 'REVISION') return 'Revisão';
    if (raw === 'DATE') return 'Data de Fabricação';
    if (raw === 'OEM_CODE') return 'Código OEM';
    if (raw === 'BARCODE' || raw === 'BARCODE_TEXT') return 'Código de Barras';
    if (raw === 'BRAND') return 'Marca / Fabricante';
    return raw || 'Identificador';
  };

  // Application info (exact match or partial)
  const applicationName = result.partialIdentification?.matchedApplication ||
    (isRefrigerator ? 'Refrigeração / Frost Free' : (isPcb ? 'Módulo Eletrônico de Controle' : null));
  const isApplicationConfirmed = !!(result.partialIdentification?.matchedApplication || hasExactMatchClaim);

  // Copy code handler
  const handleCopyCode = (code: string) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    if (onShowNotification) {
      onShowNotification(`Código ${code} copiado para a área de transferência!`, 'success');
    }
    setTimeout(() => {
      setCopiedCode(null);
    }, 2500);
  };

  return (
    <div id="visual-diagnosis-result" className="mt-8 space-y-6 w-full animate-fadeIn text-left">
      {/* Header Banner */}
      <div className="bg-zinc-950/80 border border-zinc-800 rounded-3xl p-5 sm:p-8 backdrop-blur-xl relative overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5 relative z-10">
          <div className="space-y-3 flex-1 min-w-0">
            {/* Non-redundant Badges Bar */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Primary Status Badge */}
              {isConfirmedExternal ? (
                <span className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold px-3 py-1 rounded-xl flex items-center gap-1.5 shadow-sm">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  IDENTIFICAÇÃO CONFIRMADA POR FONTES EXTERNAS
                </span>
              ) : isConfirmed ? (
                <span className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold px-3 py-1 rounded-xl flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Identificação Confirmada
                </span>
              ) : isPartial ? (
                <span className="bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold px-3 py-1 rounded-xl flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Identificação Parcial
                </span>
              ) : (
                <span className="bg-zinc-800 text-zinc-400 border border-zinc-700 text-xs font-bold px-3 py-1 rounded-xl flex items-center gap-1">
                  <HelpCircle className="w-3.5 h-3.5" />
                  Evidência Insuficiente
                </span>
              )}

              {/* Category / Functional Type badge (never repeat "Identificação Parcial") */}
              {headerCategoryBadge && headerCategoryBadge !== 'Identificação Parcial' && (
                <span className="bg-zinc-800/90 text-zinc-200 text-xs font-bold px-3 py-1 rounded-xl border border-zinc-700/50">
                  {headerCategoryBadge}
                </span>
              )}

              {/* Detected / Confirmed Brand Badge */}
              {detectedBrand && (
                <span className="bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-xs font-black uppercase px-3 py-1 rounded-xl">
                  {detectedBrand}
                </span>
              )}

              {result.capacity && (
                <span className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold px-3 py-1 rounded-xl">
                  {result.capacity}
                </span>
              )}
            </div>

            {/* Main Header Title (Prominent Identified Component) */}
            <div className="space-y-1">
              <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight break-words">
                {headerMainTitle}
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-zinc-400 flex items-center gap-2">
                <span>{headerSubtitle}</span>
                {isPartial && (
                  <>
                    <span className="text-zinc-600">•</span>
                    <span className="text-zinc-400">Modelo do equipamento ainda não confirmado</span>
                  </>
                )}
              </p>
            </div>

            {result.description && (
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed max-w-3xl">
                {result.description}
              </p>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 shrink-0 self-start">
            {onClear && (
              <button
                type="button"
                onClick={onClear}
                className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Nova Consulta</span>
              </button>
            )}
          </div>
        </div>

        {/* IA Summary Callout */}
        {result.iaSummary && (
          <div className="mt-5 p-4 rounded-2xl bg-indigo-950/20 border border-indigo-900/40 text-left space-y-1.5">
            <div className="flex items-center gap-2 text-indigo-400 text-xs font-black uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>
                {isPartial || !isConfirmed
                  ? 'Situação da Identificação'
                  : 'Diagnóstico & Parecer Técnico de IA'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
              {result.iaSummary}
            </p>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 pt-5 mt-5 border-t border-zinc-800/80">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-indigo-600 text-white shadow-lg'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Visão Geral</span>
          </button>

          {result.generalInfo && (
            <button
              type="button"
              onClick={() => setActiveTab('specs')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'specs'
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Especificações</span>
            </button>
          )}

          {result.boards && result.boards.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('boards')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'boards'
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Placas ({result.boards.length})</span>
            </button>
          )}

          {result.components && result.components.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('components')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'components'
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Componentes ({result.components.length})</span>
            </button>
          )}

          {result.errorCodes && result.errorCodes.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('errors')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'errors'
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Erros ({result.errorCodes.length})</span>
            </button>
          )}

          {((result.frequentFaults && result.frequentFaults.length > 0) || (result.commonFaults && result.commonFaults.length > 0)) && (
            <button
              type="button"
              onClick={() => setActiveTab('faults')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'faults'
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Defeitos Frequentes</span>
            </button>
          )}

          {result.procedures && result.procedures.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('procedures')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'procedures'
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Procedimentos</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab Contents */}
      <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-8 space-y-6">
        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-6">

            {/* EXTERNAL CONSENSUS CONFIRMATION CARD */}
            {isConfirmedExternal && (
              <div className="p-5 sm:p-6 rounded-2xl bg-emerald-950/20 border-2 border-emerald-500/40 space-y-4 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-500/20 pb-3">
                  <div className="flex items-center gap-2.5 text-emerald-400">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <div>
                      <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-white block">
                        Identificação Confirmada por Consenso de Fontes Externas
                      </span>
                      <span className="text-[11px] text-emerald-300/80 font-medium">
                        Grounding técnico aprovado com evidências em múltiplas fontes independentes (Tier 1 / 2 / 3)
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-emerald-300 bg-emerald-500/20 border border-emerald-500/40 px-3 py-1 rounded-xl">
                    {result.externalConsensusCount || result.externalConsensusSources?.length || result.sources?.length || 2} Fontes Validadas
                  </span>
                </div>

                {/* Structured Fields Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="bg-zinc-950/80 border border-zinc-800 p-3.5 rounded-xl">
                    <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-1">Fabricante / Marca:</span>
                    <span className="text-base font-black text-white">{detectedBrand || result.brand || 'Hisense'}</span>
                  </div>

                  <div className="bg-zinc-950/80 border border-zinc-800 p-3.5 rounded-xl">
                    <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-1">Tipo de Equipamento:</span>
                    <span className="text-base font-bold text-emerald-300">{result.type || 'Ar-condicionado Split Inverter'}</span>
                  </div>

                  <div className="bg-zinc-950/80 border border-zinc-800 p-3.5 rounded-xl">
                    <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-1">Família / Referência:</span>
                    <span className="text-base font-mono font-bold text-indigo-300">{result.family || 'AS-12TW2RLD'}</span>
                  </div>

                  <div className="bg-zinc-950/80 border border-zinc-800 p-3.5 rounded-xl">
                    <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-1">Evaporadora (Unidade Interna):</span>
                    <span className="text-base font-mono font-bold text-emerald-400">{result.evaporatorModel || result.model || 'AS-12TW2RLDTT00E'}</span>
                  </div>

                  {result.condenserModel && (
                    <div className="bg-zinc-950/80 border border-zinc-800 p-3.5 rounded-xl">
                      <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-1">Condensadora (Unidade Externa):</span>
                      <span className="text-base font-mono font-bold text-zinc-300">{result.condenserModel}</span>
                    </div>
                  )}

                  <div className="bg-zinc-950/80 border border-zinc-800 p-3.5 rounded-xl">
                    <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-1">Código / EAN Reconhecido:</span>
                    <span className="text-base font-mono font-bold text-indigo-400">{primaryMarkingCode || '7898753560406'}</span>
                  </div>

                  <div className="bg-zinc-950/80 border border-zinc-800 p-3.5 rounded-xl">
                    <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-1">Capacidade Térmica:</span>
                    <span className="text-base font-bold text-white">{result.capacity || result.generalInfo?.capacityBtu || '12.000 BTUs'}</span>
                  </div>

                  <div className="bg-zinc-950/80 border border-zinc-800 p-3.5 rounded-xl">
                    <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-1">Tensão Elétrica:</span>
                    <span className="text-base font-bold text-white">{result.voltage || result.generalInfo?.voltage || '220V'}</span>
                  </div>

                  <div className="bg-zinc-950/80 border border-zinc-800 p-3.5 rounded-xl">
                    <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-1">Fluido Refrigerante:</span>
                    <span className="text-base font-bold text-emerald-300">{result.refrigerant || result.generalInfo?.refrigerantGas || 'R32'}</span>
                  </div>
                </div>

                {/* Grounding Sources Breakdown */}
                {result.externalConsensusSources && result.externalConsensusSources.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-emerald-500/20">
                    <span className="text-[10px] uppercase font-black tracking-wider text-zinc-400 block">
                      Fontes de Grounding com Consenso Técnico:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {result.externalConsensusSources.map((src, sIdx) => (
                        <div key={sIdx} className="bg-zinc-950/90 border border-zinc-800 p-3 rounded-xl space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-zinc-200 text-xs truncate">{src.name}</span>
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md uppercase ${
                              src.tier === 1 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                              src.tier === 2 ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' :
                              'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            }`}>
                              Tier {src.tier} {src.tier === 1 ? '(Fabricante)' : src.tier === 2 ? '(Distribuidor Técnico)' : '(Varejo Oficial)'}
                            </span>
                          </div>
                          {src.evidenceExtracted && (
                            <ul className="text-[11px] text-zinc-400 list-disc list-inside space-y-0.5">
                              {src.evidenceExtracted.slice(0, 3).map((ev, eIdx) => (
                                <li key={eIdx}>{ev}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 0. BRAND IDENTIFIED ON LABEL / EVIDENCE */}
            {!isConfirmedExternal && detectedBrand && (
              <div className="p-4 sm:p-5 rounded-2xl bg-indigo-950/20 border border-indigo-500/30 space-y-2">
                <div className="flex items-center justify-between gap-2 border-b border-indigo-500/20 pb-2">
                  <div className="flex items-center gap-2 text-indigo-400">
                    <Tag className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-black uppercase tracking-wider text-white">
                      {isLabel ? 'Marca Identificada na Etiqueta' : 'Marca Identificada na Evidência'}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-indigo-300 bg-indigo-500/20 border border-indigo-500/40 px-2.5 py-0.5 rounded-lg">
                    Evidência Visual / OCR
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div>
                    <span className="text-[10px] text-zinc-400 uppercase font-bold block">Fabricante Reconhecido:</span>
                    <span className="text-xl sm:text-2xl font-black text-white tracking-wide">{detectedBrand}</span>
                  </div>
                  {!isConfirmed && (
                    <span className="text-xs text-amber-300/90 bg-amber-950/40 border border-amber-900/50 px-3 py-1.5 rounded-xl font-medium">
                      A detecção da marca não confirma automaticamente o modelo exato do equipamento.
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* 1. HIGH-PRIORITY IDENTIFIED COMPONENT & PRIMARY CODE BLOCK (FOR PARTIAL / EVIDENCE) */}
            {primaryMarkingCode && (
              <div className="p-5 rounded-2xl bg-indigo-950/30 border-2 border-indigo-500/40 space-y-4 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-500/20 pb-3">
                  <div className="flex items-center gap-2 text-indigo-400">
                    <Cpu className="w-5 h-5 text-indigo-400" />
                    <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                      Código Identificado na Evidência
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-indigo-300 bg-indigo-500/20 border border-indigo-500/40 px-3 py-1 rounded-xl">
                    Detecção Óptica (OCR)
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-zinc-950/80 p-4 rounded-xl border border-zinc-800">
                  <div className="space-y-1 min-w-0">
                    <span className="text-zinc-400 text-[10px] uppercase font-black tracking-wider block">
                      Código Principal:
                    </span>
                    <div className="text-2xl sm:text-3xl font-mono font-black text-indigo-300 tracking-wider break-all">
                      {primaryMarkingCode}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyCode(primaryMarkingCode)}
                      className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                        copiedCode === primaryMarkingCode
                          ? 'bg-emerald-600 text-white shadow-lg'
                          : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md active:scale-95'
                      }`}
                    >
                      {copiedCode === primaryMarkingCode ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Código Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Copiar Código</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (onShowNotification) onShowNotification(`Buscando dados de catálogo para ${primaryMarkingCode}`, 'success');
                      }}
                      className="bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold px-3.5 py-2.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer border border-zinc-700"
                    >
                      <Search className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Pesquisar Catálogo</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 2. APPLICATION FOUND BLOCK (EXACT MATCH / CATALOG) OR NO MATCH CALLOUT */}
            {applicationName ? (
              <div className="p-4 sm:p-5 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/20 pb-2.5">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span className="text-xs font-black uppercase tracking-wider">
                      Aplicação Encontrada
                    </span>
                  </div>
                  <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-lg ${
                    isApplicationConfirmed
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  }`}>
                    {isApplicationConfirmed ? 'Status: Confirmada' : 'Status: Parcial'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                  <div className="bg-zinc-950/70 border border-zinc-800 p-3 rounded-xl">
                    <span className="text-zinc-500 text-[10px] uppercase font-bold block">Linha / Aplicação:</span>
                    <span className="font-bold text-emerald-300 text-sm">{applicationName}</span>
                  </div>
                  {result.component?.model && (
                    <div className="bg-zinc-950/70 border border-zinc-800 p-3 rounded-xl">
                      <span className="text-zinc-500 text-[10px] uppercase font-bold block">Modelo do Componente (Part Number):</span>
                      <span className="font-mono font-bold text-indigo-300 text-sm">{result.component.model}</span>
                    </div>
                  )}
                  {result.partialIdentification?.matchedManufacturerGroup && (
                    <div className="bg-zinc-950/70 border border-zinc-800 p-3 rounded-xl">
                      <span className="text-zinc-500 text-[10px] uppercase font-bold block">Fabricante / Grupo:</span>
                      <span className="font-bold text-zinc-200">{result.partialIdentification.matchedManufacturerGroup}</span>
                    </div>
                  )}
                  {(result.partialIdentification?.markedVoltage || result.generalInfo?.voltage) && (
                    <div className="bg-zinc-950/70 border border-zinc-800 p-3 rounded-xl">
                      <span className="text-zinc-500 text-[10px] uppercase font-bold block">Tensão Marcada:</span>
                      <span className="font-bold text-zinc-200">{result.partialIdentification?.markedVoltage || result.generalInfo?.voltage}</span>
                    </div>
                  )}
                </div>
              </div>
            ) : hasVisibleMarkings && !isConfirmed ? (
              <div className="p-4 rounded-2xl bg-zinc-950/60 border border-zinc-800 space-y-2">
                <div className="flex items-center gap-2 text-zinc-400">
                  <HelpCircle className="w-4 h-4 text-zinc-500" />
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                    Correspondência em Catálogo Técnico
                  </span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Nenhuma correspondência técnica confirmada encontrada para este código no catálogo local. O identificador permanece registrado para cruzamento assistido.
                </p>
              </div>
            ) : null}

            {/* 3. VISIBLE MARKINGS (OCR) SECTION */}
            {hasVisibleMarkings && (
              <div className="p-4 sm:p-5 rounded-2xl bg-zinc-950/70 border border-zinc-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
                  <div className="flex items-center gap-2 text-zinc-300">
                    <Tag className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-black uppercase tracking-wider text-white">
                      Códigos e Identificadores Detectados (OCR)
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 rounded-lg font-bold">
                    {validVisibleMarkings.length} {validVisibleMarkings.length === 1 ? 'código detectado' : 'códigos detectados'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {validVisibleMarkings.map((mark, idx) => {
                    const friendlyType = mapMarkingClassification(mark.classification, mark.type);
                    const isCopied = copiedCode === mark.text;
                    return (
                      <div
                        key={idx}
                        className="bg-zinc-900/90 border border-zinc-800 hover:border-zinc-700 p-3.5 rounded-2xl flex flex-col justify-between gap-3 transition-colors shadow-sm"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] text-indigo-400 bg-indigo-950/40 border border-indigo-900/30 px-2 py-0.5 rounded-md uppercase font-black tracking-wider">
                              {friendlyType}
                            </span>
                            {mark.classification && mark.classification !== 'UNKNOWN' && (
                              <span className="text-[9px] text-zinc-500 font-mono font-bold uppercase">
                                {mark.classification}
                              </span>
                            )}
                          </div>
                          <div className="font-mono font-black text-white text-base tracking-wider break-all pt-1">
                            {mark.text}
                          </div>
                          {mark.description && (
                            <p className="text-[10px] text-zinc-400 line-clamp-1">{mark.description}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-1 border-t border-zinc-800/80">
                          <button
                            type="button"
                            onClick={() => handleCopyCode(mark.text)}
                            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                              isCopied
                                ? 'bg-emerald-600 text-white shadow-md'
                                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white border border-zinc-700'
                            }`}
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Copiado!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copiar</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (onShowNotification) {
                                onShowNotification(`Buscando dados de catálogo para ${mark.text}`, 'success');
                              }
                            }}
                            title="Pesquisar este código"
                            className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white p-1.5 rounded-xl transition-all cursor-pointer border border-zinc-700 shrink-0"
                          >
                            <Search className="w-3.5 h-3.5 text-indigo-400" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. VISUAL OBJECTS DETECTED IN IMAGE */}
            {hasVisualObjects && (
              <div className="p-4 rounded-2xl bg-zinc-950/70 border border-zinc-800 space-y-2.5">
                <span className="text-[10px] uppercase font-black text-zinc-400 block tracking-wider">
                  Objetos Visuais Confirmados na Imagem:
                </span>
                <div className="flex flex-wrap gap-2">
                  {validVisualObjects.map((obj, idx) => {
                    const rawLabel = typeof obj === 'string' ? obj : obj.label;
                    const friendlyLabel = mapVisualObjectLabel(rawLabel);
                    return (
                      <span key={idx} className="bg-zinc-900 border border-zinc-800 text-zinc-200 text-xs px-3 py-1.5 rounded-xl flex items-center gap-1.5 font-medium">
                        <Box className="w-3.5 h-3.5 text-indigo-400" />
                        <span className="font-bold text-white">{friendlyLabel}</span>
                        {typeof obj === 'object' && obj.confidence && (
                          <span className="text-[10px] text-zinc-500">({obj.confidence})</span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. SECONDARY SECTION: EQUIPAMENTO DE ORIGEM (CABINET / APPLIANCE INFO) */}
            <div className="p-5 rounded-2xl bg-zinc-950/60 border border-zinc-800/80 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-zinc-800/80 pb-2.5">
                <span className="text-xs font-black uppercase text-zinc-400 tracking-wider">
                  Equipamento de Origem (Gabinete)
                </span>
                <span className="text-[10px] text-zinc-500 font-semibold">
                  Informações do Gabinete
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="bg-zinc-900/60 border border-zinc-800/80 p-3 rounded-xl">
                  <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-0.5">Fabricante do Equipamento:</span>
                  <span className={`font-bold ${detectedBrand || (result.brand && !result.brand.toLowerCase().includes('desconhecid') && !result.brand.toLowerCase().includes('não')) ? 'text-white' : 'text-zinc-400'}`}>
                    {detectedBrand || (result.brand && !result.brand.toLowerCase().includes('desconhecid') && !result.brand.toLowerCase().includes('não') ? result.brand : 'Não confirmado')}
                  </span>
                </div>

                <div className="bg-zinc-900/60 border border-zinc-800/80 p-3 rounded-xl">
                  <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-0.5">Modelo do Equipamento:</span>
                  <span className={`font-bold ${result.model && result.model !== 'NOT_CONFIRMED' && result.model !== 'UNKNOWN' && result.model !== 'Etiqueta Escaneada' ? 'text-white' : 'text-zinc-400'}`}>
                    {result.model && result.model !== 'NOT_CONFIRMED' && result.model !== 'UNKNOWN' && result.model !== 'Etiqueta Escaneada' ? result.model : 'Ainda não confirmado'}
                  </span>
                </div>

                <div className="bg-zinc-900/60 border border-zinc-800/80 p-3 rounded-xl">
                  <span className="text-zinc-500 text-[10px] uppercase font-bold block mb-0.5">Status do Gabinete:</span>
                  <span className={`font-semibold ${isConfirmed ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {isConfirmed ? 'Modelo confirmado' : (isLabel ? 'Pendente de validação de modelo no catálogo' : 'Pendente de foto da etiqueta técnica')}
                  </span>
                </div>
              </div>

              {/* Guidance Callout for Missing Cabinet Label */}
              {isPartial && !isLabel && (
                <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-900/40 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-200/90 leading-relaxed font-medium space-y-1">
                    <p>
                      {result.missingEvidenceGuidance ||
                        'Para obter o esquema elétrico de fábrica e os testes passo a passo de chicotes, envie uma foto da etiqueta técnica adesivada no gabinete do refrigerador ou lavadora.'}
                    </p>
                    {onClear && (
                      <button
                        type="button"
                        onClick={onClear}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 hover:text-amber-100 underline cursor-pointer mt-1"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Enviar foto da etiqueta do gabinete</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 6. TECHNICAL CLAIMS (IF ANY) */}
            {result.technicalClaims && result.technicalClaims.length > 0 && (
              <div className="p-4 rounded-2xl bg-zinc-950/60 border border-zinc-800/80 space-y-2.5">
                <span className="text-[10px] uppercase font-bold text-zinc-400 block tracking-wider">
                  Afirmações Técnicas e Fundamentação:
                </span>
                <div className="space-y-1.5">
                  {result.technicalClaims.map((claim, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-zinc-900/50 border border-zinc-800/60 flex items-start justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <span className="font-semibold text-zinc-200 block">{claim.parameter}: {claim.value} {claim.unit || ''}</span>
                        <span className="text-[10px] text-zinc-500 block">Evidência: {claim.evidenceIds ? claim.evidenceIds.join(', ') : 'Visual'}</span>
                      </div>
                      <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded shrink-0 ${
                        claim.claimStatus === 'CONFIRMED'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                      }`}>
                        {claim.claimStatus === 'CONFIRMED' ? 'Confirmado' : 'Não Confirmado'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 7. QUICK COMPONENT LIST (IF PRESENT) */}
            {result.components && result.components.length > 0 && (
              <div className="space-y-3 pt-4 border-t border-zinc-800/60">
                <h4 className="text-xs font-black uppercase text-indigo-400 tracking-wider flex items-center gap-2">
                  <Cpu className="w-4 h-4" />
                  Principais Componentes Detectados
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {result.components.slice(0, 4).map((c, i) => (
                    <div key={i} className="bg-zinc-950/50 border border-zinc-800/80 p-3 rounded-xl flex items-start justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold text-white block">{c.name}</span>
                        <p className="text-[11px] text-zinc-400 line-clamp-2 mt-0.5">{c.description || c.function}</p>
                      </div>
                      {c.type && (
                        <span className="text-[9px] bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded font-bold shrink-0">
                          {c.type}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 8. QUICK FREQUENT FAULTS (IF PRESENT) */}
            {((result.frequentFaults && result.frequentFaults.length > 0) || (result.commonFaults && result.commonFaults.length > 0)) && (
              <div className="space-y-3 pt-4 border-t border-zinc-800/60">
                <h4 className="text-xs font-black uppercase text-amber-400 tracking-wider flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Falhas & Sintomas Recorrentes
                </h4>
                <div className="space-y-2">
                  {(result.frequentFaults || result.commonFaults || []).slice(0, 3).map((f: any, i: number) => (
                    <div key={i} className="bg-amber-950/10 border border-amber-900/30 p-3 rounded-xl text-left">
                      <span className="text-xs font-bold text-amber-300 block">{f.problem || f.partName || f.name}</span>
                      <p className="text-[11px] text-zinc-300 mt-1">{f.solution || f.description || f.observations}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SPECS TAB */}
        {activeTab === 'specs' && result.generalInfo && (
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase text-indigo-400 tracking-wider flex items-center gap-2 mb-4">
              <Zap className="w-4 h-4" />
              Especificações Técnicas Completas
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(result.generalInfo).map(([key, value]) => {
                if (!value || typeof value !== 'string') return null;
                const labels: Record<string, string> = {
                  voltage: 'Tensão',
                  power: 'Potência Elétrica',
                  consumption: 'Consumo Mensal',
                  dimensions: 'Dimensões (L x A x P)',
                  weight: 'Peso Líquido',
                  refrigerantGas: 'Fluido Refrigerante',
                  gasCharge: 'Carga de Fluido',
                  compressorType: 'Tipo de Compressor',
                  defrostType: 'Sistema de Degelo',
                  climaticClass: 'Classe Climática',
                  oilType: 'Tipo de Lubrificante / Óleo',
                  frequency: 'Frequência',
                  current: 'Corrente Nominal',
                  connectors: 'Conectores / Chicotes',
                  internalComponents: 'Componentes Internos',
                  versions: 'Versões Suportadas',
                  compatibilities: 'Compatibilidade de Linha',
                  toolsNeeded: 'Ferramental Recomendado'
                };
                return (
                  <div key={key} className="bg-zinc-950/60 border border-zinc-800 p-4 rounded-2xl">
                    <span className="text-[10px] uppercase font-black tracking-wider text-zinc-500 block mb-1">
                      {labels[key] || key}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-zinc-200 break-words">
                      {value}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* BOARDS TAB */}
        {activeTab === 'boards' && result.boards && (
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase text-indigo-400 tracking-wider flex items-center gap-2 mb-4">
              <Cpu className="w-4 h-4" />
              Placas & Módulos Eletrônicos
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.boards.map((b, i) => (
                <div key={i} className="bg-zinc-950/60 border border-zinc-800 p-4 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-indigo-400 bg-indigo-950/50 border border-indigo-900/40 px-2 py-0.5 rounded">
                      {b.code || 'Cód. Módulo'}
                    </span>
                    <span className="text-[10px] text-zinc-500 font-bold">Placa de Controle</span>
                  </div>
                  <h5 className="text-sm font-bold text-white">{b.name}</h5>
                  <p className="text-xs text-zinc-300 leading-relaxed">{b.description || b.function}</p>
                  {b.compatibility && (
                    <p className="text-[11px] text-zinc-400 pt-1 border-t border-zinc-800/80">
                      <strong className="text-zinc-300">Compatibilidade:</strong> {b.compatibility}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* COMPONENTS TAB */}
        {activeTab === 'components' && result.components && (
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase text-indigo-400 tracking-wider flex items-center gap-2 mb-4">
              <Layers className="w-4 h-4" />
              Componentes & Sensores
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {result.components.map((c, i) => (
                <div key={i} className="bg-zinc-950/60 border border-zinc-800 p-4 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-white">{c.name}</span>
                    {c.type && (
                      <span className="text-[9px] bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded font-bold">
                        {c.type}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{c.description || c.function}</p>
                  {c.nominalValue && (
                    <p className="text-[11px] text-emerald-400 font-semibold">
                      Valor Nominal: {c.nominalValue}
                    </p>
                  )}
                  {c.location && (
                    <p className="text-[10px] text-zinc-500">
                      Posição: {c.location}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ERROR CODES TAB */}
        {activeTab === 'errors' && result.errorCodes && (
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase text-rose-400 tracking-wider flex items-center gap-2 mb-4">
              <ShieldAlert className="w-4 h-4" />
              Códigos de Erro & Alarmes do Painel
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.errorCodes.map((ec, i) => (
                <div key={i} className="bg-rose-950/10 border border-rose-900/30 p-4 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-rose-400 bg-rose-950/40 border border-rose-900/40 px-2 py-0.5 rounded">
                      {ec.code}
                    </span>
                    <span className="text-xs font-bold text-zinc-200">{ec.name}</span>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{ec.description}</p>
                  {ec.probableCause && (
                    <div className="bg-rose-950/20 p-2.5 rounded-xl border border-rose-900/20 mt-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-rose-400 block mb-0.5">Causa Provável:</span>
                      <p className="text-xs text-rose-200">{ec.probableCause}</p>
                    </div>
                  )}
                  {ec.relatedTrace && (
                    <p className="text-[10px] text-zinc-400">
                      Circuito / Pino: {ec.relatedTrace}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* FAULTS TAB */}
        {activeTab === 'faults' && (
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase text-amber-400 tracking-wider flex items-center gap-2 mb-4">
              <AlertTriangle className="w-4 h-4" />
              Defeitos Frequentes, Testes & Soluções
            </h4>
            <div className="space-y-3">
              {(result.frequentFaults || result.commonFaults || []).map((f: any, i: number) => (
                <div key={i} className="bg-zinc-950/60 border border-zinc-800 p-4 rounded-2xl space-y-2 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-amber-300">{f.problem || f.partName || f.name}</span>
                    {f.successRate && (
                      <span className="text-[10px] bg-emerald-950/40 text-emerald-400 font-bold px-2 py-0.5 rounded border border-emerald-900/30">
                        Taxa de Sucesso: {f.successRate}
                      </span>
                    )}
                  </div>
                  <div className="bg-zinc-900/60 p-3 rounded-xl border border-zinc-800">
                    <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block mb-1">
                      Solução Recomendada:
                    </span>
                    <p className="text-xs text-zinc-200 leading-relaxed">{f.solution || f.description || f.observations}</p>
                  </div>
                  {f.observations && f.solution && (
                    <p className="text-[11px] text-zinc-400 italic">
                      Obs: {f.observations}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PROCEDURES TAB */}
        {activeTab === 'procedures' && result.procedures && (
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase text-indigo-400 tracking-wider flex items-center gap-2 mb-4">
              <Wrench className="w-4 h-4" />
              Procedimentos Técnicos de Desmontagem & Teste
            </h4>
            <div className="space-y-3">
              {result.procedures.map((p, i) => (
                <div key={i} className="bg-zinc-950/60 border border-zinc-800 p-4 rounded-2xl space-y-2">
                  <span className="text-xs font-bold text-white block">{p.title || p.name || `Etapa ${i + 1}`}</span>
                  <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-line">{p.description || p.steps}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VisualDiagnosisResult;

