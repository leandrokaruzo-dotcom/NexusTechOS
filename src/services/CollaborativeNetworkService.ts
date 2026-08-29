import { 
  TechnicalContribution, 
  TechnicalComment, 
  TechnicianReputation, 
  SanitizationResult, 
  DuplicateCheckResult,
  ContributionStatus,
  CommentType
} from '../types/collaborativeNetwork';
import { logGlobalAudit, addTripleToGraph } from './GlobalKnowledgeService';
import { GlobalUserRef } from '../types/globalKnowledge';

function makeUserRef(userId: string, userName: string, companyId?: string): GlobalUserRef {
  return {
    userId: userId || 'user_anon',
    userEmail: '',
    userName: userName || 'Técnico',
    userRole: 'tecnico'
  };
}

const LOCAL_STORAGE_KEY = 'nexustech_collaborative_contributions_v2.5';
const REPUTATION_STORAGE_KEY = 'nexustech_reputation_leaderboard_v2.5';

// PREPOPULATED VALIDATED COMMUNITY CONTRIBUTIONS
const INITIAL_CONTRIBUTIONS: TechnicalContribution[] = [
  {
    id: 'contrib-001',
    uuid: 'uuid-contrib-electrolux-lfe11-le',
    title: 'Solução Definitiva do Erro LE (Bloqueio do Motor) na Lava e Seca Electrolux LFE11',
    type: 'resolved_case',
    authorId: 'usr-tech-01',
    authorName: 'Carlos Eduardo Oliveira',
    authorEmail: 'carlos.friotec@gmail.com',
    authorCompanyId: 'comp-friotec',
    authorCompanyName: 'FrioTec Refrigeração & Lavadoras',
    authorRole: 'master_tech',
    authorReputationScore: 850,
    authorBadgeTitle: 'Mestre em Diagnóstico',
    createdAt: '2026-07-20T14:30:00Z',
    updatedAt: '2026-07-20T14:30:00Z',
    equipmentType: 'Lava e Seca',
    brand: 'Electrolux',
    modelCode: 'LFE11',
    boardCode: 'Placa Inverter Bldc 722001',
    firmwareVersion: 'v2.1.0',
    errorCode: 'LE',
    symptom: 'Tambor dá um impulso para girar, falha, para e exibe erro LE no painel após 3 tentativas.',
    solution: '1. Medição do Sensor Hall: resistência entre pinos 1 e 4 deve ser ~10kΩ.\n2. No caso resolvido, o Sensor Hall estava normal, mas havia trinca de solda no conector do chicote e resistor R42 de 47kΩ aberto na Placa Inverter.\n3. Substituição do resistor SMD 47kΩ e ressolda do conector resolveu o problema definitivamente sem necessidade de trocar o motor BLDC.',
    replacedComponents: [
      { name: 'Resistor SMD 47kΩ', code: 'R42', nominalValue: '4702 (47kΩ 1%)', brand: 'Vishay' }
    ],
    toolsUsed: ['Multímetro Digital Keysight', 'Estação de Solda Hikko ESD', 'Lupa de Bancada Benchtop'],
    repairTimeMinutes: 45,
    attachments: [
      {
        id: 'att-01',
        name: 'diagrama_sensor_hall_lfe11.pdf',
        type: 'pdf',
        url: 'https://raw.githubusercontent.com/nexus-docs/diagrams/main/lfe11_hall.pdf',
        sizeMb: 1.4
      },
      {
        id: 'att-02',
        name: 'foto_resistor_r42_placa.jpg',
        type: 'photo',
        url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80',
        sizeMb: 2.1
      }
    ],
    tags: ['Lfe11', 'Electrolux', 'Erro LE', 'Sensor Hall', 'Resistor SMD R42', 'Placa Inverter'],
    category: 'Lava e Seca Inverter',
    status: 'published',
    version: 1,
    qualityScore: 98,
    privacySanitized: true,
    approvedBy: {
      userId: 'usr-admin-01',
      userName: 'Eng. Roberto Mendes (Moderação Nexus)',
      approvedAt: '2026-07-21T09:00:00Z',
      role: 'super_admin'
    },
    knowledgeGraphConnected: true,
    knowledgeGraphTriplesCount: 8,
    comments: [
      {
        id: 'cmt-101',
        contributionId: 'contrib-001',
        authorId: 'usr-tech-02',
        authorName: 'Marcos Refrigeração',
        authorCompany: 'MR Serviços Técnicos',
        type: 'complement',
        content: 'Confirmo o procedimento! Em 2 aparelhos LFE11 que atendi nesta semana o R42 estava alterado para mais de 120kΩ. Excelente dica!',
        createdAt: '2026-07-22T11:15:00Z',
        audited: true
      }
    ],
    upvotes: 42,
    downvotes: 1,
    viewsCount: 380
  },
  {
    id: 'contrib-002',
    uuid: 'uuid-contrib-brastemp-bwk12-e4',
    title: 'Procedimento de Diagnóstico de Transbordo / Nível de Água (Erro E4 / F4) na Brastemp BWK12',
    type: 'procedure',
    authorId: 'usr-tech-03',
    authorName: 'Juliana Siqueira',
    authorEmail: 'juliana.siqueira@tecnicaplus.com.br',
    authorCompanyId: 'comp-tecnicaplus',
    authorCompanyName: 'Técnica Plus Eletrônica',
    authorRole: 'senior_tech',
    authorReputationScore: 620,
    authorBadgeTitle: 'Engenheira de Campo',
    createdAt: '2026-07-22T16:00:00Z',
    updatedAt: '2026-07-22T16:00:00Z',
    equipmentType: 'Lavadora Superior',
    brand: 'Brastemp',
    modelCode: 'BWK12A',
    boardCode: 'Placa de Potência W10881432',
    firmwareVersion: 'v1.0.4',
    errorCode: 'E4',
    symptom: 'Lavadora enche continuamente até transbordar ou indica Erro E4 e aciona a bomba de drenagem após 10 minutos.',
    solution: '1. Verificar mangueira do pressostato linear (frequencial): testar se há furo, dobra ou entupimento na câmara de ar no tanque.\n2. Medir a frequência nos pinos do pressostato linear com frequencímetro: Vazio = ~26.5kHz. Com água no nível alto = ~23.1kHz.\n3. Caso a frequência esteja travada em 0kHz ou >30kHz, substituir o pressostato linear W10881432.',
    replacedComponents: [
      { name: 'Pressostato Lineal Frequencial Brastemp 12kg', code: 'W10881432', nominalValue: '26.5 kHz / 5V DC', brand: 'Whirlpool' }
    ],
    toolsUsed: ['Multímetro com Frequencímetro', 'Bomba de Pressão Manual de Teste'],
    repairTimeMinutes: 30,
    attachments: [
      {
        id: 'att-03',
        name: 'tabela_frequencia_pressostato_bwk12.pdf',
        type: 'pdf',
        url: 'https://raw.githubusercontent.com/nexus-docs/diagrams/main/bwk12_pressostato.pdf',
        sizeMb: 0.8
      }
    ],
    tags: ['Brastemp', 'BWK12', 'Erro E4', 'Pressostato Linear', 'Transbordo', 'Frequência'],
    category: 'Lavadoras Superiores',
    status: 'published',
    version: 1,
    qualityScore: 95,
    privacySanitized: true,
    approvedBy: {
      userId: 'usr-admin-01',
      userName: 'Eng. Roberto Mendes (Moderação Nexus)',
      approvedAt: '2026-07-23T08:30:00Z',
      role: 'super_admin'
    },
    knowledgeGraphConnected: true,
    knowledgeGraphTriplesCount: 6,
    comments: [],
    upvotes: 29,
    downvotes: 0,
    viewsCount: 215
  },
  {
    id: 'contrib-003',
    uuid: 'uuid-contrib-consul-crm54-degelo',
    title: 'Falha de Degelo no Refrigerador Consul CRM54 / CRM52: Mapeamento de Resistência do Sensor e Resistência NTC',
    type: 'measurement',
    authorId: 'usr-tech-04',
    authorName: 'Fernando Alencar',
    authorEmail: 'fernando.refrigeracao@gmail.com',
    authorCompanyId: 'comp-friotec',
    authorCompanyName: 'FrioTec Refrigeração & Lavadoras',
    authorRole: 'senior_tech',
    authorReputationScore: 490,
    authorBadgeTitle: 'Especialista em Refrigeração',
    createdAt: '2026-07-24T10:20:00Z',
    updatedAt: '2026-07-24T10:20:00Z',
    equipmentType: 'Refrigerador Frost Free',
    brand: 'Consul',
    modelCode: 'CRM54BB',
    boardCode: 'Placa Controle Módulo W10515150',
    firmwareVersion: 'v1.2',
    errorCode: 'Bloqueio de Gelo no Evaporador',
    symptom: 'Geladeira esfria no freezer mas parte inferior (refrigerador) fica quente. Evaporador com bloqueio total de gelo.',
    solution: '1. Medir Resistência de Degelo na placa (fios azul e marrom do conector CN2): deve medir exatamente 220Ω (em 127V) ou 440Ω (em 220V).\n2. Medir Sensor de Degelo NTC 2.7kΩ: a 25°C deve medir 2.7kΩ; a 0°C deve medir 7.3kΩ; a -15°C deve medir 16.2kΩ.\n3. Se o sensor NTC apresentar medição aberta (infinito) ou abaixo de 1kΩ em gelo, substituir por sensor NTC 2.7k com termofusível integrado.',
    replacedComponents: [
      { name: 'Kit Sensor de Degelo NTC 2.7kΩ + Fusível Térmico', code: 'W10257565', nominalValue: '2.7kΩ a 25°C / 72°C Fusível', brand: 'Brastemp/Consul' }
    ],
    toolsUsed: ['Multímetro Alicate Amperímetro', 'Termômetro Laser Infravermelho'],
    repairTimeMinutes: 50,
    attachments: [
      {
        id: 'att-04',
        name: 'tabela_resistencia_ntc_consul.jpg',
        type: 'photo',
        url: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
        sizeMb: 1.2
      }
    ],
    tags: ['Consul', 'CRM54', 'CRM52', 'Degelo', 'NTC 2.7k', 'Bloqueio de Gelo', 'Evaporador'],
    category: 'Refrigeradores Frost Free',
    status: 'published',
    version: 1,
    qualityScore: 92,
    privacySanitized: true,
    approvedBy: {
      userId: 'usr-admin-01',
      userName: 'Eng. Roberto Mendes (Moderação Nexus)',
      approvedAt: '2026-07-24T14:00:00Z',
      role: 'super_admin'
    },
    knowledgeGraphConnected: true,
    knowledgeGraphTriplesCount: 7,
    comments: [],
    upvotes: 35,
    downvotes: 0,
    viewsCount: 290
  }
];

