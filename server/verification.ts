import type {
  AnalyzeResponsePayload,
  BriefField,
  ClarificationQuestion,
  DeliverableItem,
  Finding,
  FindingCategory,
  MapReplyResponsePayload,
  PriorityTier,
  ProjectType,
  RawAiExtractionOutput,
  RawAiReplyMappingOutput,
  RejectedExtraction,
} from './types.ts';

export interface VerbatimCheckResult {
  valid: boolean;
  matchedQuote?: string;
  startIndex?: number;
  endIndex?: number;
}

/**
 * Verifies that `quote` appears verbatim inside `sourceText`.
 * Enforces the core rule: no Confirmed item without an exact substring match.
 */
export function verifyVerbatimQuote(sourceText: string, quote: string): VerbatimCheckResult {
  if (!quote || !sourceText) {
    return { valid: false };
  }

  const exactIdx = sourceText.indexOf(quote);
  if (exactIdx !== -1 && quote.trim().length > 0) {
    return {
      valid: true,
      matchedQuote: quote,
      startIndex: exactIdx,
      endIndex: exactIdx + quote.length,
    };
  }

  const trimmed = quote.trim();
  if (trimmed.length > 0) {
    const trimmedIdx = sourceText.indexOf(trimmed);
    if (trimmedIdx !== -1) {
      return {
        valid: true,
        matchedQuote: trimmed,
        startIndex: trimmedIdx,
        endIndex: trimmedIdx + trimmed.length,
      };
    }
  }

  return { valid: false };
}

interface VagueRule {
  term: string;
  pattern: RegExp;
  category: FindingCategory;
  decisionKey: string;
  reason: string;
  question: string;
  questionReason: string;
}

const VAGUE_RULES: VagueRule[] = [
  {
    term: 'simple',
    pattern: /\bsimple\b(?:\s+(?:website|site|app|page|pages|design|logo|brand))?/gi,
    category: 'scope',
    decisionKey: 'pages_scope',
    reason: 'Scope is not defined, including the number of pages, sections, or features.',
    question: 'Which specific pages or sections do you need included?',
    questionReason: 'Clarifies exact scope before estimating effort or timeline.',
  },
  {
    term: 'basic',
    pattern: /\bbasic\b(?:\s+(?:website|site|app|page|setup|package))?/gi,
    category: 'scope',
    decisionKey: 'pages_scope',
    reason: '“Basic” leaves required pages, functionality, and quality expectations undefined.',
    question: 'What core pages and actions must be included in the first version?',
    questionReason: 'Prevents mismatched expectations on what “basic” covers.',
  },
  {
    term: 'modern',
    pattern: /(?:\blook\s+)?\bmodern\b/gi,
    category: 'style',
    decisionKey: 'visual_style',
    reason: 'No visual style, layout direction, or reference examples are provided.',
    question: 'Can you share 2 or 3 examples of websites or styles that look “modern” to you?',
    questionReason: 'Aligns visual direction before design work starts.',
  },
  {
    term: 'clean',
    pattern: /\bclean\b(?:\s+(?:look|design|layout|ui|interface|style))?/gi,
    category: 'style',
    decisionKey: 'visual_style',
    reason: '“Clean” is subjective without layout references or brand guidelines.',
    question: 'Do you have brand colors, fonts, or reference examples for the visual style?',
    questionReason: 'Avoids rework during visual design reviews.',
  },
  {
    term: 'user-friendly',
    pattern: /\buser[- ]friendly\b/gi,
    category: 'feature',
    decisionKey: 'ux_expectations',
    reason: '“User-friendly” does not specify target user flows, accessibility, or mobile needs.',
    question: 'What are the top 2 actions visitors need to complete effortlessly?',
    questionReason: 'Turns subjective usability language into testable flows.',
  },
  {
    term: 'ASAP',
    pattern: /\bASAP\b/gi,
    category: 'deadline',
    decisionKey: 'deadline',
    reason: 'No specific target date or launch milestone is given.',
    question: 'By what specific date does this need to go live?',
    questionReason: 'Determines scheduling feasibility and delivery milestones.',
  },
  {
    term: 'soon',
    pattern: /\bsoon\b/gi,
    category: 'deadline',
    decisionKey: 'deadline',
    reason: '“Soon” is open-ended and does not establish a calendar deadline.',
    question: 'What target launch date or week are you aiming for?',
    questionReason: 'Establishes a concrete timeline commitment.',
  },
  {
    term: 'quickly',
    pattern: /\bquickly\b|\bfast\b|\brush\b/gi,
    category: 'deadline',
    decisionKey: 'deadline',
    reason: '“Quickly” does not define a concrete delivery date or turnaround window.',
    question: 'What exact deadline or launch window do you need to hit?',
    questionReason: 'Sets realistic delivery expectations before work starts.',
  },
  {
    term: 'cheap',
    pattern: /\bcheap\b|\binexpensive\b|\blow[- ]cost\b|\bbudget[- ]friendly\b/gi,
    category: 'budget',
    decisionKey: 'budget',
    reason: 'No budget amount or range is given.',
    question: 'What budget range are you working within for this project?',
    questionReason: 'Ensures proposed scope matches what you want to spend.',
  },
  {
    term: 'affordable',
    pattern: /\baffordable\b/gi,
    category: 'budget',
    decisionKey: 'budget',
    reason: '“Affordable” varies widely without an explicit budget range.',
    question: 'What budget range feels comfortable for this phase of work?',
    questionReason: 'Helps tailor scope options to your target investment.',
  },
  {
    term: 'a few',
    pattern: /\ba few\b(?:\s+\w+)?/gi,
    category: 'scope',
    decisionKey: 'pages_scope',
    reason: '“A few” is an approximate count rather than an exact deliverable quantity.',
    question: 'How many exact items or pages do you need?',
    questionReason: 'Exact counts directly affect build effort and delivery time.',
  },
  {
    term: 'around',
    pattern: /\baround\b\s+\d+(?:\s+\w+)?/gi,
    category: 'scope',
    decisionKey: 'pages_scope',
    reason: 'Hedged numerical estimate leaves the final count open.',
    question: 'Can we confirm the exact count so scope is locked before starting?',
    questionReason: 'Eliminates scope ambiguity from approximate estimates.',
  },
  {
    term: 'nice',
    pattern: /\bnice\b(?:\s+(?:look|design|website|site|touch))?/gi,
    category: 'style',
    decisionKey: 'visual_style',
    reason: 'Subjective adjective without concrete visual references.',
    question: 'Could you share a couple of examples whose look and feel you like?',
    questionReason: 'Anchors aesthetic expectations early.',
  },
];

