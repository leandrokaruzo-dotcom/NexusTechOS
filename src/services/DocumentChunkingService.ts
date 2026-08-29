import { GlobalKnowledgeDocument } from '../types/globalKnowledge';
import { KnowledgeDocument } from '../types/knowledge';
import { SemanticChunk, ChunkType, ChunkSourcePriority } from '../types/hybridSearch';

// Regex patterns to capture appliance models and error codes
const MODEL_CODE_REGEX = /\b([a-z]{2,4}\d{2,4}[a-z0-9]*|[a-z]{1,2}-[a-z0-9]{3,8}|[a-z]{3}\d{2}[a-z0-9]*)\b/gi;
const ERROR_CODE_REGEX = /\b(erro\s*([a-z0-9]{1,4})|code\s*([a-z0-9]{1,4})|\b[eEdD][0-9]{1,2}\b|\b[fF][0-9]{1,2}\b|\ble\b|\bde\b|\b3e\b|\b4e\b|\b5e\b|\bue\b|\boe\b|\bte\b|\bce\b|\bfe\b|\bpe\b|\bhe\b|\bie\b|\be22\b|\bd1\b|\bd2\b|\bdh\b)\b/gi;

/**
 * Extracts model codes from text.
 */
export function extractModelCodes(text: string): string[] {
  if (!text) return [];
  const matches = text.match(MODEL_CODE_REGEX) || [];
  const valid = matches
    .map(m => m.toUpperCase().trim())
    .filter(m => m.length >= 3 && /\d/.test(m) && /[a-z]/i.test(m));
  return Array.from(new Set(valid));
}

/**
 * Extracts error codes from text.
 */
export function extractErrorCodes(text: string): string[] {
  if (!text) return [];
  const matches = text.match(ERROR_CODE_REGEX) || [];
  const codes: string[] = [];
  
  for (const m of matches) {
    const clean = m.replace(/^(erro|code)\s*/i, '').toUpperCase().trim();
    if (clean && clean.length <= 6) {
      codes.push(clean);
    }
  }
  return Array.from(new Set(codes));
}

/**
 * Splits long text into logical paragraphs / sections without cutting sentences in the middle.
 * Target chunk size: 300 - 800 characters with 100 character overlap.
 */
export function splitTextIntoSemanticSections(text: string, maxChunkLength = 700, overlap = 100): string[] {
  if (!text) return [];
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (clean.length <= maxChunkLength) return [clean];

  // Try splitting by double newline (paragraphs) first
  const paragraphs = clean.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let currentChunk = '';

  for (const para of paragraphs) {
    if (currentChunk.length + para.length <= maxChunkLength) {
      currentChunk += (currentChunk ? '\n\n' : '') + para;
    } else {
      if (currentChunk) {
        chunks.push(currentChunk);
      }
      // If a single paragraph is larger than maxChunkLength, split by sentences
      if (para.length > maxChunkLength) {
        const sentences = para.split(/(?<=[.?!;])\s+/).map(s => s.trim()).filter(Boolean);
        let sentenceChunk = '';
        for (const sentence of sentences) {
          if (sentenceChunk.length + sentence.length <= maxChunkLength) {
            sentenceChunk += (sentenceChunk ? ' ' : '') + sentence;
          } else {
            if (sentenceChunk) chunks.push(sentenceChunk);
            sentenceChunk = sentence;
          }
        }
        if (sentenceChunk) currentChunk = sentenceChunk;
        else currentChunk = '';
      } else {
        currentChunk = para;
      }
    }
  }

  if (currentChunk) {
    chunks.push(currentChunk);
  }

  return chunks.length > 0 ? chunks : [clean.substring(0, maxChunkLength)];
}

/**
 * Service to generate semantic chunks from different knowledge sources
 */
