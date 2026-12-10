import { X, ShieldCheck, Lock, FileText } from 'lucide-react';

interface MethodologyModalProps {
  mode: 'how' | 'privacy' | null;
  onClose: () => void;
}

export function MethodologyModal({ mode, onClose }: MethodologyModalProps) {
  if (!mode) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            {mode === 'how' ? (
              <ShieldCheck className="h-5 w-5 text-indigo-600" aria-hidden="true" />
            ) : (
              <Lock className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            )}
            <h2 id="modal-title" className="text-base font-bold text-slate-900">
              {mode === 'how'
                ? 'How BriefReady Verifies Every Finding'
                : 'Privacy, Stateless Processing & V1 Scope'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === 'how' ? (
          <div className="mt-4 space-y-4 text-sm text-slate-700 leading-relaxed">
            <div>
              <h3 className="font-semibold text-slate-900">1. Zero-Hallucination Verbatim Check</h3>
              <p className="mt-1">
                Every Confirmed requirement must include a word-for-word quote. The server checks
                whether that exact quote appears inside the pasted request (or pasted client
                reply). If a quote does not match verbatim, the item is blocked from Confirmed.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">
                2. Vague-Term &amp; Project-Type Rule Engines
              </h3>
              <p className="mt-1">
                Subjective wording like “simple”, “modern”, “ASAP”, “cheap”, or “a few” is flagged
                as Unclear. Decisions omitted from the request (pages, content ownership, domain &amp;
                hosting, definition of done) are surfaced as Missing based on the selected project
                type.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">
                3. Client Reply Paste-Back Loop
              </h3>
              <p className="mt-1">
                Once your client replies to your questions, paste their reply to map answers back to
                open Unclear or Missing items. Every reply mapping must pass the exact same verbatim
                quote verification against the client&apos;s reply before the brief updates.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4 text-sm text-slate-700 leading-relaxed">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5 text-emerald-950">
              <div className="font-semibold">Stateless by Design</div>
              <p className="mt-1 text-xs leading-relaxed">
                BriefReady uses no database and does not write client messages to server logs or
                disk. Everything lives in your active browser session memory and clears when you
                start a new request or close the tab.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">Security &amp; AI Disclosure</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-slate-600">
                <li>
                  Submitted text is sent over HTTPS to the backend and processed using Google
                  Gemini API (<span className="font-mono">gemini-4-hydrogen</span>, free tier).
                </li>
                <li>
                  Do not paste confidential, proprietary, or personally identifying client records.
                </li>
                <li>
                  All user text is rendered strictly as plain React text nodes (no raw HTML
                  rendering).
                </li>
              </ul>
            </div>
            <div>
              <h3 className="flex items-center gap-1.5 font-semibold text-slate-900">
                <FileText className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>Known V1 Boundaries</span>
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Processes one English text request at a time. Does not estimate project pricing or
                hours, parse attachments/images, or generate legal contracts.
              </p>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