export class CollaborativeNetworkService {
  // Load All Contributions
  static async getAllContributions(): Promise<TechnicalContribution[]> {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Erro ao carregar contribuições do localStorage:', e);
    }

    // Save initial defaults if empty
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(INITIAL_CONTRIBUTIONS));
    return INITIAL_CONTRIBUTIONS;
  }

  // Get Published Contributions for Public Global Library & AI RAG
  static async getPublishedContributions(): Promise<TechnicalContribution[]> {
    const all = await this.getAllContributions();
    return all.filter(c => c.status === 'published');
  }

  // Get Contributions for specific Tenant Company
  static async getCompanyContributions(companyId: string): Promise<TechnicalContribution[]> {
    const all = await this.getAllContributions();
    return all.filter(c => c.authorCompanyId === companyId || c.status === 'published');
  }

  // Get Pending Moderation Queue
  static async getPendingModerationQueue(): Promise<TechnicalContribution[]> {
    const all = await this.getAllContributions();
    return all.filter(c => c.status === 'submitted' || c.status === 'under_review');
  }

  // Save or Update Contribution
  static async saveContribution(contribution: TechnicalContribution): Promise<TechnicalContribution> {
    const all = await this.getAllContributions();
    const index = all.findIndex(c => c.id === contribution.id);

    // Apply Privacy Sanitizer automatically
    const sanitizedSymptom = this.sanitizePrivacyData(contribution.symptom);
    const sanitizedSolution = this.sanitizePrivacyData(contribution.solution);
    const sanitizedTitle = this.sanitizePrivacyData(contribution.title);

    const cleanContribution: TechnicalContribution = {
      ...contribution,
      title: sanitizedTitle.cleanedText,
      symptom: sanitizedSymptom.cleanedText,
      solution: sanitizedSolution.cleanedText,
      privacySanitized: true,
      updatedAt: new Date().toISOString()
    };

    if (index >= 0) {
      all[index] = cleanContribution;
    } else {
      all.unshift(cleanContribution);
    }

    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(all));

    // Log Audit
    logGlobalAudit(
      'UPDATE',
      'collaborative-network-contribution',
      `Contribuição salva/atualizada: ${cleanContribution.title} (Status: ${cleanContribution.status})`,
      '1.0',
      makeUserRef(cleanContribution.authorId, cleanContribution.authorName, cleanContribution.authorCompanyId),
      cleanContribution.authorCompanyId
    );

    return cleanContribution;
  }

  // Submit Draft for Approval
  static async submitForReview(contributionId: string, user: { userId: string; userName: string; companyId: string }): Promise<TechnicalContribution> {
    const all = await this.getAllContributions();
    const target = all.find(c => c.id === contributionId);

    if (!target) {
      throw new Error('Contribuição não encontrada.');
    }

    // Run Quality & Duplicity Checks
    const duplicityCheck = this.checkForDuplicates(target, all.filter(c => c.id !== contributionId));
    if (duplicityCheck.isDuplicate && duplicityCheck.similarityScore > 85) {
      throw new Error(`Inconsistência/Duplicidade detectada: ${duplicityCheck.duplicateReason}`);
    }

    target.status = 'submitted';
    target.updatedAt = new Date().toISOString();

    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(all));

    logGlobalAudit(
      'UPDATE',
      'collaborative-network-submit',
      `Contribuição "${target.title}" submetida para moderação técnica.`,
      '1.0',
      makeUserRef(user.userId, user.userName, user.companyId),
      user.companyId
    );

    return target;
  }

  // Approve & Publish Contribution (Moderação / SUPER_ADMIN)
  static async approveAndPublish(
    contributionId: string, 
    reviewer: { userId: string; userName: string; role: string; companyId: string }
  ): Promise<TechnicalContribution> {
    const all = await this.getAllContributions();
    const target = all.find(c => c.id === contributionId);

    if (!target) {
      throw new Error('Contribuição não encontrada.');
    }

    target.status = 'published';
    target.approvedBy = {
      userId: reviewer.userId,
      userName: reviewer.userName,
      approvedAt: new Date().toISOString(),
      role: reviewer.role
    };
    target.updatedAt = new Date().toISOString();

    // CONNECT AUTOMATICALLY TO KNOWLEDGE GRAPH
    try {
      const triplesCreated = await this.connectToKnowledgeGraph(target);
      target.knowledgeGraphConnected = true;
      target.knowledgeGraphTriplesCount = triplesCreated;
    } catch (e) {
      console.error('Erro ao conectar ao Knowledge Graph:', e);
    }

    // AWARD REPUTATION POINTS TO AUTHOR
    await this.addReputationPoints(target.authorId, target.authorName, target.authorCompanyId, target.authorCompanyName, 50, 'approved_contribution');

    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(all));

    logGlobalAudit(
      'PUBLISH',
      'collaborative-network-approve',
      `Contribuição APROVADA e PUBLICADA: "${target.title}" por ${reviewer.userName}`,
      '1.0',
      makeUserRef(reviewer.userId, reviewer.userName, reviewer.companyId),
      reviewer.companyId
    );

    return target;
  }

  // Reject Contribution with Reason
  static async rejectContribution(
    contributionId: string, 
    reason: string,
    reviewer: { userId: string; userName: string; companyId: string }
  ): Promise<TechnicalContribution> {
    const all = await this.getAllContributions();
    const target = all.find(c => c.id === contributionId);

    if (!target) {
      throw new Error('Contribuição não encontrada.');
    }

    target.status = 'rejected';
    target.rejectionReason = reason;
    target.updatedAt = new Date().toISOString();

    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(all));

    logGlobalAudit(
      'ARCHIVE',
      'collaborative-network-reject',
      `Contribuição REJEITADA: "${target.title}". Motivo: ${reason}`,
      '1.0',
      makeUserRef(reviewer.userId, reviewer.userName, reviewer.companyId),
      reviewer.companyId,
      { reason }
    );

    return target;
  }

  // Versioning Control: Create New Version of Published Contribution
  static async createNewVersion(
    contributionId: string, 
    updatedFields: Partial<TechnicalContribution>, 
    user: { userId: string; userName: string; companyId: string },
    changesSummary: string
  ): Promise<TechnicalContribution> {
    const all = await this.getAllContributions();
    const current = all.find(c => c.id === contributionId);

    if (!current) {
      throw new Error('Contribuição não encontrada.');
    }

    // Preserve history snapshot
    const versionHistory = current.versionHistory || [];
    versionHistory.push({
      version: current.version,
      updatedAt: current.updatedAt,
      updatedBy: user.userName,
      changesSummary: changesSummary || 'Nova versão técnica enviada',
      snapshotTitle: current.title,
      snapshotSolution: current.solution
    });

    const newVersionNumber = current.version + 1;

    // Apply updates
    const updatedContribution: TechnicalContribution = {
      ...current,
      ...updatedFields,
      version: newVersionNumber,
      versionHistory,
      status: 'submitted', // Needs re-review for new published version
      updatedAt: new Date().toISOString()
    };

    const index = all.findIndex(c => c.id === contributionId);
    all[index] = updatedContribution;

    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(all));

    logGlobalAudit(
      'UPDATE',
      'collaborative-network-new-version',
      `Criada nova versão (v${newVersionNumber}) para contribuição "${current.title}"`,
      '1.0',
      makeUserRef(user.userId, user.userName, user.companyId),
      user.companyId
    );

    return updatedContribution;
  }

  // Add Technical Comment (Audited)
  static async addComment(
    contributionId: string, 
    type: CommentType, 
    content: string, 
    author: { userId: string; userName: string; companyName: string; companyId: string }
  ): Promise<TechnicalComment> {
    const all = await this.getAllContributions();
    const target = all.find(c => c.id === contributionId);

    if (!target) {
      throw new Error('Contribuição não encontrada.');
    }

    const cleanContent = this.sanitizePrivacyData(content).cleanedText;

    const newComment: TechnicalComment = {
      id: `cmt-${Date.now()}`,
      contributionId,
      authorId: author.userId,
      authorName: author.userName,
      authorCompany: author.companyName,
      type,
      content: cleanContent,
      createdAt: new Date().toISOString(),
      audited: true
    };

    target.comments.push(newComment);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(all));

    // Award reputation points for accepted corrections/complements
    if (type === 'correction' || type === 'complement') {
      await this.addReputationPoints(author.userId, author.userName, author.companyId, author.companyName, 25, 'comment_accepted');
    }

    logGlobalAudit(
      'UPLOAD',
      'collaborative-comment',
      `Comentário técnico do tipo [${type}] adicionado à contribuição "${target.title}"`,
      '1.0',
      makeUserRef(author.userId, author.userName, author.companyId),
      author.companyId,
      { type }
    );

    return newComment;
  }

  // Upvote / Downvote Contribution
  static async voteContribution(contributionId: string, userId: string, voteType: 'up' | 'down'): Promise<TechnicalContribution> {
    const all = await this.getAllContributions();
    const target = all.find(c => c.id === contributionId);

    if (!target) {
      throw new Error('Contribuição não encontrada.');
    }

    const votesMap = target.votedUsers || {};
    const previousVote = votesMap[userId];

    if (previousVote === voteType) {
      // Remove vote
      delete votesMap[userId];
      if (voteType === 'up') target.upvotes = Math.max(0, target.upvotes - 1);
      if (voteType === 'down') target.downvotes = Math.max(0, target.downvotes - 1);
    } else {
      if (previousVote === 'up') target.upvotes = Math.max(0, target.upvotes - 1);
      if (previousVote === 'down') target.downvotes = Math.max(0, target.downvotes - 1);

      votesMap[userId] = voteType;
      if (voteType === 'up') {
        target.upvotes += 1;
        // Award points to author for upvote
        await this.addReputationPoints(target.authorId, target.authorName, target.authorCompanyId, target.authorCompanyName, 5, 'upvote_received');
      }
      if (voteType === 'down') target.downvotes += 1;
    }

    target.votedUsers = votesMap;
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(all));

    return target;
  }

  // Privacy Sanitizer Scrubber (Strips PII automatically)
  static sanitizePrivacyData(text: string): SanitizationResult {
    if (!text) return { cleanedText: '', removedElements: [], hasPII: false };

    let cleaned = text;
    const removed: string[] = [];

    // 1. Phone numbers (e.g. (11) 98765-4321, 11 987654321, +55 11 98765-4321)
    const phoneRegex = /(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?(?:9\d{4}[-\s]?\d{4}|\d{4}[-\s]?\d{4})/g;
    if (phoneRegex.test(cleaned)) {
      cleaned = cleaned.replace(phoneRegex, '[TELEFONE OMITIDO DEVIDO À PRIVACIDADE]');
      removed.push('Telefone Pessoal');
    }

    // 2. Emails (e.g. cliente@gmail.com)
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    if (emailRegex.test(cleaned)) {
      cleaned = cleaned.replace(emailRegex, '[EMAIL OMITIDO DEVIDO À PRIVACIDADE]');
      removed.push('Email Pessoal');
    }

    // 3. CPF / CNPJ (e.g. 123.456.789-00 or 12.345.678/0001-90)
    const cpfCnpjRegex = /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g;
    if (cpfCnpjRegex.test(cleaned)) {
      cleaned = cleaned.replace(cpfCnpjRegex, '[CPF/CNPJ OMITIDO DEVIDO À PRIVACIDADE]');
      removed.push('CPF/CNPJ');
    }

    // 4. Work Order Numbers or Customer Name Labels (e.g. "Cliente: João Silva", "OS #123456")
    const osRegex = /\b(?:OS|Ordem de Serviço|OS#|O\.S\.)\s*[:#]?\s*\d+\b/gi;
    if (osRegex.test(cleaned)) {
      cleaned = cleaned.replace(osRegex, '[NÚMERO DA OS REMOVIDO DA BIBLIOTECA GLOBAL]');
      removed.push('Número de OS Interna');
    }

    const customerNameRegex = /\b(?:Cliente|Proprietário|Dono|Endereço):\s*[A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇa-záéíóúâêîôûãõç\s]+\b/gi;
    if (customerNameRegex.test(cleaned)) {
      cleaned = cleaned.replace(customerNameRegex, '[DADO DO CLIENTE SANITIZADO]');
      removed.push('Dados do Cliente');
    }

    return {
      cleanedText: cleaned,
      removedElements: removed,
      hasPII: removed.length > 0
    };
  }

  // Quality & Duplicity Check
  static checkForDuplicates(candidate: TechnicalContribution, existingList: TechnicalContribution[]): DuplicateCheckResult {
    const candidateStr = `${candidate.brand} ${candidate.modelCode} ${candidate.boardCode || ''} ${candidate.errorCode || ''} ${candidate.title}`.toLowerCase();

    for (const item of existingList) {
      const itemStr = `${item.brand} ${item.modelCode} ${item.boardCode || ''} ${item.errorCode || ''} ${item.title}`.toLowerCase();

      // Check exact model + error match
      if (candidate.brand.toLowerCase() === item.brand.toLowerCase() &&
          candidate.modelCode.toLowerCase() === item.modelCode.toLowerCase() &&
          candidate.errorCode && item.errorCode &&
          candidate.errorCode.toLowerCase() === item.errorCode.toLowerCase() &&
          candidate.id !== item.id) {
        return {
          isDuplicate: true,
          similarityScore: 90,
          duplicateReason: `Já existe um caso publicado/cadastrado para ${item.brand} ${item.modelCode} com erro [${item.errorCode}] (ID: ${item.id}).`,
          existingContributionId: item.id
        };
      }
    }

    return {
      isDuplicate: false,
      similarityScore: 0
    };
  }

  // Knowledge Graph Integration: Push Triples
  static async connectToKnowledgeGraph(contribution: TechnicalContribution): Promise<number> {
    let count = 0;

    // 1. Equipment -> Brand -> Model
    if (contribution.equipmentType && contribution.modelCode) {
      addTripleToGraph(
        `Equipamento:${contribution.equipmentType}`,
        'POSSUI_MODELO',
        `Modelo:${contribution.brand}_${contribution.modelCode}`
      );
      count++;
    }

    // 2. Model -> Board
    if (contribution.modelCode && contribution.boardCode) {
      addTripleToGraph(
        `Modelo:${contribution.brand}_${contribution.modelCode}`,
        'UTILIZA_PLACA',
        `Placa:${contribution.boardCode}`
      );
      count++;
    }

    // 3. Board -> Firmware
    if (contribution.boardCode && contribution.firmwareVersion) {
      addTripleToGraph(
        `Placa:${contribution.boardCode}`,
        'EXECUTA_FIRMWARE',
        `Firmware:${contribution.firmwareVersion}`
      );
      count++;
    }

    // 4. Error Code -> Symptom -> Solution
    if (contribution.errorCode) {
      addTripleToGraph(
        `Erro:${contribution.errorCode}`,
        'GERA_SINTOMA',
        `Sintoma:${contribution.symptom.substring(0, 50)}`
      );
      count++;

      addTripleToGraph(
        `Erro:${contribution.errorCode}`,
        'POSSUI_SOLUCAO_VALIDADA',
        `Solucao:${contribution.title}`
      );
      count++;
    }

    // 5. Solution -> Replaced Components
    for (const comp of contribution.replacedComponents) {
      addTripleToGraph(
        `Solucao:${contribution.title}`,
        'SUBSTITUI_COMPONENTE',
        `Componente:${comp.name}_${comp.code || ''}`
      );
      count++;
    }

    return count;
  }

  // Reputation & Leaderboard Management
  static async getLeaderboard(): Promise<TechnicianReputation[]> {
    try {
      const stored = localStorage.getItem(REPUTATION_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Erro ao carregar leaderboard:', e);
    }

    const defaultLeaderboard: TechnicianReputation[] = [
      {
        userId: 'usr-tech-01',
        userName: 'Carlos Eduardo Oliveira',
        companyId: 'comp-friotec',
        companyName: 'FrioTec Refrigeração',
        points: 850,
        approvedContributionsCount: 14,
        publishedDocsCount: 5,
        acceptedCorrectionsCount: 8,
        rankTitle: 'Mestre em Diagnóstico',
        badges: ['🏅 Top Colaborador 2026', '⚡ Especialista Inverter', '🛡️ Auditor Validador']
      },
      {
        userId: 'usr-tech-03',
        userName: 'Juliana Siqueira',
        companyId: 'comp-tecnicaplus',
        companyName: 'Técnica Plus Eletrônica',
        points: 620,
        approvedContributionsCount: 9,
        publishedDocsCount: 3,
        acceptedCorrectionsCount: 5,
        rankTitle: 'Engenheira de Campo',
        badges: ['⚡ Especialista Placas', '📚 Autora Destaque']
      },
      {
        userId: 'usr-tech-04',
        userName: 'Fernando Alencar',
        companyId: 'comp-friotec',
        companyName: 'FrioTec Refrigeração',
        points: 490,
        approvedContributionsCount: 7,
        publishedDocsCount: 2,
        acceptedCorrectionsCount: 4,
        rankTitle: 'Especialista em Refrigeração',
        badges: ['❄️ Mestre R600a', '🔧 Solucionador Rápido']
      }
    ];

    localStorage.setItem(REPUTATION_STORAGE_KEY, JSON.stringify(defaultLeaderboard));
    return defaultLeaderboard;
  }

  static async addReputationPoints(
    userId: string, 
    userName: string, 
    companyId: string, 
    companyName: string, 
    pointsToAdd: number,
    actionReason: 'approved_contribution' | 'published_doc' | 'comment_accepted' | 'upvote_received'
  ): Promise<TechnicianReputation> {
    const leaderboard = await this.getLeaderboard();
    let tech = leaderboard.find(t => t.userId === userId);

    if (!tech) {
      tech = {
        userId,
        userName,
        companyId,
        companyName,
        points: 0,
        approvedContributionsCount: 0,
        publishedDocsCount: 0,
        acceptedCorrectionsCount: 0,
        rankTitle: 'Técnico Aprendiz',
        badges: ['🌱 Novo Colaborador']
      };
      leaderboard.push(tech);
    }

    tech.points += pointsToAdd;

    if (actionReason === 'approved_contribution') tech.approvedContributionsCount += 1;
    if (actionReason === 'published_doc') tech.publishedDocsCount += 1;
    if (actionReason === 'comment_accepted') tech.acceptedCorrectionsCount += 1;

    // Calculate Rank
    if (tech.points >= 1000) {
      tech.rankTitle = 'Lenda da Refrigeração';
      if (!tech.badges.includes('👑 Lenda NexusTech')) tech.badges.push('👑 Lenda NexusTech');
    } else if (tech.points >= 600) {
      tech.rankTitle = 'Engenheiro de Campo';
      if (!tech.badges.includes('🛠️ Engenheiro Certificado')) tech.badges.push('🛠️ Engenheiro Certificado');
    } else if (tech.points >= 300) {
      tech.rankTitle = 'Mestre em Diagnóstico';
      if (!tech.badges.includes('🔍 Mestre Diagnóstico')) tech.badges.push('🔍 Mestre Diagnóstico');
    } else if (tech.points >= 100) {
      tech.rankTitle = 'Especialista de Campo';
    }

    localStorage.setItem(REPUTATION_STORAGE_KEY, JSON.stringify(leaderboard));
    return tech;
  }
}
