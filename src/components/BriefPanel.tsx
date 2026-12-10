import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckSquare,
  Copy,
  Download,
  Info,
  Plus,
  ShieldCheck,
  Square,
} from 'lucide-react';
import type { BriefField, DeliverableItem, Finding, RejectedExtraction } from '../types';

interface BriefPanelProps {
  brief: BriefField[];
  deliverables: DeliverableItem[];
  findings: Finding[];
  rejectedExtractions: RejectedExtraction[];
  onUpdateBriefField: (key: string, value: string) => void;
  onToggleDeliverable: (id: string) => void;
  onAddDeliverable: (label: string) => void;
}

function getAssumptionRiskExample(finding: Finding): string {
  const titleLower = finding.title.toLowerCase();
  if (titleLower.includes('simple') || finding.decisionKey === 'pages_scope') {
    return 'Assumes a 1-page brochure site instead of confirming actual pages and workflows.';
  }
  if (titleLower.includes('modern') || finding.decisionKey === 'visual_style') {
    return 'Guesses a generic minimalist template without checking brand style or visual references.';
  }
  if (titleLower.includes('asap') || titleLower.includes('soon') || titleLower.includes('quickly') || finding.decisionKey === 'deadline') {
    return 'Assumes an unspoken rush deadline (e.g., 1 week) without a confirmed launch date.';
  }
  if (titleLower.includes('cheap') || titleLower.includes('affordable') || finding.decisionKey === 'budget') {
    return 'Guesses a low fixed budget tier without confirming what the client expects to spend.';
  }
  if (finding.decisionKey === 'online_ordering_mechanics') {
    return 'Assumes full online Stripe checkout + delivery logistics when pickup-only might suffice.';
  }
  if (finding.decisionKey === 'content_ownership') {
    return 'Assumes the client has finished copy, product photos, and logo ready to hand over.';
  }
  if (finding.decisionKey === 'domain_hosting') {
    return 'Assumes domain registration and hosting setup are already handled or included free.';
  }
  if (finding.decisionKey === 'definition_of_done') {
    return 'Leaves final approval and revision rounds open-ended, risking unpaid scope creep.';
  }
  return 'Fills in unstated project details instead of asking the client before quoting.';
}

