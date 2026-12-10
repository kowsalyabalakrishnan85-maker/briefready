import { useState } from 'react';
import { Check, Copy, Download, Info } from 'lucide-react';
import type { ClarificationQuestion } from '../types';

interface QuestionsPanelProps {
  questions: ClarificationQuestion[];
  onUpdateQuestion: (id: string, text: string) => void;
}

export function QuestionsPanel({ questions, onUpdateQuestion }: QuestionsPanelProps) {
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'cards' | 'preview'>('cards');

  const buildClientMessage = () => {
    const lines = [
      'Hi! Thanks for sharing your project details. Before I prepare a quote and timeline, could you clarify a few quick points?',
      '',
    ];
    questions.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question}`);
    });
    lines.push('');
    lines.push('Once these are confirmed, I can share an accurate plan and next steps.');
    return lines.join('\n');
  };

  const handleCopyAll = async () => {
    await navigator.clipboard.writeText(buildClientMessage());
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1800);
  };

  const handleCopyOne = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleDownload = (ext: 'txt' | 'md') => {
    const content =
      ext === 'md'
        ? `# Clarification Questions (Ranked by Project Impact)\n\n${questions
            .map((q, idx) => `${idx + 1}. **${q.question}**\n   - *Why it matters:* ${q.reason}`)
            .join('\n\n')}\n\n> AI-assisted draft. Please review before sending.`
        : `${buildClientMessage()}\n\nNote: AI-assisted draft. Please review before sending.`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `briefready-questions.${ext}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-950">
            Prioritized Client Questions
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Impact order: Scope → Deadline → Ownership → Definition of Done → Budget &amp; Style
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'cards' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
              }`}
            >
              Edit Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'preview' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
              }`}
            >
              Message Preview
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyAll}
            disabled={questions.length === 0}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 transition-colors"
          >
            {copiedAll ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied message</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy as message</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => handleDownload('txt')}
            disabled={questions.length === 0}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>.txt</span>
          </button>
          <button
            type="button"
            onClick={() => handleDownload('md')}
            disabled={questions.length === 0}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>.md</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-2.5 text-xs text-slate-700">
        <Info className="h-4 w-4 text-indigo-600 shrink-0" aria-hidden="true" />
        <span className="font-medium">AI-assisted draft. Please review before sending.</span>
      </div>

      {questions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 px-5 py-8 text-center">
          <p className="text-sm font-semibold text-emerald-950">
            All checklist decisions and vague terms have been clarified.
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            Switch to the Draft Brief tab to copy or export your confirmed project brief.
          </p>
        </div>
      ) : viewMode === 'preview' ? (
        <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-5">
          <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-slate-800">Ready-to-send client message</span>
            <span>{questions.length} prioritized questions</span>
          </div>
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800">
            {buildClientMessage()}
          </pre>
        </div>
      ) : (
        <ol className="space-y-3">
          {questions.map((q, index) => (
            <li
              key={q.id}
              className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs transition-all duration-150 hover:border-slate-300"
            >
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-indigo-50 font-mono text-[11px] font-bold tabular-nums text-indigo-700">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="font-semibold text-slate-800">
                    Priority {q.tier}: {q.tierLabel}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopyOne(q.id, q.question)}
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-medium text-slate-500 hover:text-slate-950"
                >
                  {copiedId === q.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <textarea
                rows={2}
                value={q.question}
                onChange={(e) => onUpdateQuestion(q.id, e.target.value)}
                aria-label={`Question ${index + 1}`}
                className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-950 focus:border-indigo-600 focus:bg-white focus:ring-2 focus:ring-indigo-600/10 focus:outline-none transition-all"
              />

              <p className="mt-2 text-xs text-slate-600">
                <span className="font-semibold text-slate-700">Why ask:</span> {q.reason}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
