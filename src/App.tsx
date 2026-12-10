import { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  FileQuestion,
  FileText,
  Lock,
  MessageSquareReply,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { BriefPanel } from './components/BriefPanel';
import { HighlightText } from './components/HighlightText';
import { MethodologyModal } from './components/MethodologyModal';
import { QuestionsPanel } from './components/QuestionsPanel';
import { ReviewPanel } from './components/ReviewPanel';
import { PROJECT_TYPE_LABELS, SAMPLE_REQUESTS } from './data/samples';
import type {
  AnalyzeResponsePayload,
  BriefField,
  ClarificationQuestion,
  DeliverableItem,
  Finding,
  MapReplyResponsePayload,
  ProjectType,
  RejectedExtraction,
} from './types';

type WorkspaceTab = 'review' | 'brief' | 'questions';

const MAX_CHARS = 10000;

export default function App() {
  const [projectType, setProjectType] = useState<ProjectType>('web');
  const [requestText, setRequestText] = useState('');
  const [isEditingRequest, setIsEditingRequest] = useState(true);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('review');

  const [analysis, setAnalysis] = useState<AnalyzeResponsePayload | null>(null);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [brief, setBrief] = useState<BriefField[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableItem[]>([]);
  const [questions, setQuestions] = useState<ClarificationQuestion[]>([]);
  const [rejectedExtractions, setRejectedExtractions] = useState<RejectedExtraction[]>([]);

  const [activeFinding, setActiveFinding] = useState<Finding | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Client Reply Paste-Back state (post-Round-1 addition)
  const [clientReplyText, setClientReplyText] = useState('');
  const [lockedClientReply, setLockedClientReply] = useState<string | null>(null);
  const [isMappingReply, setIsMappingReply] = useState(false);
  const [replyResult, setReplyResult] = useState<MapReplyResponsePayload | null>(null);
  const [replyError, setReplyError] = useState<string | null>(null);

  const [modalMode, setModalMode] = useState<'how' | 'privacy' | null>(null);

  const runAnalysis = async (textToAnalyze: string, typeToUse: ProjectType) => {
    const trimmed = textToAnalyze.trim();
    if (!trimmed) {
      setErrorMessage('Paste a client request before clicking Review request.');
      return;
    }
    if (textToAnalyze.length > MAX_CHARS) {
      setErrorMessage(`Request exceeds the ${MAX_CHARS.toLocaleString()} character limit.`);
      return;
    }

    setErrorMessage(null);
    setIsAnalyzing(true);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: textToAnalyze, projectType: typeToUse }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'Could not analyze the request.');
        return;
      }

      const payload = data as AnalyzeResponsePayload;
      setAnalysis(payload);
      setFindings(payload.findings);
      setBrief(payload.brief);
      setDeliverables(payload.deliverables);
      setQuestions(payload.questions);
      setRejectedExtractions(payload.rejectedExtractions);
      setIsEditingRequest(false);
      setActiveFinding(null);
      setActiveTab('review');
      setLockedClientReply(null);
      setReplyResult(null);
    } catch {
      setErrorMessage('Network error while contacting BriefReady analysis server.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLoadSample = (sampleId: string, autoRun = false) => {
    const sample = SAMPLE_REQUESTS.find((s) => s.id === sampleId);
    if (!sample) return;
    setProjectType(sample.projectType);
    setRequestText(sample.requestText);
    setIsEditingRequest(true);
    setErrorMessage(null);
    setAnalysis(null);
    setFindings([]);
    setBrief([]);
    setDeliverables([]);
    setQuestions([]);
    setRejectedExtractions([]);
    setActiveFinding(null);
    setClientReplyText('');
    setLockedClientReply(null);
    setReplyResult(null);
    setReplyError(null);
    if (autoRun) {
      void runAnalysis(sample.requestText, sample.projectType);
    }
  };

  const handleReset = () => {
    setRequestText('');
    setIsEditingRequest(true);
    setErrorMessage(null);
    setAnalysis(null);
    setFindings([]);
    setBrief([]);
    setDeliverables([]);
    setQuestions([]);
    setRejectedExtractions([]);
    setActiveFinding(null);
    setClientReplyText('');
    setLockedClientReply(null);
    setReplyResult(null);
    setReplyError(null);
    setActiveTab('review');
  };

  const handleAnalyze = () => {
    void runAnalysis(requestText, projectType);
  };

  const handleMapClientReply = async () => {
    const trimmedReply = clientReplyText.trim();
    if (!trimmedReply) {
      setReplyError('Paste the client’s reply text before verifying.');
      return;
    }
    if (clientReplyText.length > MAX_CHARS) {
      setReplyError(`Client reply exceeds the ${MAX_CHARS.toLocaleString()} character limit.`);
      return;
    }

    setReplyError(null);
    setIsMappingReply(true);

    try {
      const res = await fetch('/api/map-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestText,
          clientReply: clientReplyText,
          projectType,
          findings,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setReplyError(data.error || 'Could not verify client reply.');
        return;
      }

      const payload = data as MapReplyResponsePayload;
      setReplyResult(payload);
      setLockedClientReply(clientReplyText);
      setFindings(payload.findings);
      setBrief(payload.brief);
      setDeliverables(payload.deliverables);
      setQuestions(payload.questions);
      setActiveFinding(null);
    } catch {
      setReplyError('Network error while verifying client reply.');
    } finally {
      setIsMappingReply(false);
    }
  };

  const handleManualConfirm = (findingId: string, answerText: string) => {
    const updatedFindings = findings.map((f) => {
      if (f.id !== findingId) return f;
      return {
        ...f,
        status: 'confirmed' as const,
        detail: answerText,
        source: 'user_manual' as const,
        reason: undefined,
      };
    });
    setFindings(updatedFindings);

    const target = findings.find((f) => f.id === findingId);
    if (target) {
      const targetKey =
        target.category === 'deadline' || target.decisionKey === 'deadline'
          ? 'deadline'
          : target.category === 'budget' || target.decisionKey === 'budget'
            ? 'budget'
            : target.category === 'style' || target.decisionKey === 'visual_style'
              ? 'visual_style'
              : target.category === 'hosting' || target.decisionKey === 'domain_hosting'
                ? 'domain_hosting'
                : target.category === 'dod' || target.decisionKey === 'definition_of_done'
                  ? 'definition_of_done'
                  : target.category === 'ownership' || target.decisionKey === 'content_ownership'
                    ? 'content_provider'
                    : target.decisionKey === 'pages_scope'
                      ? 'pages'
                      : target.decisionKey === 'online_ordering_mechanics'
                        ? 'features'
                        : null;

      if (targetKey) {
        setBrief((prev) =>
          prev.map((field) =>
            field.key === targetKey
              ? {
                  ...field,
                  value: answerText,
                  confirmed: true,
                  sourceNote: 'Provided by user',
                }
              : field
          )
        );
      }

      setQuestions((prev) => prev.filter((q) => q.findingId !== findingId));
    }
  };

  const handleUpdateBriefField = (key: string, value: string) => {
    setBrief((prev) =>
      prev.map((field) =>
        field.key === key
          ? {
              ...field,
              value,
              confirmed: value.trim().length > 0 && value.trim().toLowerCase() !== 'to be confirmed',
            }
          : field
      )
    );
  };

  const handleToggleDeliverable = (id: string) => {
    setDeliverables((prev) =>
      prev.map((d) => (d.id === id ? { ...d, completed: !d.completed } : d))
    );
  };

  const handleAddDeliverable = (label: string) => {
    setDeliverables((prev) => [
      ...prev,
      {
        id: `deliv-manual-${Date.now()}`,
        label,
        completed: false,
        confirmed: true,
      },
    ]);
  };

  const handleUpdateQuestion = (id: string, question: string) => {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, question } : q)));
  };

  const activeSampleMatch = SAMPLE_REQUESTS.find(
    (s) => s.requestText.trim() === requestText.trim()
  );

  const originalHighlightRange =
    activeFinding &&
    activeFinding.quoteSource !== 'client_reply' &&
    activeFinding.startIndex !== undefined &&
    activeFinding.endIndex !== undefined
      ? {
          startIndex: activeFinding.startIndex,
          endIndex: activeFinding.endIndex,
          status: activeFinding.status,
        }
      : null;

  const replyHighlightRange =
    activeFinding &&
    activeFinding.quoteSource === 'client_reply' &&
    activeFinding.startIndex !== undefined &&
    activeFinding.endIndex !== undefined
      ? {
          startIndex: activeFinding.startIndex,
          endIndex: activeFinding.endIndex,
          status: activeFinding.status,
        }
      : null;

  const confirmedCount = findings.filter((f) => f.status === 'confirmed').length;
  const unclearCount = findings.filter((f) => f.status === 'unclear').length;
  const missingCount = findings.filter((f) => f.status === 'missing').length;
  const totalFindings = Math.max(findings.length, 1);
  const briefSettledCount = brief.filter((b) => b.confirmed).length;

  return (
    <div className="studio-grid-bg min-h-screen text-slate-900 flex flex-col">
      {/* Sticky Glass Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-3.5">
          {/* Zone 1: Brand wordmark only */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleReset();
            }}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-950 text-white shadow-sm"
              aria-hidden="true"
            >
              <ClipboardCheck className="h-4 w-4 text-indigo-400" />
            </span>
            <span className="font-display tracking-tight">BriefReady</span>
          </a>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setModalMode(null)}
              className="text-slate-950 hover:text-indigo-600 transition-colors whitespace-nowrap shrink-0"
            >
              Workspace
            </button>
            <button
              type="button"
              onClick={() => setModalMode('how')}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              How It Verifies
            </button>
            <button
              type="button"
              onClick={() => setModalMode('privacy')}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Privacy &amp; Scope
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            {analysis ? (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50 hover:border-slate-300 transition-all duration-150"
              >
                <RotateCcw className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>New Request</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleLoadSample('bakery', true)}
                className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-600 transition-colors duration-150"
              >
                <span>Run Bakery Demo</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Split-Screen Workspace */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:py-8">
        {/* Editorial Header Strip when starting a request */}
        {!analysis && (
          <div className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl text-balance">
                Turn messy client messages into verified project briefs.
              </h1>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
                Isolate what is confirmed word-for-word, flag vague wording before quoting, and
                close open decisions with prioritized client questions.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-500">
              <span>01. Paste request</span>
              <span aria-hidden="true" className="text-slate-300">
                /
              </span>
              <span>02. Verbatim quote check</span>
              <span aria-hidden="true" className="text-slate-300">
                /
              </span>
              <span>03. Client reply loop</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* LEFT PANEL: Original Request Studio & Client Reply Paste-Back */}
          <section
            aria-label="Original Client Request"
            className="lg:col-span-5 flex flex-col gap-5"
          >
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-slate-200/50">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <h2 className="font-display text-sm font-bold text-slate-950">
                    Original Request
                  </h2>
                </div>

                {!isEditingRequest && analysis ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingRequest(true);
                      setActiveFinding(null);
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
                  >
                    Edit message
                  </button>
                ) : (
                  <span className="font-mono text-xs tabular-nums text-slate-400">
                    {requestText.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
                  </span>
                )}
              </div>

              {/* Project Type Switcher */}
              <div className="mb-4">
                <div className="mb-1.5 text-xs font-medium text-slate-500">
                  Missing-decision checklist
                </div>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100/90 p-1 sm:grid-cols-4">
                  {(Object.keys(PROJECT_TYPE_LABELS) as ProjectType[]).map((typeKey) => {
                    const selected = projectType === typeKey;
                    return (
                      <button
                        key={typeKey}
                        type="button"
                        onClick={() => setProjectType(typeKey)}
                        className={`whitespace-nowrap truncate rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                          selected
                            ? 'bg-white text-slate-950 shadow-xs'
                            : 'text-slate-600 hover:text-slate-950'
                        }`}
                      >
                        {PROJECT_TYPE_LABELS[typeKey]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {isEditingRequest ? (
                <>
                  <textarea
                    rows={7}
                    value={requestText}
                    onChange={(e) => {
                      setRequestText(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Paste an email, WhatsApp, or Slack inquiry from your client..."
                    aria-label="Client project request text"
                    className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:ring-2 focus:ring-indigo-600/10 focus:outline-none transition-all"
                  />

                  {errorMessage && (
                    <div
                      role="alert"
                      className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {SAMPLE_REQUESTS.map((sample) => (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => handleLoadSample(sample.id, false)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
                        >
                          {sample.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleAnalyze}
                      disabled={isAnalyzing}
                      className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-60 transition-all duration-150"
                    >
                      <span>{isAnalyzing ? 'Analyzing...' : 'Review request'}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </>
              ) : (
                <div>
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                    <HighlightText text={requestText} activeRange={originalHighlightRange} />
                  </div>
                  <p className="mt-2.5 text-xs text-slate-500">
                    Hover or select any Confirmed or Unclear finding on the right to pinpoint its
                    exact phrase here.
                  </p>
                </div>
              )}
            </div>

            {/* STAGE 2: Client Reply Paste-Back */}
            {analysis && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm shadow-slate-200/50"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-950 px-5 py-3 text-white">
                  <div className="flex items-center gap-2">
                    <MessageSquareReply className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                    <h2 className="font-display text-sm font-semibold">
                      Client Reply Paste-Back
                    </h2>
                  </div>

                  {activeSampleMatch && !lockedClientReply && (
                    <button
                      type="button"
                      onClick={() => setClientReplyText(activeSampleMatch.sampleReply)}
                      className="text-xs font-medium text-indigo-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      Insert sample reply
                    </button>
                  )}
                  {lockedClientReply && (
                    <button
                      type="button"
                      onClick={() => setLockedClientReply(null)}
                      className="text-xs font-medium text-indigo-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      Edit reply
                    </button>
                  )}
                </div>

                <div className="p-5">
                  <p className="mb-3 text-xs leading-relaxed text-slate-600">
                    Close the loop after sending your questions. Every mapped answer must pass the
                    same verbatim quote check against the reply before moving to Confirmed.
                  </p>

                  {lockedClientReply ? (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                        <HighlightText
                          text={lockedClientReply}
                          activeRange={replyHighlightRange}
                        />
                      </div>

                      {replyResult && (
                        <div className="space-y-2 text-xs">
                          {replyResult.aiStatus.fallbackUsed && replyResult.aiStatus.notice && (
                            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
                              {replyResult.aiStatus.notice}
                            </div>
                          )}
                          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 font-medium text-emerald-900">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                            <span>
                              {replyResult.verifiedUpdates.length} answer
                              {replyResult.verifiedUpdates.length === 1 ? '' : 's'} verified
                              verbatim and promoted to Confirmed.
                            </span>
                          </div>
                          {replyResult.rejectedMappings.length > 0 && (
                            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-amber-950">
                              <div className="font-semibold">
                                {replyResult.rejectedMappings.length} mapping
                                {replyResult.rejectedMappings.length === 1 ? '' : 's'} kept Unclear:
                              </div>
                              <ul className="mt-1 space-y-1 text-amber-900">
                                {replyResult.rejectedMappings.map((r, i) => (
                                  <li key={`${r.title}-${i}`}>
                                    {r.title} — {r.reason}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <textarea
                        rows={4}
                        value={clientReplyText}
                        onChange={(e) => {
                          setClientReplyText(e.target.value);
                          if (replyError) setReplyError(null);
                        }}
                        placeholder="Paste the client's reply to your clarification questions..."
                        aria-label="Client follow-up reply text"
                        className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:ring-2 focus:ring-indigo-600/10 focus:outline-none transition-all"
                      />
                      {replyError && (
                        <div
                          role="alert"
                          className="mt-2.5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
                        >
                          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{replyError}</span>
                        </div>
                      )}
                      <div className="mt-3 flex justify-end">
                        <button
                          type="button"
                          onClick={handleMapClientReply}
                          disabled={isMappingReply}
                          className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-600 disabled:opacity-60 transition-colors"
                        >
                          <span>
                            {isMappingReply ? 'Verifying reply...' : 'Verify client reply'}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </motion.div>
            )}

            {/* Persistent Privacy Notice */}
            <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-white/80 px-4 py-3 text-xs text-slate-600">
              <Lock className="mt-0.5 h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <p>
                <span className="font-semibold text-slate-800">Stateless session:</span> Nothing
                is saved to a database or written to logs. Do not paste confidential or sensitive
                client data.
              </p>
            </div>
          </section>

          {/* RIGHT PANEL: Interactive Review, Brief & Questions Workspace */}
          <section
            aria-label="Interactive Review and Brief Workspace"
            className="lg:col-span-7 rounded-2xl border border-slate-200/90 bg-white shadow-sm shadow-slate-200/50 overflow-hidden"
          >
            {/* Workspace Tab Bar with Motion layoutId indicator */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 px-5 pt-3.5 pb-0">
              <div
                className="flex items-center gap-6"
                role="tablist"
                aria-label="BriefReady Workspace Tabs"
              >
                {(
                  [
                    {
                      id: 'review',
                      label: 'Review',
                      icon: ClipboardCheck,
                      count: analysis ? findings.length : null,
                    },
                    {
                      id: 'brief',
                      label: 'Draft Brief',
                      icon: FileText,
                      count: analysis ? `${briefSettledCount}/${brief.length}` : null,
                    },
                    {
                      id: 'questions',
                      label: 'Questions',
                      icon: FileQuestion,
                      count: analysis ? questions.length : null,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative inline-flex items-center gap-2 whitespace-nowrap shrink-0 pb-3.5 text-xs font-semibold transition-colors ${
                        active ? 'text-slate-950' : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        className={`h-3.5 w-3.5 ${active ? 'text-indigo-600' : 'text-slate-400'}`}
                        aria-hidden="true"
                      />
                      <span>{tab.label}</span>
                      {tab.count !== null && (
                        <span className="font-mono tabular-nums text-[11px] text-slate-400">
                          {tab.count}
                        </span>
                      )}
                      {active && (
                        <motion.span
                          layoutId="activeWorkspaceTab"
                          transition={{ duration: 0.18 }}
                          className="absolute inset-x-0 bottom-0 h-0.5 bg-indigo-600 rounded-full"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {analysis && (
                <div className="pb-3 flex items-center gap-3 text-xs font-mono tabular-nums">
                  <span className="text-emerald-700 font-medium">{confirmedCount} Confirmed</span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-amber-700 font-medium">{unclearCount} Unclear</span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-rose-700 font-medium">{missingCount} Missing</span>
                </div>
              )}
            </div>

            {/* Proportional Breakdown Strip when analyzed */}
            {analysis && (
              <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-2.5">
                <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="bg-emerald-500 transition-all duration-300"
                    style={{ width: `${(confirmedCount / totalFindings) * 100}%` }}
                  />
                  <div
                    className="bg-amber-400 transition-all duration-300"
                    style={{ width: `${(unclearCount / totalFindings) * 100}%` }}
                  />
                  <div
                    className="bg-rose-500 transition-all duration-300"
                    style={{ width: `${(missingCount / totalFindings) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {/* Workspace Body */}
            <div className="p-5 sm:p-6">
              {analysis?.aiStatus.fallbackUsed && analysis.aiStatus.notice && (
                <div
                  role="status"
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
                >
                  <ShieldAlert className="mt-0.5 h-4 w-4 text-amber-700 shrink-0" />
                  <div>
                    <span className="font-semibold">Rule-Engine Fallback Active: </span>
                    <span>{analysis.aiStatus.notice}</span>
                  </div>
                </div>
              )}

              {isAnalyzing ? (
                <div className="space-y-4 py-4" aria-busy="true" aria-label="Analyzing request">
                  <div className="h-5 w-48 animate-pulse rounded-lg bg-slate-200" />
                  <div className="h-24 w-full animate-pulse rounded-xl bg-slate-100" />
                  <div className="h-24 w-full animate-pulse rounded-xl bg-slate-100" />
                  <div className="h-24 w-full animate-pulse rounded-xl bg-slate-100" />
                </div>
              ) : !analysis ? (
                /* Trendy Obsidian + Light Bento Empty State with Interactive Launchers */
                <div className="space-y-5">
                  <div className="rounded-2xl bg-slate-950 p-6 text-white">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs text-indigo-300">
                          Evidence-Checked Scoping
                        </p>
                        <h3 className="mt-1 font-display text-xl font-bold tracking-tight text-balance">
                          Every Confirmed requirement requires an exact quote.
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLoadSample('bakery', true)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                      >
                        <span>Try Bakery Example</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Live Miniature Classification Preview */}
                    <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Confirmed</span>
                        </div>
                        <div className="mt-2 text-xs font-medium text-white">
                          Online ordering
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-slate-400">
                          Quote: &ldquo;online ordering&rdquo;
                        </div>
                      </div>

                      <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                        <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Unclear</span>
                        </div>
                        <div className="mt-2 text-xs font-medium text-white">
                          &ldquo;modern&rdquo;, &ldquo;ASAP&rdquo;, &ldquo;cheap&rdquo;
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          Flagged with no date or range
                        </div>
                      </div>

                      <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                        <div className="flex items-center gap-2 text-xs font-semibold text-rose-400">
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Missing</span>
                        </div>
                        <div className="mt-2 text-xs font-medium text-white">
                          Content &amp; Sign-Off
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          Defaults to To be confirmed
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Sample Request Launchers */}
                  <div>
                    <div className="mb-2.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        Jump in with an instant sample
                      </span>
                      <span className="text-slate-500">Click any card to run analysis</span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {SAMPLE_REQUESTS.map((sample) => (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => handleLoadSample(sample.id, true)}
                          className="group rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-white hover:shadow-md hover:shadow-slate-200/60"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-indigo-600">
                              {PROJECT_TYPE_LABELS[sample.projectType]}
                            </span>
                            <ArrowUpRight
                              className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors"
                              aria-hidden="true"
                            />
                          </div>
                          <div className="mt-1.5 font-display text-sm font-bold text-slate-950">
                            {sample.label}
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                            {sample.requestText}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span>
                      Automated 18-request verification suite enforces 0% unquoted Confirmed scope.
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  {activeTab === 'review' && (
                    <ReviewPanel
                      findings={findings}
                      rejectedExtractions={rejectedExtractions}
                      activeFindingId={activeFinding?.id ?? null}
                      onSelectFinding={setActiveFinding}
                      onManualConfirm={handleManualConfirm}
                    />
                  )}

                  {activeTab === 'brief' && (
                    <BriefPanel
                      brief={brief}
                      deliverables={deliverables}
                      findings={findings}
                      rejectedExtractions={rejectedExtractions}
                      onUpdateBriefField={handleUpdateBriefField}
                      onToggleDeliverable={handleToggleDeliverable}
                      onAddDeliverable={handleAddDeliverable}
                    />
                  )}

                  {activeTab === 'questions' && (
                    <QuestionsPanel
                      questions={questions}
                      onUpdateQuestion={handleUpdateQuestion}
                    />
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      </main>

      <MethodologyModal mode={modalMode} onClose={() => setModalMode(null)} />
    </div>
  );
}
