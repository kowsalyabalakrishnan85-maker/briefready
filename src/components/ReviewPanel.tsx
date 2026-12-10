import { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { Finding, FindingStatus, RejectedExtraction } from '../types';

interface ReviewPanelProps {
  findings: Finding[];
  rejectedExtractions: RejectedExtraction[];
  activeFindingId: string | null;
  onSelectFinding: (finding: Finding | null) => void;
  onManualConfirm: (findingId: string, answerText: string) => void;
}

type FilterMode = 'all' | FindingStatus;

export function ReviewPanel({
  findings,
  rejectedExtractions,
  activeFindingId,
  onSelectFinding,
  onManualConfirm,
}: ReviewPanelProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [manualAnswer, setManualAnswer] = useState('');
  const [showBlocked, setShowBlocked] = useState(false);

  const confirmed = findings.filter((f) => f.status === 'confirmed');
  const unclear = findings.filter((f) => f.status === 'unclear');
  const missing = findings.filter((f) => f.status === 'missing');

  const allSections: Array<{
    status: FindingStatus;
    heading: string;
    subtitle: string;
    items: Finding[];
  }> = [
    {
      status: 'confirmed',
      heading: 'Confirmed',
      subtitle: 'Backed by an exact verbatim quote from the client.',
      items: confirmed,
    },
    {
      status: 'unclear',
      heading: 'Unclear',
      subtitle: 'Mentioned in the message, but wording is vague or subjective.',
      items: unclear,
    },
    {
      status: 'missing',
      heading: 'Missing',
      subtitle: 'Critical project decisions not covered anywhere in the request.',
      items: missing,
    },
  ];
  const visibleSections = allSections.filter((sec) => filter === 'all' || sec.status === filter);

  const handleConfirmSubmit = (findingId: string) => {
    const trimmed = manualAnswer.trim();
    if (!trimmed) return;
    onManualConfirm(findingId, trimmed);
    setEditingId(null);
    setManualAnswer('');
  };

  return (
    <div className="space-y-6">
      {/* Filter segmented bar & evidence summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div
          className="inline-flex items-center gap-1 rounded-xl bg-slate-100/90 p-1"
          role="group"
          aria-label="Filter findings by status"
        >
          {(
            [
              { id: 'all', label: 'All', count: findings.length },
              { id: 'confirmed', label: 'Confirmed', count: confirmed.length },
              { id: 'unclear', label: 'Unclear', count: unclear.length },
              { id: 'missing', label: 'Missing', count: missing.length },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  active
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {tab.label}{' '}
                <span className="ml-1 font-mono tabular-nums text-slate-400">{tab.count}</span>
              </button>
            );
          })}
        </div>

        {rejectedExtractions.length > 0 && (
          <button
            type="button"
            onClick={() => setShowBlocked((v) => !v)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-xs font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-slate-950"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span className="tabular-nums">
              {rejectedExtractions.length} unverified AI claim
              {rejectedExtractions.length > 1 ? 's' : ''} blocked
            </span>
          </button>
        )}
      </div>

      {showBlocked && rejectedExtractions.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
          <div className="mb-2 flex items-center gap-2 font-semibold text-slate-900">
            <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <span>Verbatim Evidence Guard — Blocked Items</span>
          </div>
          <p className="mb-3 text-slate-600">
            These items were omitted from Confirmed because the AI quote did not appear verbatim in
            the client text.
          </p>
          <ul className="space-y-2">
            {rejectedExtractions.map((item, idx) => (
              <li
                key={`${item.title}-${idx}`}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2"
              >
                <div className="font-medium text-slate-900">{item.title}</div>
                <div className="mt-0.5 text-slate-600">
                  Attempted quote: <span className="font-mono">&ldquo;{item.attemptedQuote}&rdquo;</span> ·{' '}
                  {item.reason}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Findings sections */}
      <div className="space-y-7">
        {visibleSections.map((section) => (
          <section key={section.status} aria-labelledby={`heading-${section.status}`}>
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-2">
                {section.status === 'confirmed' && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                )}
                {section.status === 'unclear' && (
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
                )}
                {section.status === 'missing' && (
                  <XCircle className="h-4 w-4 text-rose-600 shrink-0" aria-hidden="true" />
                )}
                <h3
                  id={`heading-${section.status}`}
                  className="font-display text-sm font-bold text-slate-950"
                >
                  {section.heading}
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {section.items.length}
                </span>
              </div>
              <span className="hidden sm:inline text-xs text-slate-500">{section.subtitle}</span>
            </div>

            {section.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
                No items in {section.heading.toLowerCase()}.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {section.items.map((finding, idx) => {
                  const isActive = activeFindingId === finding.id;
                  const canHighlight =
                    finding.status !== 'missing' &&
                    finding.startIndex !== undefined &&
                    finding.endIndex !== undefined;

                  const cardBorderClass = isActive
                    ? finding.status === 'confirmed'
                      ? 'border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-500/20 shadow-md shadow-emerald-100/50'
                      : 'border-amber-500 bg-amber-50/40 ring-2 ring-amber-500/20 shadow-md shadow-amber-100/50'
                    : finding.status === 'confirmed'
                      ? 'border-slate-200/90 bg-white hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md hover:shadow-slate-200/50'
                      : finding.status === 'unclear'
                        ? 'border-slate-200/90 bg-white hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md hover:shadow-slate-200/50'
                        : 'border-slate-200/90 bg-white hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md hover:shadow-slate-200/50';

                  const iconTileClass =
                    finding.status === 'confirmed'
                      ? 'bg-emerald-50 text-emerald-600'
                      : finding.status === 'unclear'
                        ? 'bg-amber-50 text-amber-600'
                        : 'bg-rose-50 text-rose-600';

                  const statusLabelClass =
                    finding.status === 'confirmed'
                      ? 'text-emerald-700'
                      : finding.status === 'unclear'
                        ? 'text-amber-700'
                        : 'text-rose-700';

                  const statusText =
                    finding.status === 'confirmed'
                      ? 'Confirmed'
                      : finding.status === 'unclear'
                        ? 'Unclear'
                        : 'Missing';

                  const sourceLabel =
                    finding.source === 'user_manual'
                      ? 'Provided by user'
                      : finding.quoteSource === 'client_reply'
                        ? 'Client reply'
                        : finding.quote
                          ? 'Original request'
                          : 'Checklist check';

                  return (
                    <motion.div
                      key={finding.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.16, delay: Math.min(idx * 0.03, 0.15) }}
                      onMouseEnter={() => {
                        if (canHighlight) onSelectFinding(finding);
                      }}
                      onClick={() => {
                        if (canHighlight) {
                          onSelectFinding(isActive ? null : finding);
                        }
                      }}
                      className={`rounded-xl border p-4 transition-all duration-150 ${
                        canHighlight ? 'cursor-pointer' : ''
                      } ${cardBorderClass}`}
                    >
                      <div className="flex items-start gap-3.5">
                        <div
                          className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${iconTileClass}`}
                          aria-hidden="true"
                        >
                          {finding.status === 'confirmed' && (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                          {finding.status === 'unclear' && (
                            <AlertTriangle className="h-4 w-4" />
                          )}
                          {finding.status === 'missing' && <XCircle className="h-4 w-4" />}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              {/* Unboxed metadata header per Zero-Pill Discipline */}
                              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                                <span className={`font-semibold ${statusLabelClass}`}>
                                  {statusText}
                                </span>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span className="capitalize text-slate-500">
                                  {finding.category}
                                </span>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span className="text-slate-500">{sourceLabel}</span>
                              </div>

                              <div className="font-display text-[15px] font-bold text-slate-950">
                                {finding.title}
                              </div>
                            </div>

                            {finding.status !== 'confirmed' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingId(editingId === finding.id ? null : finding.id);
                                  setManualAnswer('');
                                }}
                                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-950 hover:border-slate-950 hover:text-white transition-colors"
                              >
                                <Edit3 className="h-3 w-3" aria-hidden="true" />
                                <span>Confirm</span>
                              </button>
                            )}
                          </div>

                          {finding.status === 'confirmed' && finding.detail && (
                            <p className="mt-1 text-sm text-slate-600">{finding.detail}</p>
                          )}

                          {(finding.status === 'unclear' || finding.status === 'missing') && (
                            <p className="mt-1 text-sm text-slate-600">
                              {finding.reason || finding.detail}
                            </p>
                          )}

                          {finding.quote && (
                            <div className="mt-2.5 rounded-lg border border-slate-200/70 bg-slate-50/90 px-3 py-2 font-mono text-xs text-slate-700">
                              &ldquo;{finding.quote}&rdquo;
                            </div>
                          )}
                        </div>
                      </div>

                      {editingId === finding.id && (
                        <div
                          className="mt-3.5 border-t border-slate-100 pt-3.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <label
                            htmlFor={`manual-${finding.id}`}
                            className="block text-xs font-medium text-slate-700"
                          >
                            Enter client&apos;s confirmed answer (marks item as Provided by user)
                          </label>
                          <div className="mt-1.5 flex gap-2">
                            <input
                              id={`manual-${finding.id}`}
                              type="text"
                              value={manualAnswer}
                              onChange={(e) => setManualAnswer(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleConfirmSubmit(finding.id);
                              }}
                              placeholder="e.g., 4 pages: Home, Menu, About, Contact"
                              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleConfirmSubmit(finding.id)}
                              className="whitespace-nowrap shrink-0 rounded-lg bg-slate-950 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600 transition-colors"
                            >
                              Save Confirmed
                            </button>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