export function scanVagueTerms(requestText: string): Finding[] {
  const results: Finding[] = [];
  const seenSpans = new Set<string>();

  for (const rule of VAGUE_RULES) {
    rule.pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rule.pattern.exec(requestText)) !== null) {
      const matchedQuote = match[0];
      const startIndex = match.index;
      const endIndex = startIndex + matchedQuote.length;
      const spanKey = `${startIndex}:${endIndex}`;

      if (seenSpans.has(spanKey)) {
        continue;
      }
      seenSpans.add(spanKey);

      results.push({
        id: `vague-${rule.term.toLowerCase().replace(/\s+/g, '-')}-${startIndex}`,
        status: 'unclear',
        category: rule.category,
        title: `"${matchedQuote}"`,
        detail: rule.reason,
        quote: matchedQuote,
        startIndex,
        endIndex,
        quoteSource: 'original_request',
        reason: rule.reason,
        source: 'rule_engine',
        verifiedVerbatim: true,
        decisionKey: rule.decisionKey,
      });
    }
  }

  return results;
}

export function isQuotePurelyVague(quote: string, detail: string): { isVague: boolean; reason?: string } {
  const combined = `${quote} ${detail}`.trim();
  for (const rule of VAGUE_RULES) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(quote)) {
      // Only consider purely vague if the entire quote is basically the vague phrase (short phrase or matches rule)
      if (quote.trim().split(/\s+/).length <= 4) {
        return { isVague: true, reason: rule.reason };
      }
    }
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(detail) && detail.trim().split(/\s+/).length <= 3) {
      return { isVague: true, reason: rule.reason };
    }
  }
  if (/^(tbd|to be decided|not sure|maybe|later|flexible)$/i.test(combined)) {
    return { isVague: true, reason: 'Reply did not commit to a concrete answer.' };
  }
  return { isVague: false };
}

interface MissingDecisionSpec {
  decisionKey: string;
  title: string;
  category: FindingCategory;
  reason: string;
  question: string;
  questionReason: string;
  keywordsInFindings: RegExp;
  requiresFeatureTrigger?: RegExp;
}

