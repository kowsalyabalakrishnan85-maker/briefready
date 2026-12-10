import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  Finding,
  ProjectType,
  RawAiExtractionOutput,
  RawAiReplyMappingOutput,
} from './types.ts';

export const GEMINI_MODEL = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length === 0) {
    return null;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function extractRequirementsWithGemini(
  requestText: string,
  projectType: ProjectType
): Promise<{
  data: RawAiExtractionOutput | null;
  fallbackUsed: boolean;
  notice?: string;
}> {
  const ai = createGeminiClient();
  if (!ai) {
    return {
      data: null,
      fallbackUsed: true,
      notice:
        'GEMINI_API_KEY is not configured in server secrets. Running deterministic rule-based scanner only (no AI extraction).',
    };
  }

  const systemInstruction = [
    'You are a strict, factual requirements extractor for BriefReady.',
    'Analyze the client project request (project type: ' + projectType + ').',
    'Extract ONLY details directly stated in the request text across: deliverables, features, constraints, dates, budget, ownership, style, hosting, and definition of done.',
    'RULES:',
    '1. Every single extracted item MUST include a word-for-word, exact substring `quote` copied directly from the client request text.',
    '2. NEVER invent, assume, infer, or extrapolate details not explicitly present in the request.',
    '3. If a detail uses subjective, hedged, or ambiguous words (e.g., "simple", "modern", "clean", "ASAP", "cheap", "a few", "soon", "quickly"), set `isVagueOrHedged` to true and explain why in `uncertaintyReason`.',
    '4. For clear, concrete deliverables or features (e.g., "website for my bakery", "online ordering"), set `isVagueOrHedged` to false.',
    '5. Keep titles concise and plain-language.',
  ].join('\n');

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Client request:\n"""\n${requestText}\n"""`,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            extractedItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: {
                    type: Type.STRING,
                    enum: [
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
                    ],
                  },
                  title: { type: Type.STRING },
                  detail: { type: Type.STRING },
                  quote: { type: Type.STRING },
                  isVagueOrHedged: { type: Type.BOOLEAN },
                  uncertaintyReason: { type: Type.STRING },
                },
                required: ['category', 'title', 'detail', 'quote', 'isVagueOrHedged'],
              },
            },
            suggestedQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  targetTopic: { type: Type.STRING },
                  question: { type: Type.STRING },
                  reason: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: [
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
                    ],
                  },
                },
                required: ['targetTopic', 'question', 'reason', 'category'],
              },
            },
          },
          required: ['extractedItems', 'suggestedQuestions'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return {
        data: null,
        fallbackUsed: true,
        notice: 'Gemini returned an empty response. Deterministic rule-based checks ran instead.',
      };
    }

    const parsed = JSON.parse(rawText) as RawAiExtractionOutput;
    return {
      data: parsed,
      fallbackUsed: false,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Gemini API error';
    return {
      data: null,
      fallbackUsed: true,
      notice: `AI service error (${message}). Deterministic rule-based checks ran instead so no unverified details were invented.`,
    };
  }
}

export async function mapClientReplyWithGemini(params: {
  requestText: string;
  clientReply: string;
  openFindings: Finding[];
}): Promise<{
  data: RawAiReplyMappingOutput | null;
  fallbackUsed: boolean;
  notice?: string;
}> {
  const ai = createGeminiClient();
  if (!ai) {
    return {
      data: null,
      fallbackUsed: true,
      notice:
        'GEMINI_API_KEY is not configured in server secrets. You can confirm items manually in the Review tab.',
    };
  }

  const openList = params.openFindings
    .map((f) => `- ID: ${f.id} | Status: ${f.status} | Topic: ${f.title} | Category: ${f.category}`)
    .join('\n');

  const systemInstruction = [
    'You map a client follow-up reply to open Unclear or Missing project findings.',
    'RULES:',
    '1. Only create a mapping if the client reply directly answers one of the open finding IDs listed.',
    '2. `quoteFromReply` MUST be an exact, word-for-word substring copied from the Client Reply text.',
    '3. NEVER invent or paraphrase `quoteFromReply`.',
    '4. If the client reply is still vague or non-committal (e.g. "still figuring out budget", "sometime next month maybe"), set `stillVague` to true.',
    '5. Provide a clean, brief `clarifiedTitle` and `clarifiedDetail` summarizing the concrete answer.',
  ].join('\n');

  const prompt = [
    'Open findings to resolve:',
    openList,
    '',
    'Client reply text:',
    `"""\n${params.clientReply}\n"""`,
  ].join('\n');

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            mappings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  findingId: { type: Type.STRING },
                  clarifiedTitle: { type: Type.STRING },
                  clarifiedDetail: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: [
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
                    ],
                  },
                  quoteFromReply: { type: Type.STRING },
                  stillVague: { type: Type.BOOLEAN },
                  uncertaintyReason: { type: Type.STRING },
                },
                required: [
                  'findingId',
                  'clarifiedTitle',
                  'clarifiedDetail',
                  'category',
                  'quoteFromReply',
                  'stillVague',
                ],
              },
            },
          },
          required: ['mappings'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return {
        data: null,
        fallbackUsed: true,
        notice: 'Gemini returned an empty response while mapping the client reply.',
      };
    }

    const parsed = JSON.parse(rawText) as RawAiReplyMappingOutput;
    return {
      data: parsed,
      fallbackUsed: false,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Gemini API error';
    return {
      data: null,
      fallbackUsed: true,
      notice: `AI mapping failed (${message}). Confirm answers manually in the Review tab.`,
    };
  }
}