export class DocumentChunkingService {
  /**
   * Chunks a Global Knowledge Document into granular semantic chunks.
   */
  public static chunkGlobalDocument(doc: GlobalKnowledgeDocument): SemanticChunk[] {
    const chunks: SemanticChunk[] = [];
    const baseTags = [
      doc.fabricante,
      doc.modelo,
      doc.categoria,
      doc.tipoEquipamento,
      ...(doc.palavrasChave || []),
      ...(doc.tagsAvançadas || []),
      ...(doc.modelosCompativeis || [])
    ].filter(Boolean) as string[];

    const docModelCodes = Array.from(new Set([
      ...extractModelCodes(doc.modelo || ''),
      ...extractModelCodes(doc.nome || ''),
      ...(doc.modelosCompativeis || []).flatMap(m => extractModelCodes(m))
    ]));

    const docErrorCodes = Array.from(new Set([
      ...extractErrorCodes(doc.codigoErro || ''),
      ...extractErrorCodes(doc.nome || ''),
      ...extractErrorCodes(doc.resumoTecnico || '')
    ]));

    let chunkIndex = 0;

    // 1. Overview / Summary Chunk
    const summaryText = [
      `DOCUMENTO: ${doc.nome}`,
      doc.fabricante ? `FABRICANTE: ${doc.fabricante}` : '',
      doc.modelo ? `MODELO: ${doc.modelo}` : '',
      doc.categoria ? `CATEGORIA: ${doc.categoria}` : '',
      doc.resumoTecnico ? `RESUMO: ${doc.resumoTecnico}` : (doc.descricao ? `DESCRIÇÃO: ${doc.descricao}` : '')
    ].filter(Boolean).join(' | ');

    chunks.push({
      id: `${doc.id}-summary`,
      documentId: doc.id,
      documentTitle: doc.nome,
      tenantId: 'global',
      pageNumber: 1,
      sectionTitle: 'Visão Geral e Especificações',
      chunkType: 'text',
      content: summaryText,
      characterCount: summaryText.length,
      tokenEstimate: Math.ceil(summaryText.length / 4),
      tags: baseTags,
      modelCodes: docModelCodes,
      errorCodes: docErrorCodes,
      brand: doc.fabricante,
      createdAt: doc.dataUpload || new Date().toISOString(),
      sourcePriority: 'official_global'
    });

    // 2. Extracted Pages (OCR / Text Extraction)
    if (doc.extractedPages && doc.extractedPages.length > 0) {
      for (const p of doc.extractedPages) {
        if (!p.text || p.text.trim().length < 20) continue;
        const pageSections = splitTextIntoSemanticSections(p.text);
        
        pageSections.forEach((secText, secIdx) => {
          const secModels = Array.from(new Set([...docModelCodes, ...extractModelCodes(secText)]));
          const secErrors = Array.from(new Set([...docErrorCodes, ...extractErrorCodes(secText)]));

          chunks.push({
            id: `${doc.id}-p${p.pageNumber}-s${secIdx}`,
            documentId: doc.id,
            documentTitle: doc.nome,
            tenantId: 'global',
            pageNumber: p.pageNumber,
            sectionTitle: `Página ${p.pageNumber}${secIdx > 0 ? ` (Parte ${secIdx + 1})` : ''}`,
            chunkType: p.hasSchematic || p.hasDiagram ? 'diagram_desc' : 'text',
            content: `[Manual Oficial: ${doc.nome} - Pág ${p.pageNumber}]\n${secText}`,
            characterCount: secText.length,
            tokenEstimate: Math.ceil(secText.length / 4),
            tags: Array.from(new Set([...baseTags, ...(p.keywords || [])])),
            modelCodes: secModels,
            errorCodes: secErrors,
            brand: doc.fabricante,
            createdAt: doc.dataUpload || new Date().toISOString(),
            sourcePriority: 'official_global'
          });
        });
      }
    } else if (doc.extractedText) {
      // Split raw extracted text
      const sections = splitTextIntoSemanticSections(doc.extractedText);
      sections.forEach((secText, idx) => {
        chunks.push({
          id: `${doc.id}-txt-${idx}`,
          documentId: doc.id,
          documentTitle: doc.nome,
          tenantId: 'global',
          pageNumber: Math.floor(idx / 2) + 1,
          sectionTitle: `Seção Técnica ${idx + 1}`,
          chunkType: 'text',
          content: `[Manual Oficial: ${doc.nome}]\n${secText}`,
          characterCount: secText.length,
          tokenEstimate: Math.ceil(secText.length / 4),
          tags: baseTags,
          modelCodes: Array.from(new Set([...docModelCodes, ...extractModelCodes(secText)])),
          errorCodes: Array.from(new Set([...docErrorCodes, ...extractErrorCodes(secText)])),
          brand: doc.fabricante,
          createdAt: doc.dataUpload || new Date().toISOString(),
          sourcePriority: 'official_global'
        });
      });
    }

    // 3. Extracted Error Codes
    const errorCodesList = doc.extractedErrorCodes || doc.structuredContent?.errorCodes || [];
    for (const ec of errorCodesList) {
      const ecContent = `CÓDIGO DE ERRO OFICIAL [${ec.code}]: ${ec.description}. Causa/Sintoma: ${(ec as any).symptomText || (ec as any).cause || 'N/A'}. Solução Técnica: ${(ec as any).solutionText || (ec as any).solution || 'Consultar procedimento no manual'}.`;
      chunks.push({
        id: `${doc.id}-err-${ec.code}-${chunkIndex++}`,
        documentId: doc.id,
        documentTitle: doc.nome,
        tenantId: 'global',
        pageNumber: ec.pageNumber || 1,
        sectionTitle: `Tabela de Códigos de Erro - ${ec.code}`,
        chunkType: 'error_code',
        content: ecContent,
        characterCount: ecContent.length,
        tokenEstimate: Math.ceil(ecContent.length / 4),
        tags: Array.from(new Set([...baseTags, 'codigo erro', ec.code])),
        modelCodes: docModelCodes,
        errorCodes: Array.from(new Set([...docErrorCodes, ec.code.toUpperCase()])),
        brand: doc.fabricante,
        createdAt: doc.dataUpload || new Date().toISOString(),
        sourcePriority: 'official_global'
      });
    }

    // 4. Extracted Tables
    const tablesList = doc.extractedTables || doc.structuredContent?.tables || [];
    for (const tbl of tablesList) {
      const rowSnippet = tbl.rows.slice(0, 8).map(r => r.join(' | ')).join('\n');
      const tblContent = `TABELA TÉCNICA: "${tbl.title}" (Pág ${tbl.pageNumber})\nCabeçalhos: ${tbl.headers.join(' | ')}\nDados:\n${rowSnippet}`;
      chunks.push({
        id: `${doc.id}-tbl-${tbl.id || chunkIndex++}`,
        documentId: doc.id,
        documentTitle: doc.nome,
        tenantId: 'global',
        pageNumber: tbl.pageNumber,
        sectionTitle: `Tabela: ${tbl.title}`,
        chunkType: 'table',
        content: tblContent,
        characterCount: tblContent.length,
        tokenEstimate: Math.ceil(tblContent.length / 4),
        tags: Array.from(new Set([...baseTags, 'tabela', tbl.title])),
        modelCodes: Array.from(new Set([...docModelCodes, ...extractModelCodes(tblContent)])),
        errorCodes: Array.from(new Set([...docErrorCodes, ...extractErrorCodes(tblContent)])),
        brand: doc.fabricante,
        createdAt: doc.dataUpload || new Date().toISOString(),
        sourcePriority: 'official_global'
      });
    }

    // 5. Extracted Components / Parts List
    const componentsList = doc.extractedComponents || [];
    for (const comp of componentsList) {
      const compContent = `COMPONENTE OEM: ${comp.name} | Código: ${comp.code} | Tipo: ${comp.type} | Pág: ${comp.pageNumber}${comp.specifications ? ` | Especificações: ${JSON.stringify(comp.specifications)}` : ''}`;
      chunks.push({
        id: `${doc.id}-comp-${comp.code || chunkIndex++}`,
        documentId: doc.id,
        documentTitle: doc.nome,
        tenantId: 'global',
        pageNumber: comp.pageNumber,
        sectionTitle: `Componente: ${comp.name}`,
        chunkType: 'component_spec',
        content: compContent,
        characterCount: compContent.length,
        tokenEstimate: Math.ceil(compContent.length / 4),
        tags: Array.from(new Set([...baseTags, 'componente', comp.type, comp.name, comp.code])),
        modelCodes: docModelCodes,
        errorCodes: docErrorCodes,
        brand: doc.fabricante,
        createdAt: doc.dataUpload || new Date().toISOString(),
        sourcePriority: 'official_global'
      });
    }

    return chunks;
  }