const CHECKLISTS_BY_PROJECT_TYPE: Record<ProjectType, MissingDecisionSpec[]> = {
  web: [
    {
      decisionKey: 'pages_scope',
      title: 'Pages or sections',
      category: 'scope',
      reason: 'Not stated; the number and purpose of pages directly affects project scope and effort.',
      question: 'Which pages or sections do you need on the site (for example: Home, Menu, About, Contact)?',
      questionReason: 'Defines the exact page count and layout scope before quoting.',
      keywordsInFindings: /\b(page|pages|section|sections|landing|home|about|contact|multi[- ]page|single[- ]page)\b/i,
    },
    {
      decisionKey: 'online_ordering_mechanics',
      title: 'How online ordering works',
      category: 'feature',
      reason: 'Menu size, payment method, pickup, and delivery details are not stated.',
      question: 'What should customers be able to do when ordering online: browse a menu, pay online, choose pickup, or request delivery?',
      questionReason: 'Determines whether you need a simple order form or full e-commerce and payments.',
      keywordsInFindings: /\b(pickup|delivery|payment|stripe|checkout|cart|menu size|cash on delivery|paypal)\b/i,
      requiresFeatureTrigger: /\b(online ordering|order online|ecommerce|e-commerce|shop|store|cart|checkout|booking|reservation)\b/i,
    },
    {
      decisionKey: 'content_ownership',
      title: 'Who provides content',
      category: 'ownership',
      reason: 'Text, photos, logo, and menu copy responsibilities are not mentioned.',
      question: 'Who will provide the written text, product photos, and logo?',
      questionReason: 'Clarifies whether copywriting or photography needs to be included in scope.',
      keywordsInFindings: /\b(copy|text|photos|photography|images|logo|content|assets|branding)\b.*\b(provide|supply|send|client|we have|ready|included)\b/i,
    },
    {
      decisionKey: 'deadline',
      title: 'Target deadline',
      category: 'deadline',
      reason: 'No target launch date or schedule constraints are stated.',
      question: 'By what date would you like the website to be live?',
      questionReason: 'Confirms scheduling availability and milestone pacing.',
      keywordsInFindings: /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d+\s*(?:days?|weeks?|months?)|by\s+\w+|deadline|launch date|quarter|q[1-4])\b/i,
    },
    {
      decisionKey: 'domain_hosting',
      title: 'Domain and hosting',
      category: 'hosting',
      reason: 'Not mentioned in the request; account ownership and hosting setup affect launch readiness.',
      question: 'Do you already own a domain name and hosting account, or should we help set those up under your name?',
      questionReason: 'Ensures you control the domain and hosting accounts at launch.',
      keywordsInFindings: /\b(domain|hosting|host|server|vercel|netlify|godaddy|namecheap|cloudflare|aws)\b/i,
    },
    {
      decisionKey: 'definition_of_done',
      title: 'Definition of done',
      category: 'dod',
      reason: 'No acceptance criteria, revision limit, or final approval person is specified.',
      question: 'How many revision rounds should we include, and who will give final sign-off that the site is complete?',
      questionReason: 'Prevents endless revisions by agreeing on completion criteria upfront.',
      keywordsInFindings: /\b(sign[- ]off|approval|revision|acceptance|definition of done|launch criteria|approve)\b/i,
    },
    {
      decisionKey: 'budget',
      title: 'Budget range',
      category: 'budget',
      reason: 'No target budget or investment range is mentioned.',
      question: 'What budget range do you have in mind for this project?',
      questionReason: 'Helps recommend the right technical approach within your budget.',
      keywordsInFindings: /(\$|usd|eur|gbp|\d+k\b|\bbudget\b.*\d+)/i,
    },
    {
      decisionKey: 'visual_style',
      title: 'Visual style and references',
      category: 'style',
      reason: 'No visual references, color preferences, or brand style guide are mentioned.',
      question: 'Are there 2 or 3 existing websites whose visual style you want to use as inspiration?',
      questionReason: 'Provides concrete visual alignment before design begins.',
      keywordsInFindings: /\b(brand guide|style guide|figma|reference|inspiration|color palette|colors)\b/i,
    },
  ],
  branding: [
    {
      decisionKey: 'brand_deliverables',
      title: 'Exact brand deliverables',
      category: 'deliverable',
      reason: 'Deliverable list (logo variations, color palette, typography, brand guidelines) is not defined.',
      question: 'Which deliverables do you need: primary logo, secondary marks, color palette, font system, or a full brand guide?',
      questionReason: 'Defines the exact asset package included in the engagement.',
      keywordsInFindings: /\b(logo|palette|typography|brand guide|guidelines|stationary|business card|social kit)\b/i,
    },
    {
      decisionKey: 'brand_audience',
      title: 'Target audience and positioning',
      category: 'scope',
      reason: 'Intended customers, tone, and market positioning are not stated.',
      question: 'Who is your ideal customer, and how should the brand feel compared to competitors?',
      questionReason: 'Guides creative direction so concepts resonate with the right audience.',
      keywordsInFindings: /\b(audience|customers|market|positioning|competitors|tone)\b/i,
    },
    {
      decisionKey: 'deadline',
      title: 'Target deadline',
      category: 'deadline',
      reason: 'No launch date or milestone timeline is provided.',
      question: 'When do you need the final brand files ready to use?',
      questionReason: 'Sets review cycles and concept presentation dates.',
      keywordsInFindings: /\b(\d+\s*(?:days?|weeks?|months?)|deadline|launch|by\s+\w+)\b/i,
    },
    {
      decisionKey: 'file_formats_ownership',
      title: 'Source files and usage rights',
      category: 'ownership',
      reason: 'Required file formats (SVG, PNG, print PDF) and usage scope are unstated.',
      question: 'Where will the brand be used (web, print, packaging), and which file formats do you need?',
      questionReason: 'Ensures deliverables match print and digital production needs.',
      keywordsInFindings: /\b(svg|eps|pdf|png|vector|source file|print|packaging)\b/i,
    },
    {
      decisionKey: 'definition_of_done',
      title: 'Concepts and revision rounds',
      category: 'dod',
      reason: 'Number of initial concepts, included revisions, and approval owner are unstated.',
      question: 'How many design concepts and revision rounds are expected, and who approves the final direction?',
      questionReason: 'Keeps creative iterations structured and on schedule.',
      keywordsInFindings: /\b(revision|concept|sign[- ]off|approval|approve)\b/i,
    },
    {
      decisionKey: 'budget',
      title: 'Budget range',
      category: 'budget',
      reason: 'No budget range is stated.',
      question: 'What budget range have you allocated for this branding project?',
      questionReason: 'Determines how deep the brand exploration and asset package can go.',
      keywordsInFindings: /(\$|usd|eur|gbp|\d+k\b|\bbudget\b.*\d+)/i,
    },
  ],
  content: [
    {
      decisionKey: 'content_format_volume',
      title: 'Content format and word count',
      category: 'deliverable',
      reason: 'Exact number of articles, pages, or posts and target length are not stated.',
      question: 'How many pieces of content do you need, and roughly how long should each piece be?',
      questionReason: 'Volume and length directly drive writing and editing time.',
      keywordsInFindings: /\b(\d+\s*(?:articles?|posts?|pages?|emails?|words?)|word count)\b/i,
    },
    {
      decisionKey: 'research_sme',
      title: 'Source material and subject input',
      category: 'ownership',
      reason: 'Whether briefs, interviews, or product docs will be supplied is unstated.',
      question: 'Will you provide source notes or interviews, or does the work require independent research?',
      questionReason: 'Determines research time and subject-matter review needs.',
      keywordsInFindings: /\b(interview|brief|source|notes|research|sme|outline)\b/i,
    },
    {
      decisionKey: 'deadline',
      title: 'Publishing schedule and deadline',
      category: 'deadline',
      reason: 'Delivery dates or publishing cadence are omitted.',
      question: 'What is your target delivery date or weekly publishing schedule?',
      questionReason: 'Establishes drafting and review turnarounds.',
      keywordsInFindings: /\b(\d+\s*(?:days?|weeks?|months?)|deadline|cadence|weekly|monthly)\b/i,
    },
    {
      decisionKey: 'definition_of_done',
      title: 'Editing rounds and final approval',
      category: 'dod',
      reason: 'Review process, SEO requirements, and final sign-off are missing.',
      question: 'How many editing rounds should be included, and who signs off on final drafts?',
      questionReason: 'Sets clear boundaries for feedback and completion.',
      keywordsInFindings: /\b(revision|edit|seo|sign[- ]off|approval|approve)\b/i,
    },
    {
      decisionKey: 'budget',
      title: 'Budget range',
      category: 'budget',
      reason: 'No budget or rate expectation is stated.',
      question: 'What budget range do you have set aside for this content work?',
      questionReason: 'Helps match scope and deliverables to your budget.',
      keywordsInFindings: /(\$|usd|eur|gbp|\d+k\b|\bbudget\b.*\d+)/i,
    },
  ],
  software: [
    {
      decisionKey: 'core_workflows',
      title: 'Core user roles and workflows',
      category: 'feature',
      reason: 'User roles, permissions, and end-to-end feature flows are not defined.',
      question: 'Which user roles will use the application, and what are the must-have workflows for v1?',
      questionReason: 'Prevents hidden complexity in authentication, roles, and core screens.',
      keywordsInFindings: /\b(admin|user role|workflow|screen|login|auth|dashboard|api)\b/i,
    },
    {
      decisionKey: 'integrations_data',
      title: 'Data storage and third-party integrations',
      category: 'scope',
      reason: 'Required external APIs, existing databases, or data migration needs are unstated.',
      question: 'Does the app need to connect to any existing databases, payment systems, or external tools?',
      questionReason: 'Integrations often represent a major share of engineering effort.',
      keywordsInFindings: /\b(database|postgres|firebase|stripe|oauth|api|integration|webhook|import|export)\b/i,
    },
    {
      decisionKey: 'content_ownership',
      title: 'Design assets and copy ownership',
      category: 'ownership',
      reason: 'Responsibility for UI designs, wireframes, and copy is not specified.',
      question: 'Do you already have UI designs or wireframes, or should design be included in the scope?',
      questionReason: 'Clarifies whether engineering starts from existing designs or from scratch.',
      keywordsInFindings: /\b(figma|wireframe|design|copy|assets|ui kit)\b/i,
    },
    {
      decisionKey: 'deadline',
      title: 'Target launch date',
      category: 'deadline',
      reason: 'No release date or milestone target is given.',
      question: 'What target date are you aiming to launch the first working version?',
      questionReason: 'Determines what can fit safely into the initial release.',
      keywordsInFindings: /\b(\d+\s*(?:days?|weeks?|months?)|deadline|launch|milestone)\b/i,
    },
    {
      decisionKey: 'domain_hosting',
      title: 'Deployment and infrastructure ownership',
      category: 'hosting',
      reason: 'Cloud hosting, environment accounts, and repository ownership are not addressed.',
      question: 'Where should the application be hosted, and under whose cloud/GitHub accounts will it live?',
      questionReason: 'Establishes deployment environment and account ownership early.',
      keywordsInFindings: /\b(aws|gcp|vercel|cloud|server|github|repo|hosting|domain)\b/i,
    },
    {
      decisionKey: 'definition_of_done',
      title: 'Testing, acceptance, and sign-off',
      category: 'dod',
      reason: 'Acceptance criteria, QA scope, and post-launch handoff expectations are missing.',
      question: 'What testing or acceptance criteria will confirm the build is ready for final sign-off?',
      questionReason: 'Creates an objective milestone for project completion.',
      keywordsInFindings: /\b(testing|qa|acceptance|sign[- ]off|approval|handoff)\b/i,
    },
    {
      decisionKey: 'budget',
      title: 'Budget range',
      category: 'budget',
      reason: 'No target budget range is stated.',
      question: 'What budget range are you targeting for this initial build?',
      questionReason: 'Helps prioritize must-have features for the first release.',
      keywordsInFindings: /(\$|usd|eur|gbp|\d+k\b|\bbudget\b.*\d+)/i,
    },
  ],
};