export function BriefPanel({
  brief,
  deliverables,
  findings,
  rejectedExtractions,
  onUpdateBriefField,
  onToggleDeliverable,
  onAddDeliverable,
}: BriefPanelProps) {
  const [copied, setCopied] = useState(false);
  const [newDeliverable, setNewDeliverable] = useState('');
  const [viewMode, setViewMode] = useState<'spec' | 'comparison'>('spec');

  const openRisks = findings.filter((f) => f.status === 'unclear' || f.status === 'missing');

  const buildTextExport = (markdown: boolean) => {
    const lines: string[] = [];
    if (markdown) {
      lines.push('# Project Brief (Draft)');
      lines.push('');
      for (const field of brief) {
        lines.push(`- **${field.label}:** ${field.value}`);
      }
      lines.push('');
      lines.push('## Confirmed Deliverables Checklist');
      if (deliverables.length === 0) {
        lines.push('- [ ] To be confirmed');
      } else {
        for (const item of deliverables) {
          lines.push(`- [${item.completed ? 'x' : ' '}] ${item.label}`);
        }
      }
      lines.push('');
      lines.push('> AI-assisted draft. Please review before sending.');
    } else {
      lines.push('PROJECT BRIEF (DRAFT)');
      lines.push('=====================');
      for (const field of brief) {
        lines.push(`${field.label}: ${field.value}`);
      }
      lines.push('');
      lines.push('CONFIRMED DELIVERABLES CHECKLIST');
      if (deliverables.length === 0) {
        lines.push('[ ] To be confirmed');
      } else {
        for (const item of deliverables) {
          lines.push(`[${item.completed ? 'x' : ' '}] ${item.label}`);
        }
      }
      lines.push('');
      lines.push('Note: AI-assisted draft. Please review before sending.');
    }
    return lines.join('\n');
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(buildTextExport(false));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = (ext: 'txt' | 'md') => {
    const content = buildTextExport(ext === 'md');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `briefready-draft.${ext}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleAddDeliverableSubmit = () => {
    const trimmed = newDeliverable.trim();
    if (!trimmed) return;
    onAddDeliverable(trimmed);
    setNewDeliverable('');
  };

  const confirmedFieldCount = brief.filter((f) => f.confirmed).length;

  return (
    <div className="space-y-6">
      {/* Header & Export Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-950">
            Editable Project Specification
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Populated strictly from Confirmed items ·{' '}
            <span className="font-mono tabular-nums text-slate-700">
              {confirmedFieldCount}/{brief.length}
            </span>{' '}
            settled
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('spec')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'spec' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
              }`}
            >
              Specification
            </button>
            <button
              type="button"
              onClick={() => setViewMode('comparison')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'comparison' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
              }`}
            >
              Assumptions Prevented{' '}
              <span className="ml-0.5 font-mono tabular-nums text-slate-400">
                {openRisks.length + rejectedExtractions.length}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-600 transition-colors"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy brief</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => handleDownload('txt')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>.txt</span>
          </button>
          <button
            type="button"
            onClick={() => handleDownload('md')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>.md</span>
          </button>
        </div>
      </div>

      {/* Mandatory Human Oversight Notice */}
      <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-2.5 text-xs text-slate-700">
        <Info className="h-4 w-4 text-indigo-600 shrink-0" aria-hidden="true" />
        <span className="font-medium">AI-assisted draft. Please review before sending.</span>
      </div>

      {viewMode === 'comparison' ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-950 p-4 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <h4 className="font-display text-sm font-bold">
                  BriefReady vs. Unverified Summarizer
                </h4>
              </div>
              <span className="font-mono text-xs tabular-nums text-emerald-300">
                {openRisks.length + rejectedExtractions.length} gaps kept out of Confirmed scope
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              A basic summarizer smooths over ambiguous words and missing decisions. BriefReady
              refuses to guess and keeps every unresolved requirement marked{' '}
              <span className="font-semibold text-white">&ldquo;To be confirmed&rdquo;</span>.
            </p>
          </div>

          {openRisks.length === 0 && rejectedExtractions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 px-4 py-6 text-center text-sm text-emerald-900">
              All identified gaps have been verified with verbatim quotes or user confirmation.
            </div>
          ) : (
            <div className="space-y-3">
              {rejectedExtractions.map((item, idx) => (
                <div
                  key={`rejected-cmp-${idx}`}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2"
                >
                  <div className="rounded-lg bg-rose-50/70 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Unverified AI Claim (Blocked)</span>
                    </div>
                    <div className="mt-1.5 text-xs font-semibold text-slate-900">{item.title}</div>
                    <div className="mt-1 font-mono text-[11px] text-rose-900">
                      Attempted quote: &ldquo;{item.attemptedQuote}&rdquo;
                    </div>
                  </div>
                  <div className="rounded-lg bg-emerald-50/60 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>BriefReady Protection</span>
                    </div>
                    <div className="mt-1.5 text-xs font-semibold text-slate-900">
                      Excluded from Confirmed Brief
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">{item.reason}</p>
                  </div>
                </div>
              ))}

              {openRisks.map((finding) => (
                <div
                  key={`cmp-${finding.id}`}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2"
                >
                  <div className="rounded-lg bg-amber-50/60 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Assumption Trap ({finding.title})</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                      {getAssumptionRiskExample(finding)}
                    </p>
                  </div>

                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                      <span>BriefReady: To be confirmed</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {finding.reason || finding.detail}
                    </p>
                    {finding.quote && (
                      <div className="mt-1.5 font-mono text-[11px] text-slate-500">
                        Flagged quote: &ldquo;{finding.quote}&rdquo;
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Editorial Brief Key-Value Specification Sheet */}
          <div className="divide-y divide-slate-200/80 overflow-hidden rounded-xl border border-slate-200/90 bg-white">
            {brief.map((field) => {
              const isUnconfirmed =
                !field.confirmed && field.value.trim().toLowerCase() === 'to be confirmed';

              return (
                <div
                  key={field.key}
                  className="grid grid-cols-1 gap-2 px-4 py-3.5 sm:grid-cols-12 sm:items-center sm:gap-4 hover:bg-slate-50/40 transition-colors"
                >
                  <div className="sm:col-span-4">
                    <label
                      htmlFor={`brief-${field.key}`}
                      className="block text-xs font-semibold text-slate-800"
                    >
                      {field.label}
                    </label>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                      <span className={isUnconfirmed ? 'text-amber-700' : 'text-emerald-700'}>
                        {isUnconfirmed ? 'Pending' : 'Confirmed'}
                      </span>
                      {field.sourceNote && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="text-slate-500">{field.sourceNote}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="sm:col-span-8">
                    <input
                      id={`brief-${field.key}`}
                      type="text"
                      value={field.value}
                      onChange={(e) => onUpdateBriefField(field.key, e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 text-sm transition-all focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/10 focus:outline-none ${
                        isUnconfirmed
                          ? 'border-amber-200/90 bg-amber-50/40 italic text-slate-500'
                          : 'border-slate-200 bg-white font-medium text-slate-950'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Confirmed Deliverables Checklist */}
          <section aria-labelledby="deliverables-heading" className="pt-1">
            <div className="mb-3 flex items-center justify-between">
              <h4
                id="deliverables-heading"
                className="font-display text-sm font-bold text-slate-950"
              >
                Deliverables Checklist
              </h4>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {deliverables.filter((d) => d.completed).length}/{deliverables.length} checked
              </span>
            </div>

            <div className="divide-y divide-slate-200/80 overflow-hidden rounded-xl border border-slate-200/90 bg-white">
              {deliverables.length === 0 ? (
                <div className="px-4 py-4 text-sm text-slate-500">
                  No confirmed deliverables yet. Confirm requirements in the Review tab or add an
                  item below.
                </div>
              ) : (
                deliverables.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToggleDeliverable(item.id)}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50 transition-colors"
                  >
                    {item.completed ? (
                      <CheckSquare className="mt-0.5 h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Square className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm ${
                          item.completed
                            ? 'line-through text-slate-400'
                            : 'font-medium text-slate-950'
                        }`}
                      >
                        {item.label}
                      </div>
                      {item.quote && (
                        <div className="mt-0.5 font-mono text-xs text-slate-500">
                          Quote: &ldquo;{item.quote}&rdquo;
                        </div>
                      )}
                    </div>
                  </button>
                ))
              )}

              <div className="flex items-center gap-2 bg-slate-50/80 px-4 py-3">
                <input
                  type="text"
                  value={newDeliverable}
                  onChange={(e) => setNewDeliverable(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddDeliverableSubmit();
                  }}
                  placeholder="Add confirmed deliverable item..."
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddDeliverableSubmit}
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
