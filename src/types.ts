export type ProjectType = 'web' | 'branding' | 'content' | 'software';

export type FindingStatus = 'confirmed' | 'unclear' | 'missing';

export type FindingCategory =
  | 'deliverable'
  | 'feature'
  | 'scope'
  | 'deadline'
  | 'budget'
  | 'ownership'
  | 'style'
  | 'hosting'
  | 'dod'
  | 'constraint'
  | 'responsibility';

export type FindingSource = 'original_request' | 'rule_engine' | 'client_reply' | 'user_manual';

export type PriorityTier = 1 | 2 | 3 | 4 | 5;

export interface Finding {
  id: string;
  status: FindingStatus;
  category: FindingCategory;
  title: string;
  detail: string;
  quote?: string;
  startIndex?: number;
  endIndex?: number;
  quoteSource?: 'original_request' | 'client_reply';
  reason?: string;
  source: FindingSource;
  verifiedVerbatim: boolean;
  decisionKey?: string;
}

export interface BriefField {
  key: string;
  label: string;
  value: string;
  confirmed: boolean;
  sourceNote?: string;
}

export interface DeliverableItem {
  id: string;
  label: string;
  quote?: string;
  completed: boolean;
  confirmed: boolean;
}

export interface ClarificationQuestion {
  id: string;
  findingId: string;
  tier: PriorityTier;
  tierLabel: string;
  question: string;
  reason: string;
}

export interface RejectedExtraction {
  title: string;
  attemptedQuote: string;
  reason: string;
}

export interface AnalyzeResponsePayload {
  projectType: ProjectType;
  findings: Finding[];
  brief: BriefField[];
  deliverables: DeliverableItem[];
  questions: ClarificationQuestion[];
  rejectedExtractions: RejectedExtraction[];
  stats: {
    confirmedCount: number;
    unclearCount: number;
    missingCount: number;
    hallucinationsBlocked: number;
  };
  aiStatus: {
    provider: string;
    model: string;
    fallbackUsed: boolean;
    notice?: string;
  };
}

export interface MapReplyResponsePayload {
  findings: Finding[];
  brief: BriefField[];
  deliverables: DeliverableItem[];
  questions: ClarificationQuestion[];
  verifiedUpdates: Array<{
    findingId: string;
    previousTitle: string;
    newTitle: string;
    quote: string;
    startIndex: number;
    endIndex: number;
  }>;
  rejectedMappings: RejectedExtraction[];
  aiStatus: {
    provider: string;
    model: string;
    fallbackUsed: boolean;
    notice?: string;
  };
}