function mapCategoryToDecisionKey(category: FindingCategory, title: string, detail: string): string {
  const combined = `${title} ${detail}`.toLowerCase();
  if (category === 'deadline') return 'deadline';
  if (category === 'budget') return 'budget';
  if (category === 'style') return 'visual_style';
  if (category === 'hosting') return 'domain_hosting';
  if (category === 'dod') return 'definition_of_done';
  if (category === 'ownership' || category === 'responsibility') return 'content_ownership';
  if (/\b(online ordering|order online|payment|pickup|delivery|checkout|menu)\b/.test(combined)) {
    return 'online_ordering_mechanics';
  }
  if (/\b(page|pages|section|sections)\b/.test(combined)) return 'pages_scope';
  return category;
}

export function getTierForCategory(category: FindingCategory, decisionKey?: string): {
  tier: PriorityTier;
  tierLabel: string;
} {
  if (
    category === 'deliverable' ||
    category === 'feature' ||
    category === 'scope' ||
    decisionKey === 'pages_scope' ||
    decisionKey === 'online_ordering_mechanics'
  ) {
    return { tier: 1, tierLabel: 'Deliverables & Scope' };
  }
  if (category === 'deadline' || decisionKey === 'deadline') {
    return { tier: 2, tierLabel: 'Deadline & Timeline' };
  }
  if (
    category === 'ownership' ||
    category === 'responsibility' ||
    category === 'hosting' ||
    decisionKey === 'content_ownership' ||
    decisionKey === 'domain_hosting'
  ) {
    return { tier: 3, tierLabel: 'Content Ownership & Infrastructure' };
  }
  if (category === 'dod' || decisionKey === 'definition_of_done') {
    return { tier: 4, tierLabel: 'Definition of Done' };
  }
  return { tier: 5, tierLabel: 'Budget & Style Preferences' };
}