  /**
   * Chunks a Tenant Private Knowledge Document.
   * Priority: 'tenant_private' (Priority 1 in RAG context hierarchy).
   */
  public static chunkTenantDocument(doc: KnowledgeDocument, tenantId: string): SemanticChunk[] {
    const chunks: SemanticChunk[] = [];
    const tId = doc.tenantId || tenantId;
    const baseTags = [
      doc.metadata?.manufacturer,
      doc.metadata?.model,
      doc.category,
      ...(doc.metadata?.tags || []),
      ...(doc.searchTokens || [])
    ].filter(Boolean) as string[];

    const docModelCodes = Array.from(new Set([
      ...extractModelCodes(doc.metadata?.model || ''),
      ...extractModelCodes(doc.title || '')
    ]));

    const docErrorCodes = Array.from(new Set([
      ...extractErrorCodes(doc.title || ''),
      ...extractErrorCodes(doc.extractedText || '')
    ]));

    // 1. Overview Chunk
    const headerText = `[ACERVO PRIVADO DO TENANT] ${doc.title}\nFabricante: ${doc.metadata?.manufacturer || 'N/A'} | Modelo: ${doc.metadata?.model || 'Geral'} | Categoria: ${doc.category}\n${doc.metadata?.description || ''}`;
    chunks.push({
      id: `tenant-${doc.id}-overview`,
      documentId: doc.id,
      documentTitle: `[Acervo Privado] ${doc.title}`,
      tenantId: tId,
      pageNumber: 1,
      sectionTitle: 'Documento Privado - Visão Geral',
      chunkType: 'text',
      content: headerText,
      characterCount: headerText.length,
      tokenEstimate: Math.ceil(headerText.length / 4),
      tags: baseTags,
      modelCodes: docModelCodes,
      errorCodes: docErrorCodes,
      brand: doc.metadata?.manufacturer,
      createdAt: doc.uploadedAt || new Date().toISOString(),
      sourcePriority: 'tenant_private'
    });

    // 2. Sections from Extracted Text
    if (doc.extractedText) {
      const sections = splitTextIntoSemanticSections(doc.extractedText);
      sections.forEach((secText, idx) => {
        const secModels = Array.from(new Set([...docModelCodes, ...extractModelCodes(secText)]));
        const secErrors = Array.from(new Set([...docErrorCodes, ...extractErrorCodes(secText)]));

        chunks.push({
          id: `tenant-${doc.id}-sec-${idx}`,
          documentId: doc.id,
          documentTitle: `[Acervo Privado] ${doc.title}`,
          tenantId: tId,
          pageNumber: idx + 1,
          sectionTitle: `Trecho Técnico ${idx + 1}`,
          chunkType: 'text',
          content: `[Acervo Privado: ${doc.title}]\n${secText}`,
          characterCount: secText.length,
          tokenEstimate: Math.ceil(secText.length / 4),
          tags: baseTags,
          modelCodes: secModels,
          errorCodes: secErrors,
          brand: doc.metadata?.manufacturer,
          createdAt: doc.uploadedAt || new Date().toISOString(),
          sourcePriority: 'tenant_private'
        });
      });
    }

    return chunks;
  }

