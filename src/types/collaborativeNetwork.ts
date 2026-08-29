export type ContributionType = 
  | 'procedure' 
  | 'resolved_case' 
  | 'photo' 
  | 'diagram' 
  | 'video' 
  | 'pdf' 
  | 'bulletin' 
  | 'firmware' 
  | 'measurement' 
  | 'compatibility' 
  | 'part' 
  | 'component' 
  | 'schematic' 
  | 'note';

export type ContributionStatus = 
  | 'draft' 
  | 'submitted' 
  | 'under_review' 
  | 'approved' 
  | 'published' 
  | 'archived' 
  | 'rejected' 
  | 'revised';

export type CommentType = 
  | 'correction' 
  | 'complement' 
  | 'update' 
  | 'new_measurement' 
  | 'compatibility';

export interface ReplacedComponentItem {
  name: string;
  code?: string;
  nominalValue?: string;
  brand?: string;
}

export interface ContributionAttachment {
  id: string;
  name: string;
  type: 'photo' | 'video' | 'pdf' | 'diagram' | 'firmware' | 'document';
  url: string;
  sizeMb?: number;
  checksum?: string;
}

export interface TechnicalComment {
  id: string;
  contributionId: string;
  authorId: string;
  authorName: string;
  authorCompany: string;
  type: CommentType;
  content: string;
  createdAt: string;
  audited: boolean;
}

export interface ContributionVersionHistory {
  version: number;
  updatedAt: string;
  updatedBy: string;
  changesSummary: string;
  snapshotTitle: string;
  snapshotSolution: string;
}

export interface TechnicalContribution {
  id: string;
  uuid: string;
  title: string;
  type: ContributionType;
  
  // Author & Tenant Info
  authorId: string;
  authorName: string;
  authorEmail: string;
  authorCompanyId: string;
  authorCompanyName: string;
  authorAvatar?: string;
  authorRole?: string;
  authorReputationScore?: number;
  authorBadgeTitle?: string;

  createdAt: string;
  updatedAt: string;

  // Technical Specs
  equipmentType: string;
  brand: string;
  modelCode: string;
  boardCode?: string;
  firmwareVersion?: string;
  errorCode?: string;
  symptom: string;
  solution: string;
  replacedComponents: ReplacedComponentItem[];
  toolsUsed: string[];
  repairTimeMinutes: number;

  // Files & Attachments
  attachments: ContributionAttachment[];
  tags: string[];
  category: string;

  // Governance & Status
  status: ContributionStatus;
  version: number;
  versionHistory?: ContributionVersionHistory[];
  parentContributionId?: string;

  // Quality & Privacy
  qualityScore: number;
  privacySanitized: boolean;
  sanitizationLog?: string[];
  rejectionReason?: string;
  
  approvedBy?: {
    userId: string;
    userName: string;
    approvedAt: string;
    role: string;
  };

  // Knowledge Graph & RAG
  knowledgeGraphConnected: boolean;
  knowledgeGraphTriplesCount?: number;

  // Community Interactions
  comments: TechnicalComment[];
  upvotes: number;
  downvotes: number;
  votedUsers?: Record<string, 'up' | 'down'>;
  viewsCount: number;
}

export interface TechnicianReputation {
  userId: string;
  userName: string;
  companyId: string;
  companyName: string;
  points: number;
  approvedContributionsCount: number;
  publishedDocsCount: number;
  acceptedCorrectionsCount: number;
  rankTitle: string;
  badges: string[];
}

export interface SanitizationResult {
  cleanedText: string;
  removedElements: string[];
  hasPII: boolean;
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  similarityScore: number;
  duplicateReason?: string;
  existingContributionId?: string;
}