/**
 * Deterministic pipeline combining AI extracted findings with verbatim verification,
 * vague-term scanning, multi-project-type missing-decision checks, brief assembly,
 * and 5-tier impact question ranking.
 */
export function buildVerifiedAnalysis(params: {
  requestText: string;
  projectType: ProjectType;
  aiOutput: RawAiExtractionOutput | null;
  aiStatus: {
    provider: string;
    model: string;
    fallbackUsed: boolean;
    notice?: string;
  };
}): AnalyzeResponsePayload {
  const { requestText, projectType, aiOutput, aiStatus } = params;

  const confirmedFindings: Finding[] = [];
  const unclearFindings: Finding[] = [];
  const rejectedExtractions: RejectedExtraction[] = [];
  const seenConfirmedQuotes = new Set<string>();

  // 1. Run deterministic vague-term scanner first
  const ruleVagueFindings = scanVagueTerms(requestText);
  unclearFindings.push(...ruleVagueFindings);

  // 2. Verify every AI extracted item against verbatim rules
  if (aiOutput && Array.isArray(aiOutput.extractedItems)) {
    aiOutput.extractedItems.forEach((item, index) => {
      const verbatim = verifyVerbatimQuote(requestText, item.quote);
      if (!verbatim.valid || !verbatim.matchedQuote) {
        rejectedExtractions.push({
          title: item.title,
          attemptedQuote: item.quote || '(empty quote)',
          reason: 'Removed: supporting quote does not appear verbatim in the original request.',
        });
        return;
      }

      const vagueCheck = isQuotePurelyVague(verbatim.matchedQuote, item.detail);
      const decisionKey = mapCategoryToDecisionKey(item.category, item.title, item.detail);

      if (item.isVagueOrHedged || vagueCheck.isVague) {
        // Avoid duplicating an already flagged span from the rule scanner
        const alreadyFlagged = unclearFindings.some(
          (f) =>
            f.startIndex !== undefined &&
            verbatim.startIndex !== undefined &&
            Math.max(f.startIndex, verbatim.startIndex) <
              Math.min(f.endIndex ?? 0, verbatim.endIndex ?? 0)
        );
        if (!alreadyFlagged) {
          const reason =
            item.uncertaintyReason ||
            vagueCheck.reason ||
            'Wording is subjective or lacks concrete specifics.';
          unclearFindings.push({
            id: `ai-unclear-${index}`,
            status: 'unclear',
            category: item.category,
            title: item.title,
            detail: reason,
            quote: verbatim.matchedQuote,
            startIndex: verbatim.startIndex,
            endIndex: verbatim.endIndex,
            quoteSource: 'original_request',
            reason,
            source: 'original_request',
            verifiedVerbatim: true,
            decisionKey,
          });
        }
        return;
      }

      const quoteKey = `${verbatim.startIndex}:${verbatim.endIndex}`;
      if (seenConfirmedQuotes.has(quoteKey)) {
        return;
      }
      seenConfirmedQuotes.add(quoteKey);

      confirmedFindings.push({
        id: `confirmed-${index}`,
        status: 'confirmed',
        category: item.category,
        title: item.title,
        detail: item.detail,
        quote: verbatim.matchedQuote,
        startIndex: verbatim.startIndex,
        endIndex: verbatim.endIndex,
        quoteSource: 'original_request',
        source: 'original_request',
        verifiedVerbatim: true,
        decisionKey,
      });
    });
  } else {
    // Circuit breaker deterministic extraction for deliverables when AI fails:
    // Only promote explicit concrete nouns/phrases matched directly from requestText, never invent!
    const fallbackMatches: Array<{ pattern: RegExp; category: FindingCategory; label: string }> = [
      {
        pattern: /\b(?:website|web\s*site|landing\s*page|web\s*app|mobile\s*app|logo|brand\s*identity|blog\s*posts?)\b(?:\s+for\s+(?:my|our|a|the)\s+[a-z0-9\s-]{2,30})?/gi,
        category: 'deliverable',
        label: 'Deliverable',
      },
      {
        pattern: /\b(?:online\s+ordering|contact\s+form|booking\s+system|user\s+login|payment\s+integration|newsletter\s+signup|e-commerce|checkout)\b/gi,
        category: 'feature',
        label: 'Feature',
      },
    ];

    fallbackMatches.forEach((m, idx) => {
      m.pattern.lastIndex = 0;
      const match = m.pattern.exec(requestText);
      if (match) {
        const quote = match[0];
        const verbatim = verifyVerbatimQuote(requestText, quote);
        if (verbatim.valid && verbatim.matchedQuote) {
          const quoteKey = `${verbatim.startIndex}:${verbatim.endIndex}`;
          if (!seenConfirmedQuotes.has(quoteKey)) {
            seenConfirmedQuotes.add(quoteKey);
            confirmedFindings.push({
              id: `fallback-confirmed-${idx}`,
              status: 'confirmed',
              category: m.category,
              title: `${m.label}: ${verbatim.matchedQuote}`,
              detail: verbatim.matchedQuote,
              quote: verbatim.matchedQuote,
              startIndex: verbatim.startIndex,
              endIndex: verbatim.endIndex,
              quoteSource: 'original_request',
              source: 'rule_engine',
              verifiedVerbatim: true,
              decisionKey: m.category,
            });
          }
        }
      }
    });
  }

  // 3. Scan missing decisions for the selected project type
  const missingFindings: Finding[] = [];
  const checklist = CHECKLISTS_BY_PROJECT_TYPE[projectType] || CHECKLISTS_BY_PROJECT_TYPE.web;
  const allConfirmedText = confirmedFindings.map((f) => `${f.title} ${f.detail} ${f.quote ?? ''}`).join(' ');
  const confirmedDecisionKeys = new Set<string>(
    confirmedFindings
      .map((f) => f.decisionKey)
      .filter((k): k is string => Boolean(k))
  );
  const unclearDecisionKeys = new Set<string>(
    unclearFindings
      .map((f) => f.decisionKey)
      .filter((k): k is string => Boolean(k))
  );

  for (const spec of checklist) {
    if (spec.requiresFeatureTrigger && !spec.requiresFeatureTrigger.test(requestText)) {
      continue;
    }

    const coveredByConfirmedKey = confirmedDecisionKeys.has(spec.decisionKey);
    const coveredByUnclearKey =
      spec.decisionKey !== 'pages_scope' && unclearDecisionKeys.has(spec.decisionKey);
    const coveredByConfirmedText =
      spec.decisionKey !== 'online_ordering_mechanics' &&
      spec.keywordsInFindings.test(allConfirmedText);

    if (!coveredByConfirmedKey && !coveredByUnclearKey && !coveredByConfirmedText) {
      missingFindings.push({
        id: `missing-${spec.decisionKey}`,
        status: 'missing',
        category: spec.category,
        title: spec.title,
        detail: spec.reason,
        reason: spec.reason,
        source: 'rule_engine',
        verifiedVerbatim: false,
        decisionKey: spec.decisionKey,
      });
    }
  }

  const allFindings = [...confirmedFindings, ...unclearFindings, ...missingFindings];

  // 4. Build Brief strictly from Confirmed findings + Deliverables checklist
  const { brief, deliverables } = buildBriefFromFindings(allFindings, projectType);

  // 5. Build 5-Tier Impact-Ranked Questions from Unclear & Missing findings
  const questions = buildPrioritizedQuestions(allFindings, projectType, aiOutput?.suggestedQuestions);

  return {
    projectType,
    findings: allFindings,
    brief,
    deliverables,
    questions,
    rejectedExtractions,
    stats: {
      confirmedCount: confirmedFindings.length,
      unclearCount: unclearFindings.length,
      missingCount: missingFindings.length,
      hallucinationsBlocked: rejectedExtractions.length,
    },
    aiStatus,
  };
}