  /**
   * Chunks Real Cases from bench experience.
   * Priority: 'real_case' (Priority 3 in RAG hierarchy).
   */
  public static chunkRealCase(realCase: {
    id: string;
    equipment: string;
    brand: string;
    model: string;
    errorCode?: string;
    symptom: string;
    rootCause: string;
    partReplaced: string;
    solutionApplied?: string;
    tenantId?: string;
  }): SemanticChunk {
    const caseText = `[CASO REAL DE BANCADA]\nEquipamento: ${realCase.equipment} | Marca: ${realCase.brand} | Modelo: ${realCase.model}${realCase.errorCode ? ` | Código Erro: ${realCase.errorCode}` : ''}\nSintoma: ${realCase.symptom}\nCausa Raiz Confirmada: ${realCase.rootCause}\nPeça Substituída: ${realCase.partReplaced}\nSolução Aplicada: ${realCase.solutionApplied || realCase.rootCause}`;

    return {
      id: `case-${realCase.id}`,
      documentId: realCase.id,
      documentTitle: `Caso Real: ${realCase.brand} ${realCase.model} - ${realCase.symptom.substring(0, 40)}`,
      tenantId: realCase.tenantId || 'global',
      pageNumber: 1,
      sectionTitle: 'Experiência de Bancada Validada',
      chunkType: 'case_study',
      content: caseText,
      characterCount: caseText.length,
      tokenEstimate: Math.ceil(caseText.length / 4),
      tags: [realCase.brand, realCase.model, realCase.equipment, realCase.errorCode || '', 'caso real', 'defeito resolvido'].filter(Boolean),
      modelCodes: extractModelCodes(`${realCase.model} ${realCase.equipment}`),
      errorCodes: extractErrorCodes(`${realCase.errorCode || ''} ${realCase.symptom}`),
      brand: realCase.brand,
      createdAt: new Date().toISOString(),
      sourcePriority: 'real_case'
    };
  }
}
