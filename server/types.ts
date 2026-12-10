import { z } from 'zod';

export const ProjectTypeSchema = z.enum(['web', 'branding', 'content', 'software']);
export type ProjectType = z.infer<typeof ProjectTypeSchema>;

export const FindingStatusSchema = z.enum(['confirmed', 'unclear', 'missing']);
export type FindingStatus = z.infer<typeof FindingStatusSchema>;

export const FindingCategorySchema = z.enum([
  'deliverable',
  'feature',
  'scope',
  'deadline',
  'budget',
  'ownership',
  'style',
  'hosting',
  'dod',
  'constraint',
  'responsibility',
]);
export type FindingCategory = z.infer<typeof FindingCategorySchema>;

export const FindingSourceSchema = z.enum([
  'original_request',
  'rule_engine',
  'client_reply',
  'user_manual',
]);
export type FindingSource = z.infer<typeof FindingSourceSchema>;

export const PriorityTierSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);
export type PriorityTier = z.infer<typeof PriorityTierSchema>;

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

export interface RawAiExtractionItem {
  category: FindingCategory;
  title: string;
  detail: string;
  quote: string;
  isVagueOrHedged: boolean;
  uncertaintyReason?: string;
}

export interface RawAiQuestionItem {
  targetTopic: string;
  question: string;
  reason: string;
  category: FindingCategory;
}

export interface RawAiExtractionOutput {
  extractedItems: RawAiExtractionItem[];
  suggestedQuestions: RawAiQuestionItem[];
}

export interface RawAiReplyMappingItem {
  findingId: string;
  clarifiedTitle: string;
  clarifiedDetail: string;
  category: FindingCategory;
  quoteFromReply: string;
  stillVague: boolean;
  uncertaintyReason?: string;
}

export interface RawAiReplyMappingOutput {
  mappings: RawAiReplyMappingItem[];
}

export const AnalyzeRequestSchema = z.object({
  requestText: z
    .string()
    .trim()
    .min(1, 'Request text must not be empty.')
    .max(10000, 'Request text exceeds maximum length of 10,000 characters.'),
  projectType: ProjectTypeSchema.default('web'),
});

export const MapReplyRequestSchema = z.object({
  requestText: z.string().min(1).max(10000),
  clientReply: z
    .string()
    .trim()
    .min(1, 'Client reply must not be empty.')
    .max(10000, 'Client reply exceeds maximum length of 10,000 characters.'),
  projectType: ProjectTypeSchema.default('web'),
  findings: z.array(
    z.object({
      id: z.string(),
      status: FindingStatusSchema,
      category: FindingCategorySchema,
      title: z.string(),
      detail: z.string(),
      quote: z.string().optional(),
      startIndex: z.number().optional(),
      endIndex: z.number().optional(),
      quoteSource: z.enum(['original_request', 'client_reply']).optional(),
      reason: z.string().optional(),
      source: FindingSourceSchema,
      verifiedVerbatim: z.boolean(),
      decisionKey: z.string().optional(),
    })
  ),
});
