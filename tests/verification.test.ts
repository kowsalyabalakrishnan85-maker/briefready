import assert from 'node:assert/strict';
import type { ProjectType, RawAiExtractionOutput, RawAiReplyMappingOutput } from '../server/types.ts';
import {
  buildVerifiedAnalysis,
  verifyClientReplyMappings,
  verifyVerbatimQuote,
} from '../server/verification.ts';

interface SampleTestCase {
  id: string;
  projectType: ProjectType;
  requestText: string;
  mockAiOutput: RawAiExtractionOutput | null;
  expectedConfirmedMin: number;
  expectedUnclearMin: number;
  expectedMissingMin: number;
}

const SAMPLE_TEST_SUITE: SampleTestCase[] = [
  {
    id: '01-bakery-benchmark',
    projectType: 'web',
    requestText:
      'Hi, I need a simple website for my bakery. It should look modern and have online ordering. I need it ASAP and it should be cheap.',
    mockAiOutput: {
      extractedItems: [
        {
          category: 'deliverable',
          title: 'Deliverable: website for a bakery',
          detail: 'Website for a bakery',
          quote: 'website for my bakery',
          isVagueOrHedged: false,
        },
        {
          category: 'feature',
          title: 'Feature: online ordering',
          detail: 'Online ordering',
          quote: 'online ordering',
          isVagueOrHedged: false,
        },
        // Intentional AI hallucination to verify our engine blocks it!
        {
          category: 'budget',
          title: 'Budget: $500',
          detail: '$500 budget',
          quote: 'around $500 total',
          isVagueOrHedged: false,
        },
      ],
      suggestedQuestions: [],
    },
    expectedConfirmedMin: 2,
    expectedUnclearMin: 4,
    expectedMissingMin: 4,
  },
  {
    id: '02-portfolio-vague',
    projectType: 'web',
    requestText: 'Need a clean portfolio site with a few pages soon.',
    mockAiOutput: null,
    expectedConfirmedMin: 0,
    expectedUnclearMin: 3,
    expectedMissingMin: 4,
  },
  {
    id: '03-dental-clinic',
    projectType: 'web',
    requestText:
      'Looking to build a website for our dental clinic with appointment booking. Needs to look modern and be affordable.',
    mockAiOutput: {
      extractedItems: [
        {
          category: 'deliverable',
          title: 'Deliverable: website for dental clinic',
          detail: 'Website for dental clinic',
          quote: 'website for our dental clinic',
          isVagueOrHedged: false,
        },
        {
          category: 'feature',
          title: 'Feature: appointment booking',
          detail: 'Appointment booking',
          quote: 'appointment booking',
          isVagueOrHedged: false,
        },
      ],
      suggestedQuestions: [],
    },
    expectedConfirmedMin: 2,
    expectedUnclearMin: 2,
    expectedMissingMin: 3,
  },
  {
    id: '04-ecommerce-paraphrased-quote-blocked',
    projectType: 'web',
    requestText: 'We sell handmade candles and want a website with checkout.',
    mockAiOutput: {
      extractedItems: [
        {
          category: 'deliverable',
          title: 'Deliverable: candle store',
          detail: 'Handmade candle website',
          quote: 'website for handmade candles', // Not verbatim! Must be blocked!
          isVagueOrHedged: false,
        },
        {
          category: 'feature',
          title: 'Feature: checkout',
          detail: 'Checkout flow',
          quote: 'checkout',
          isVagueOrHedged: false,
        },
      ],
      suggestedQuestions: [],
    },
    expectedConfirmedMin: 1,
    expectedUnclearMin: 0,
    expectedMissingMin: 4,
  },
  {
    id: '05-branding-roaster',
    projectType: 'branding',
    requestText:
      'Launching a specialty coffee roaster and need a clean logo and brand kit soon. Keep it affordable.',
    mockAiOutput: {
      extractedItems: [
        {
          category: 'deliverable',
          title: 'Deliverable: logo and brand kit',
          detail: 'Logo and brand kit',
          quote: 'logo and brand kit',
          isVagueOrHedged: false,
        },
      ],
      suggestedQuestions: [],
    },
    expectedConfirmedMin: 1,
    expectedUnclearMin: 3,
    expectedMissingMin: 3,
  },
  {
    id: '06-branding-minimal',
    projectType: 'branding',
    requestText: 'Can you design a modern logo for my consulting firm ASAP?',
    mockAiOutput: null,
    expectedConfirmedMin: 0,
    expectedUnclearMin: 2,
    expectedMissingMin: 4,
  },
  {
    id: '07-content-blog',
    projectType: 'content',
    requestText: 'We need a few blog posts written quickly for our SaaS launch. Keep it simple.',
    mockAiOutput: null,
    expectedConfirmedMin: 0,
    expectedUnclearMin: 3,
    expectedMissingMin: 3,
  },
  {
    id: '08-content-detailed',
    projectType: 'content',
    requestText:
      'Need 6 blog posts of 1200 words each by May 30 for $1500. Our marketing lead will provide outlines and give final approval after 1 edit round.',
    mockAiOutput: {
      extractedItems: [
        {
          category: 'deliverable',
          title: 'Deliverable: 6 blog posts of 1200 words',
          detail: '6 blog posts of 1200 words each',
          quote: '6 blog posts of 1200 words each',
          isVagueOrHedged: false,
        },
        {
          category: 'deadline',
          title: 'Deadline: May 30',
          detail: 'by May 30',
          quote: 'by May 30',
          isVagueOrHedged: false,
        },
        {
          category: 'budget',
          title: 'Budget: $1500',
          detail: '$1500',
          quote: '$1500',
          isVagueOrHedged: false,
        },
      ],
      suggestedQuestions: [],
    },
    expectedConfirmedMin: 3,
    expectedUnclearMin: 0,
    expectedMissingMin: 0,
  },
  {
    id: '09-software-booking-app',
    projectType: 'software',
    requestText:
      'We want a web app for our fitness studio with class booking and around 3 admin screens. Needs to look modern and launch quickly.',
    mockAiOutput: {
      extractedItems: [
        {
          category: 'deliverable',
          title: 'Deliverable: web app for fitness studio',
          detail: 'Web app for fitness studio',
          quote: 'web app for our fitness studio',
          isVagueOrHedged: false,
        },
        {
          category: 'feature',
          title: 'Feature: class booking',
          detail: 'Class booking',
          quote: 'class booking',
          isVagueOrHedged: false,
        },
      ],
      suggestedQuestions: [],
    },
    expectedConfirmedMin: 2,
    expectedUnclearMin: 3,
    expectedMissingMin: 4,
  },
  {
    id: '10-software-crm',
    projectType: 'software',
    requestText: 'Build a basic internal CRM tool that is user-friendly and cheap.',
    mockAiOutput: null,
    expectedConfirmedMin: 0,
    expectedUnclearMin: 3,
    expectedMissingMin: 5,
  },
  {
    id: '11-web-restaurant',
    projectType: 'web',
    requestText: 'Need a nice website for my taco truck with online ordering and contact form.',
    mockAiOutput: null,
    expectedConfirmedMin: 2,
    expectedUnclearMin: 1,
    expectedMissingMin: 4,
  },
  {
    id: '12-web-nonprofit',
    projectType: 'web',
    requestText:
      'Our animal shelter wants a simple website with donation checkout and volunteer signup soon.',
    mockAiOutput: {
      extractedItems: [
        {
          category: 'feature',
          title: 'Feature: donation checkout',
          detail: 'Donation checkout',
          quote: 'donation checkout',
          isVagueOrHedged: false,
        },
      ],
      suggestedQuestions: [],
    },
    expectedConfirmedMin: 1,
    expectedUnclearMin: 2,
    expectedMissingMin: 4,
  },
  {
    id: '13-web-photographer',
    projectType: 'web',
    requestText: 'Looking for a clean gallery website with a few sections. Budget is cheap.',
    mockAiOutput: null,
    expectedConfirmedMin: 0,
    expectedUnclearMin: 3,
    expectedMissingMin: 4,
  },
  {
    id: '14-branding-packaging',
    projectType: 'branding',
    requestText: 'Need a modern brand identity and packaging design for skincare line ASAP.',
    mockAiOutput: null,
    expectedConfirmedMin: 0,
    expectedUnclearMin: 2,
    expectedMissingMin: 4,
  },
  {
    id: '15-content-newsletter',
    projectType: 'content',
    requestText: 'Need weekly newsletter copy that sounds user-friendly and affordable.',
    mockAiOutput: null,
    expectedConfirmedMin: 0,
    expectedUnclearMin: 2,
    expectedMissingMin: 3,
  },
  {
    id: '16-software-inventory',
    projectType: 'software',
    requestText: 'We need a simple mobile app for warehouse barcode scanning soon.',
    mockAiOutput: null,
    expectedConfirmedMin: 1,
    expectedUnclearMin: 2,
    expectedMissingMin: 5,
  },
  {
    id: '17-web-tutoring',
    projectType: 'web',
    requestText: 'Hi, please build a landing page for my math tutoring service ASAP.',
    mockAiOutput: null,
    expectedConfirmedMin: 1,
    expectedUnclearMin: 1,
    expectedMissingMin: 5,
  },
  {
    id: '18-web-gym-confirmed-details',
    projectType: 'web',
    requestText:
      'We need a 5-page website for Apex Gym (Home, Classes, Trainers, Pricing, Contact) by August 15. Budget is $2,500. We own apexgym.com on Cloudflare and will provide all text and photos.',
    mockAiOutput: {
      extractedItems: [
        {
          category: 'deliverable',
          title: 'Deliverable: 5-page website for Apex Gym',
          detail: '5-page website for Apex Gym',
          quote: '5-page website for Apex Gym',
          isVagueOrHedged: false,
        },
        {
          category: 'scope',
          title: 'Pages: Home, Classes, Trainers, Pricing, Contact',
          detail: 'Home, Classes, Trainers, Pricing, Contact',
          quote: 'Home, Classes, Trainers, Pricing, Contact',
          isVagueOrHedged: false,
        },
        {
          category: 'deadline',
          title: 'Deadline: August 15',
          detail: 'by August 15',
          quote: 'by August 15',
          isVagueOrHedged: false,
        },
        {
          category: 'budget',
          title: 'Budget: $2,500',
          detail: '$2,500',
          quote: '$2,500',
          isVagueOrHedged: false,
        },
      ],
      suggestedQuestions: [],
    },
    expectedConfirmedMin: 4,
    expectedUnclearMin: 0,
    expectedMissingMin: 1,
  },
];

