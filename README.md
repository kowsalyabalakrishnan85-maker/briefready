# BriefReady

BriefReady is a lightweight, stateless web application that converts informal, ambiguous client project messages into verified project briefs and impact-ranked clarification questions.

## Core Capabilities

- **Split-Screen Workspace**: Keeps the client's original wording visible beside the analytical Review, editable Draft Brief, and prioritized Questions tabs.
- **Synchronized Quote Highlighting**: Hovering or clicking any Confirmed or Unclear card highlights its exact character span inside the client's original message (or client reply).
- **Zero-Hallucination Verbatim Engine**: Every Confirmed finding must pass an exact substring check (`sourceText.includes(quote)`). Any AI claim without a verbatim quote is blocked from Confirmed.
- **Vague-Term & Multi-Project-Type Scanners**: Flags subjective wording (`simple`, `modern`, `ASAP`, `cheap`, `a few`, `soon`, etc.) and scans for omitted decisions across Web Development, Branding, Content, and Software/App checklists.
- **Strict Fact-Only Draft Brief**: Unresolved fields explicitly remain `To be confirmed` until verified or confirmed by the user.
- **5-Tier Impact-Ranked Questions**: Orders client questions by scope impact (`Deliverables & Scope` → `Deadline` → `Content Ownership & Infrastructure` → `Definition of Done` → `Budget & Style`).
- **Rule-Engine Circuit Breaker**: If the AI service is unavailable or errors, deterministic vague-term and missing-decision checks run automatically with a visible status notice.

## Additions & Disclosed Deviations from Round 1 Plan

1. **AI Provider Selection (Gemini Free Tier instead of Anthropic Claude)**:
   - Round 1 tentatively listed Anthropic's Claude API pending Round 2 provider confirmation. To avoid paid billing requirements while preserving server-side API isolation, Round 2 uses **Google Gemini API (`gemini-4-hydrogen`)** via `@google/genai` on the Express backend.
2. **Client Reply Paste-Back Loop (Added Beyond Round 1 MVP)**:
   - Users can paste a client's follow-up reply into a second box after sending clarification questions.
   - The backend maps client answers back to open `Unclear` or `Missing` items and enforces the **exact same verbatim quote verification rule** against the client's reply text before promoting items to `Confirmed` and updating the Draft Brief.
3. **Assumptions Prevented Comparison View (Added Visual Proof)**:
   - An optional toggle inside the Draft Brief tab showing side-by-side what an unverified summarizer might wrongly assume vs. BriefReady's verified `"To be confirmed"` fields and blocked unquoted AI claims—without altering any Round 1 brief rules.
4. **Round 3 Enhancements Completed**:
   - Automated verification test suite (`npm test`) across 18 sample requests asserting zero Confirmed items without a valid verbatim quote.
   - Multi-project-type missing-decision checklists (`web`, `branding`, `content`, `software`).
   - Strict 5-tier impact question sorting.

## Running Locally

```bash
npm install
npm run dev
```

Run the automated verification suite:

```bash
npm test
```

## Privacy & Known V1 Limitations

- **Stateless**: No database is used; client text is processed in memory and never written to server logs or disk.
- **V1 Scope**: Processes one English plain-text request at a time; does not estimate project pricing or hours, parse file/image attachments, or connect to external email/chat APIs.
- **Human Review**: All generated briefs and questions display `"AI-assisted draft. Please review before sending."`

## Open-Source Libraries

- `react` & `react-dom` (MIT)
- `vite` & `@vitejs/plugin-react` (MIT)
- `tailwindcss` & `@tailwindcss/vite` (MIT)
- `express` (MIT)
- `zod` (MIT)
- `lucide-react` (ISC)
- `@google/genai` (Apache-2.0)
