import JSZip from 'jszip';
import { GlobalKnowledgeCategory } from '../types/globalKnowledge';

export interface ExtractedBatchItem {
  id: string;
  fileName: string;
  filePath: string;
  fileSizeMb: number;
  blob: Blob;
  dataUrl?: string;
  detectedTitle: string;
  detectedBrand: string;
  detectedCategory: GlobalKnowledgeCategory;
  detectedModel: string;
  detectedLine: string;
  detectedDescription: string;
  status: 'pending' | 'processing' | 'indexed' | 'error';
  errorMessage?: string;
}

const BRANDS_LIST = [
  'Brastemp', 'Electrolux', 'Consul', 'Samsung', 'LG', 'Midea', 'Panasonic',
  'Carrier', 'Fujitsu', 'Philco', 'Springer', 'Gree', 'Daikin', 'Elgin',
  'Komeco', 'Dako', 'Continental', 'Bosch', 'Esmaltec', 'Mueller', 'Metalfrio',
  'Gelopar', 'Fricon', 'Hussmann', 'Agratto', 'Hitachi', 'Toshiba', 'Trane'
];

export async function processFilesOrArchives(
  files: FileList | File[],
  onProgress?: (current: number, total: number, message: string) => void
): Promise<ExtractedBatchItem[]> {
  const items: ExtractedBatchItem[] = [];
  const fileArray = Array.from(files);
  const totalInputFiles = fileArray.length;

  for (let i = 0; i < totalInputFiles; i++) {
    const file = fileArray[i];
    const ext = file.name.split('.').pop()?.toLowerCase() || '';

    if (onProgress) {
      onProgress(i + 1, totalInputFiles, `Analisando "${file.name}"...`);
    }

    if (ext === 'zip' || ext === 'rar') {
      try {
        const zipItems = await extractZipArchive(file, onProgress);
        items.push(...zipItems);
      } catch (err) {
        console.warn('Erro ao descompactar pacote zip/rar via JSZip:', err);
        // Fallback: handle as single compressed file
        items.push(createSingleBatchItem(file, file.name));
      }
    } else {
      // Direct PDF, DOCX, XLSX, TXT file
      items.push(createSingleBatchItem(file, file.webkitRelativePath || file.name));
    }
  }

  return items;
}

async function extractZipArchive(
  archiveFile: File,
  onProgress?: (current: number, total: number, message: string) => void
): Promise<ExtractedBatchItem[]> {
  const zip = new JSZip();
  const loadedZip = await zip.loadAsync(archiveFile);
  const zipEntries = Object.keys(loadedZip.files).filter(path => {
    const isDir = loadedZip.files[path].dir;
    const lower = path.toLowerCase();
    return !isDir && !lower.includes('__macosx') && !lower.includes('.ds_store');
  });

  const extracted: ExtractedBatchItem[] = [];
  const totalEntries = zipEntries.length;

  for (let idx = 0; idx < totalEntries; idx++) {
    const filePath = zipEntries[idx];
    const zipObj = loadedZip.files[filePath];
    const fileName = filePath.split('/').pop() || filePath;

    if (onProgress) {
      onProgress(idx + 1, totalEntries, `Extraindo do lote: ${fileName}...`);
    }

    try {
      const blob = await zipObj.async('blob');
      const virtualFile = new File([blob], fileName, { type: blob.type || 'application/pdf' });
      extracted.push(createSingleBatchItem(virtualFile, filePath));
    } catch (e) {
      console.warn(`Erro ao extrair "${filePath}":`, e);
    }
  }

  return extracted;
}

function createSingleBatchItem(file: File | Blob, fullPath: string): ExtractedBatchItem {
  const fileName = fullPath.split('/').pop() || (file instanceof File ? file.name : 'documento.pdf');
  const sizeMb = Number((file.size / (1024 * 1024)).toFixed(2)) || 0.1;

  const parsed = parsePathAndNameMetadata(fullPath, fileName);

  return {
    id: 'batch_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 7),
    fileName,
    filePath: fullPath,
    fileSizeMb: sizeMb,
    blob: file instanceof File ? file : file,
    detectedTitle: parsed.title,
    detectedBrand: parsed.brand,
    detectedCategory: parsed.category,
    detectedModel: parsed.model,
    detectedLine: parsed.line,
    detectedDescription: parsed.description,
    status: 'pending'
  };
}