let totalConfirmedVerified = 0;

for (const tc of SAMPLE_TEST_SUITE) {
  const result = buildVerifiedAnalysis({
    requestText: tc.requestText,
    projectType: tc.projectType,
    aiOutput: tc.mockAiOutput,
    aiStatus: {
      provider: 'Test Runner',
      model: 'gemini-4-hydrogen',
      fallbackUsed: tc.mockAiOutput === null,
    },
  });

  // 1. ZERO-HALLUCINATION METRIC: Every Confirmed finding MUST pass verbatim quote check
  const confirmed = result.findings.filter((f) => f.status === 'confirmed');
  const unclear = result.findings.filter((f) => f.status === 'unclear');
  const missing = result.findings.filter((f) => f.status === 'missing');

  for (const item of confirmed) {
    assert.ok(item.quote, `[${tc.id}] Confirmed item "${item.title}" missing quote`);
    const check = verifyVerbatimQuote(tc.requestText, item.quote);
    assert.equal(
      check.valid,
      true,
      `[${tc.id}] Confirmed item "${item.title}" failed verbatim quote check: "${item.quote}"`
    );
    totalConfirmedVerified += 1;
  }

  assert.ok(
    confirmed.length >= tc.expectedConfirmedMin,
    `[${tc.id}] Expected >= ${tc.expectedConfirmedMin} confirmed, got ${confirmed.length}`
  );
  assert.ok(
    unclear.length >= tc.expectedUnclearMin,
    `[${tc.id}] Expected >= ${tc.expectedUnclearMin} unclear, got ${unclear.length}`
  );
  assert.ok(
    missing.length >= tc.expectedMissingMin,
    `[${tc.id}] Expected >= ${tc.expectedMissingMin} missing, got ${missing.length}`
  );

  // 2. Verify 5-tier question ordering is non-decreasing
  for (let i = 1; i < result.questions.length; i += 1) {
    assert.ok(
      result.questions[i].tier >= result.questions[i - 1].tier,
      `[${tc.id}] Questions out of priority order`
    );
  }
}