export function buildBriefFromFindings(
  findings: Finding[],
  projectType: ProjectType
): { brief: BriefField[]; deliverables: DeliverableItem[] } {
  const confirmed = findings.filter((f) => f.status === 'confirmed');
  const unclear = findings.filter((f) => f.status === 'unclear');

  const findConfirmedBy = (predicate: (f: Finding) => boolean) => confirmed.filter(predicate);

  const deliverableMatches = findConfirmedBy((f) => f.category === 'deliverable');
  const featureMatches = findConfirmedBy((f) => f.category === 'feature');
  const scopeMatches = findConfirmedBy((f) => f.category === 'scope' || f.decisionKey === 'pages_scope');
  const deadlineMatches = findConfirmedBy((f) => f.category === 'deadline' || f.decisionKey === 'deadline');
  const budgetMatches = findConfirmedBy((f) => f.category === 'budget' || f.decisionKey === 'budget');
  const ownerMatches = findConfirmedBy(
    (f) => f.category === 'ownership' || f.category === 'responsibility' || f.decisionKey === 'content_ownership'
  );
  const styleMatches = findConfirmedBy((f) => f.category === 'style' || f.decisionKey === 'visual_style');
  const hostingMatches = findConfirmedBy((f) => f.category === 'hosting' || f.decisionKey === 'domain_hosting');
  const dodMatches = findConfirmedBy((f) => f.category === 'dod' || f.decisionKey === 'definition_of_done');

  const hasUnclearOrdering = unclear.some((f) => f.decisionKey === 'online_ordering_mechanics') ||
    findings.some((f) => f.status === 'missing' && f.decisionKey === 'online_ordering_mechanics');

  const projectSummary =
    deliverableMatches.length > 0
      ? deliverableMatches.map((f) => f.detail || f.title).join('; ')
      : 'To be confirmed';

  const featuresSummary =
    featureMatches.length > 0
      ? featureMatches
          .map((f) => {
            const base = f.detail || f.title;
            return /order/i.test(base) && hasUnclearOrdering ? `${base} (details to be confirmed)` : base;
          })
          .join('; ')
      : 'To be confirmed';

  const formatField = (matches: Finding[]): { value: string; confirmed: boolean; sourceNote?: string } => {
    if (matches.length === 0) {
      return { value: 'To be confirmed', confirmed: false };
    }
    const sources = Array.from(
      new Set(
        matches.map((m) =>
          m.source === 'user_manual'
            ? 'Provided by user'
            : m.quoteSource === 'client_reply'
              ? 'Client reply'
              : 'Original request'
        )
      )
    );
    return {
      value: matches.map((m) => m.detail || m.title).join('; '),
      confirmed: true,
      sourceNote: sources.join(' · '),
    };
  };

  const scopeLabel =
    projectType === 'branding'
      ? 'Deliverable Assets'
      : projectType === 'content'
        ? 'Format & Word Count'
        : projectType === 'software'
          ? 'Core Screens & Roles'
          : 'Pages / Sections';

  const hostingLabel =
    projectType === 'branding'
      ? 'File Formats & Usage'
      : projectType === 'content'
        ? 'Publishing Channels'
        : 'Domain & Hosting';

  const brief: BriefField[] = [
    {
      key: 'project',
      label: 'Project',
      value: projectSummary,
      confirmed: deliverableMatches.length > 0,
      sourceNote: deliverableMatches.length > 0 ? formatField(deliverableMatches).sourceNote : undefined,
    },
    {
      key: 'features',
      label: 'Features',
      value: featuresSummary,
      confirmed: featureMatches.length > 0,
      sourceNote: featureMatches.length > 0 ? formatField(featureMatches).sourceNote : undefined,
    },
    {
      key: 'pages',
      label: scopeLabel,
      ...formatField(scopeMatches),
    },
    {
      key: 'deadline',
      label: 'Deadline',
      ...formatField(deadlineMatches),
    },
    {
      key: 'budget',
      label: 'Budget',
      ...formatField(budgetMatches),
    },
    {
      key: 'content_provider',
      label: 'Content Provider',
      ...formatField(ownerMatches),
    },
    {
      key: 'visual_style',
      label: 'Visual Style',
      ...formatField(styleMatches),
    },
    {
      key: 'domain_hosting',
      label: hostingLabel,
      ...formatField(hostingMatches),
    },
    {
      key: 'definition_of_done',
      label: 'Definition of Done',
      ...formatField(dodMatches),
    },
  ];

  const deliverables: DeliverableItem[] = [...deliverableMatches, ...featureMatches, ...scopeMatches].map(
    (f, idx) => ({
      id: `deliv-${f.id}-${idx}`,
      label: f.title,
      quote: f.quote,
      completed: false,
      confirmed: true,
    })
  );

  return { brief, deliverables };
}