export function parsePathAndNameMetadata(fullPath: string, fileName: string): {
  title: string;
  brand: string;
  category: GlobalKnowledgeCategory;
  model: string;
  line: string;
  description: string;
} {
  const pathParts = fullPath.split(/[\/\\]+/).filter(Boolean);
  const rawCleanName = fileName.replace(/\.[^/.]+$/, '');
  const normPath = fullPath.toLowerCase();

  // 1. Detect Brand
  let detectedBrand = 'Geral';
  for (const b of BRANDS_LIST) {
    if (normPath.includes(b.toLowerCase())) {
      detectedBrand = b;
      break;
    }
  }

  // 2. Detect Category
  let detectedCategory: GlobalKnowledgeCategory = 'manuals';
  if (normPath.includes('diagram') || normPath.includes('esquema') || normPath.includes('eletrico') || normPath.includes('circuito')) {
    detectedCategory = 'diagrams';
  } else if (normPath.includes('boletim') || normPath.includes('circular') || normPath.includes('alerta') || normPath.includes('informativo')) {
    detectedCategory = 'technical_bulletins';
  } else if (normPath.includes('erro') || normPath.includes('codigo') || normPath.includes('alarme') || normPath.includes('pisca')) {
    detectedCategory = 'error_codes';
  } else if (normPath.includes('placa') || normPath.includes('modulo') || normPath.includes('inversor') || normPath.includes('componente')) {
    detectedCategory = 'components';
  } else if (normPath.includes('procedimento') || normPath.includes('teste') || normPath.includes('autoteste') || normPath.includes('medicao')) {
    detectedCategory = 'procedures';
  }

  // 3. Detect Model
  let detectedModel = 'Geral';
  // Common appliance/HVAC model patterns: BRM45, CWL10, DF52, LTA15, AR12B, KFR35, etc.
  const modelRegex = /\b([A-Z]{1,4}\d{2,4}[A-Z0-9-]*)\b/gi;
  const matches = rawCleanName.match(modelRegex) || fullPath.match(modelRegex);
  if (matches && matches.length > 0) {
    // Filter out common non-model words
    const validMatches = matches.filter(m => !['PDF', 'DOC', 'TXT', 'ZIP', 'RAR', 'V1', 'V2', '2023', '2024', '2025', '2026'].includes(m.toUpperCase()));
    if (validMatches.length > 0) {
      detectedModel = validMatches[0].toUpperCase();
    }
  }

  // 4. Detect Equipment Line
  let detectedLine = 'Linha Geral';
  if (normPath.includes('refrigerador') || normPath.includes('geladeira') || normPath.includes('freezer') || normPath.includes('duplex')) {
    detectedLine = 'Refrigeradores';
  } else if (normPath.includes('lavadora') || normPath.includes('tanquinho')) {
    detectedLine = 'Lavadoras';
  } else if (normPath.includes('lava e seca') || normPath.includes('secadora') || normPath.includes('lava_e_seca')) {
    detectedLine = 'Lava e Seca';
  } else if (normPath.includes('ar') || normPath.includes('split') || normPath.includes('inverter') || normPath.includes('hvac')) {
    detectedLine = 'Ar Condicionado';
  } else if (normPath.includes('microondas') || normPath.includes('micro-ondas')) {
    detectedLine = 'Micro-ondas';
  } else if (normPath.includes('cervejeira') || normPath.includes('adega') || normPath.includes('frigobar')) {
    detectedLine = 'Cervejeiras & Adegas';
  } else if (normPath.includes('placa') || normPath.includes('inversor')) {
    detectedLine = 'Placas & Inversores';
  }

  // 5. Formulate Human Title
  let formattedTitle = rawCleanName
    .replace(/_/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Capitalize title
  formattedTitle = formattedTitle.charAt(0).toUpperCase() + formattedTitle.slice(1);

  // Description
  const categoryLabels: Record<GlobalKnowledgeCategory, string> = {
    'manuals': 'Manual de Serviço e Instruções Técnicas',
    'diagrams': 'Diagrama elétrico e esquema de fiação',
    'exploded_views': 'Vista explodida e catálogo de peças',
    'firmware': 'Firmware e arquivo binário da placa',
    'technical_bulletins': 'Boletim técnico e circular oficial do fabricante',
    'troubleshooting': 'Guia de diagnóstico e solução de falhas',
    'error_codes': 'Tabela e guia de códigos de erro/diagnóstico',
    'boards': 'Esquema técnico e foto da placa de controle',
    'components': 'Especificação e diagrama de componentes e placas',
    'equipment': 'Ficha técnica e especificação de equipamento',
    'procedures': 'Procedimento e roteiro de testes e medições de bancada'
  };

  const desc = `${categoryLabels[detectedCategory]} para equipamento ${detectedBrand} ${detectedModel !== 'Geral' ? 'modelo ' + detectedModel : ''} (${detectedLine}). Extraído e catalogado automaticamente via Plataforma NexusTech Official Base.`;

  return {
    title: formattedTitle,
    brand: detectedBrand,
    category: detectedCategory,
    model: detectedModel,
    line: detectedLine,
    description: desc
  };
}