// 3. Verify Case 01 & 04 intentionally blocked hallucinated/paraphrased quotes
const bakeryResult = buildVerifiedAnalysis({
  requestText: SAMPLE_TEST_SUITE[0].requestText,
  projectType: 'web',
  aiOutput: SAMPLE_TEST_SUITE[0].mockAiOutput,
  aiStatus: { provider: 'Test', model: 'gemini-4-hydrogen', fallbackUsed: false },
});
assert.equal(
  bakeryResult.rejectedExtractions.length,
  1,
  'Hallucinated $500 budget quote should be blocked'
);
const budgetBriefField = bakeryResult.brief.find((b) => b.key === 'budget');
assert.equal(
  budgetBriefField?.value,
  'To be confirmed',
  'Unverified budget must remain "To be confirmed" in brief'
);

// 4. Verify Client Reply Paste-Back enforces the EXACT same verbatim rule
const clientReply =
  'We need 4 pages: Home, Menu, About, Contact. Launch date is May 15 and budget is $1,200.';
const pagesFinding = bakeryResult.findings.find((f) => f.id === 'missing-pages_scope');
const deadlineFinding = bakeryResult.findings.find((f) => f.decisionKey === 'deadline');
const budgetFinding = bakeryResult.findings.find((f) => f.decisionKey === 'budget');