export function buildPrioritizedQuestions(
  findings: Finding[],
  projectType: ProjectType,
  aiQuestions?: Array<{ targetTopic: string; question: string; reason: string; category: FindingCategory }>
): ClarificationQuestion[] {
  const openFindings = findings.filter((f) => f.status === 'unclear' || f.status === 'missing');
  const checklist = CHECKLISTS_BY_PROJECT_TYPE[projectType] || CHECKLISTS_BY_PROJECT_TYPE.web;
  const generated: ClarificationQuestion[] = [];
  const seenKeys = new Set<string>();

  for (const f of openFindings) {
    const key = f.decisionKey || `${f.category}:${f.title.toLowerCase()}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const { tier, tierLabel } = getTierForCategory(f.category, f.decisionKey);

    // Prefer deterministic plain-language question from checklist/vague-rules if matched
    const checklistMatch = checklist.find((c) => c.decisionKey === f.decisionKey);
    const vagueMatch = VAGUE_RULES.find(
      (r) => f.title.toLowerCase().includes(r.term.toLowerCase()) || r.decisionKey === f.decisionKey
    );
    const aiMatch = aiQuestions?.find(
      (q) =>
        q.category === f.category ||
        q.targetTopic.toLowerCase().includes(f.title.replace(/"/g, '').toLowerCase())
    );

    const questionText =
      checklistMatch?.question ||
      vagueMatch?.question ||
      aiMatch?.question ||
      `Could you clarify your expectations for ${f.title.replace(/"/g, '')}?`;

    const reasonText =
      checklistMatch?.questionReason ||
      vagueMatch?.questionReason ||
      aiMatch?.reason ||
      f.reason ||
      'Helps lock down scope before estimating time or cost.';

    generated.push({
      id: `q-${f.id}`,
      findingId: f.id,
      tier,
      tierLabel,
      question: questionText,
      reason: reasonText,
    });
  }

  // Strictly sort by 5-tier impact sequence: 1 (Scope) -> 2 (Deadline) -> 3 (Ownership) -> 4 (DoD) -> 5 (Budget & Style)
  return generated.sort((a, b) => a.tier - b.tier);
}

/**
 * Verifies AI mappings from a pasted client reply using the exact same
 * verbatim quote check against `clientReply` before promoting any finding to Confirmed.
 */
export function verifyClientReplyMappings(params: {
  requestText: string;
  clientReply: string;
  projectType: ProjectType;
  existingFindings: Finding[];
  aiOutput: RawAiReplyMappingOutput | null;
  aiStatus: {
    provider: string;
    model: string;
    fallbackUsed: boolean;
    notice?: string;
  };
}): MapReplyResponsePayload {
  const { clientReply, projectType, existingFindings, aiOutput, aiStatus } = params;

  const updatedFindings = existingFindings.map((f) => ({ ...f }));
  const verifiedUpdates: MapReplyResponsePayload['verifiedUpdates'] = [];
  const rejectedMappings: RejectedExtraction[] = [];

  if (aiOutput && Array.isArray(aiOutput.mappings)) {
    for (const mapping of aiOutput.mappings) {
      const targetIndex = updatedFindings.findIndex((f) => f.id === mapping.findingId);
      if (targetIndex === -1) continue;

      const target = updatedFindings[targetIndex];
      if (target.status === 'confirmed') continue;

      const verbatim = verifyVerbatimQuote(clientReply, mapping.quoteFromReply);
      if (!verbatim.valid || !verbatim.matchedQuote) {
        rejectedMappings.push({
          title: mapping.clarifiedTitle || target.title,
          attemptedQuote: mapping.quoteFromReply || '(empty quote)',
          reason: 'Rejected: supporting quote was not found verbatim in the client reply.',
        });
        continue;
      }

      const vagueCheck = isQuotePurelyVague(verbatim.matchedQuote, mapping.clarifiedDetail);
      if (mapping.stillVague || vagueCheck.isVague) {
        rejectedMappings.push({
          title: mapping.clarifiedTitle || target.title,
          attemptedQuote: verbatim.matchedQuote,
          reason:
            mapping.uncertaintyReason ||
            vagueCheck.reason ||
            'Remains Unclear: reply still uses vague or non-committal wording.',
        });
        continue;
      }

      const previousTitle = target.title;
      updatedFindings[targetIndex] = {
        ...target,
        status: 'confirmed',
        category: mapping.category || target.category,
        title: mapping.clarifiedTitle,
        detail: mapping.clarifiedDetail,
        quote: verbatim.matchedQuote,
        startIndex: verbatim.startIndex,
        endIndex: verbatim.endIndex,
        quoteSource: 'client_reply',
        source: 'client_reply',
        verifiedVerbatim: true,
        reason: undefined,
      };

      verifiedUpdates.push({
        findingId: target.id,
        previousTitle,
        newTitle: mapping.clarifiedTitle,
        quote: verbatim.matchedQuote,
        startIndex: verbatim.startIndex ?? 0,
        endIndex: verbatim.endIndex ?? verbatim.matchedQuote.length,
      });
    }
  }

  const { brief, deliverables } = buildBriefFromFindings(updatedFindings, projectType);
  const questions = buildPrioritizedQuestions(updatedFindings, projectType);

  return {
    findings: updatedFindings,
    brief,
    deliverables,
    questions,
    verifiedUpdates,
    rejectedMappings,
    aiStatus,
  };
}