assert.ok(pagesFinding && deadlineFinding && budgetFinding, 'Bakery open findings should exist');

const replyMappingOutput: RawAiReplyMappingOutput = {
  mappings: [
    {
      findingId: pagesFinding.id,
      clarifiedTitle: 'Pages: Home, Menu, About, Contact',
      clarifiedDetail: '4 pages: Home, Menu, About, Contact',
      category: 'scope',
      quoteFromReply: '4 pages: Home, Menu, About, Contact',
      stillVague: false,
    },
    {
      findingId: deadlineFinding.id,
      clarifiedTitle: 'Deadline: May 15',
      clarifiedDetail: 'May 15',
      category: 'deadline',
      quoteFromReply: 'May 15',
      stillVague: false,
    },
    {
      findingId: budgetFinding.id,
      clarifiedTitle: 'Budget: $1,500',
      clarifiedDetail: '$1,500',
      category: 'budget',
      quoteFromReply: 'budget is $1,500', // Hallucinated! Reply says $1,200!
      stillVague: false,
    },
  ],
};

const replyVerified = verifyClientReplyMappings({
  requestText: SAMPLE_TEST_SUITE[0].requestText,
  clientReply,
  projectType: 'web',
  existingFindings: bakeryResult.findings,
  aiOutput: replyMappingOutput,
  aiStatus: { provider: 'Test', model: 'gemini-4-hydrogen', fallbackUsed: false },
});

assert.equal(replyVerified.verifiedUpdates.length, 2, '2 valid reply answers should promote');
assert.equal(
  replyVerified.rejectedMappings.length,
  1,
  'Hallucinated $1,500 quote in client reply must be rejected'
);

for (const update of replyVerified.verifiedUpdates) {
  const check = verifyVerbatimQuote(clientReply, update.quote);
  assert.equal(check.valid, true, 'Every verified reply update must pass verbatim check');
}

console.log(
  `PASS: ${SAMPLE_TEST_SUITE.length} sample requests verified, ${totalConfirmedVerified} Confirmed items checked (0 hallucinations), reply paste-back verbatim guard verified.`
);
