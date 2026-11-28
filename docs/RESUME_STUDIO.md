# NovexaHub Resume Studio

Public route: `/resume-builder`

## V1 architecture

Resume Studio is a browser-first React experience inside the existing Next.js App Router application. It intentionally has no resume API, account system, database or file-storage dependency in V1.

- Resume drafts and settings are stored in `localStorage` under `novexahub-resume-studio-v1`.
- Styles are split in two: `resume-document.css` owns the A4 document, the 16 template layouts and the print pipeline; `studio.css` owns the marketing sections and the app-shell workspace chrome.
- The page leads with a marketing hero (live template previews), a 3-step "how it works" strip, a horizontally scrolling template showcase, a feature grid, a visible FAQ accordion and a closing call-to-action — all real server-rendered content for crawlability.
- The workspace sits in a browser-chrome app shell: a left nav (Overview, My resumes, Templates), a top bar with Import/Export PDF, resume cards with live document thumbnails, and quick actions for document import.
- The editor and template picker use a full-window workspace so the form and document preview have dedicated screen space.
- The in-editor design panel customizes the accent color, typography, text size, spacing, photo visibility/shape/placement, sidebar width, section-heading style and section order.
- The live preview has its own horizontally scrollable template carousel. Each card renders a miniature of the current resume in that template; selecting a card immediately applies the layout, highlights the selected card, and keeps the editor and entered resume content in place. Design choices are stored with each resume and reflected in the live preview.
- PDF/DOCX import attempts to extract an embedded portrait locally and includes it in the staged import review when available. PDF import also reads link annotations and attaches their destinations to the visible link labels so project, GitHub, portfolio and app-store URLs can be retained. The parser recognizes `Extracurricular activities` as project work, `Software & Skills`, `Hobbies & Interests` and award/achievement heading variants; it splits short project-title/description blocks into separate records, excludes detached Lighthouse score fragments from projects, keeps each achievement and interest as a separate editable item, and avoids splitting comma-separated skill groups inside parentheses.
- Imported resumes apply immediately into the editor — no review step. The importer preserves multi-label website domains (for example, `name.vercel.app`) and groups education dates with their matching institution.
- The 16 layouts are Professional, Chrono, Elegant, Circular, Modern, Luxe, Classic, Casual, Horizontal, Vertical Timeline, Atelier, Swiss Grid, Folio, Signal, Monogram and Gridline. The Vertical Timeline layout follows the supplied burgundy-side-rail reference: profile photo/contact/skills on the left and a connected education/experience timeline on the right.
- PDF export uses the browser print dialog. Choose **Save as PDF** to create a selectable-text A4 document. Print layout keeps the selected template's grid/sidebar structure and allows long resumes to flow across multiple A4 pages instead of positioning the entire sheet as a single clipped page.
- Editable JSON backup is available for moving a resume between browsers or devices.
- PDF and DOCX text extraction run in the browser using PDF.js and Mammoth, loaded on demand from cdnjs only when a user selects a matching file. PDF items are grouped by page coordinates, column boundaries are detected heuristically, and column gaps are retained as field separators.
- A dedicated GitHub profile URL field is separate from website and LinkedIn. The CV importer recognizes GitHub profile URLs, labeled GitHub fields and GitHub links in LinkedIn website exports, then excludes GitHub links from the portfolio website field.
- Resume sections accept common heading variants and inline heading/value rows. Experience and education records are grouped around date ranges, roles, employers and institution names. Contact labels and comma-separated skill categories are parsed separately.
- The import review shows the actual extracted contact, experience, education and skills values, plus an optional raw-text inspection panel to distinguish text-extraction problems from field-mapping problems.
- The app checks for readable text, recognizable sections and file-type limits before an import is applied. Image-only/scanned PDFs are read by a built-in OCR pipeline (Tesseract.js loaded from CDN): each page is rendered to canvas, OCR'd with sparse-text segmentation, merged with a confidence-filtered inverted pass when dark banners/rails carry white-on-dark text, and — on the first page — merged with an upsampled re-read of the top band where names and contact details live. Pages with a usable text layer skip OCR entirely, so mixed text+scan documents work. OCR word positions are mapped back into PDF coordinates and flow through the same banded column-aware line reconstruction as the native text layer — no separate OCR layout path. Per-page OCR failures are warnings, not aborts; a document that yields too little text still fails explicitly rather than importing an empty resume. Fields the parser cannot detect are reported to the user ("N fields could not be detected") instead of being guessed, and each extracted value carries evidence metadata (source text, page, method, confidence) internally.
- PDF, DOCX, TXT and JSON backup imports are parsed locally in the browser.
- The editor's "09 Keywords" panel analyses a pasted job description two ways. `POST /api/resume/keywords` sends the job description plus a plain-text rendering of the current resume to the site's server route, which calls Google Gemini (`GEMINI_API_KEY`, server-side only) through a model fallback chain (`src/lib/resume/gemini.js`) and returns JD keywords, matched/missing terms and per-term suggestions. If the key is unset or every model fails, the same route falls back to the deterministic extractor so the panel always responds. An instant local analysis in the browser covers the gap while the API call is in flight.
- Keyword extraction is handled by `src/lib/resume/keywords.js`: a categorized lexicon (technical skills, engineering competencies, professional skills, professional roles) plus pattern-based multi-word phrase extraction ("system design", "machine lifecycle management") and a section-aware priority pass that splits each line at embedded section markers ("Requirements:", "Nice to have:") and ranks terms critical / high / medium / nice. Matching against the resume is boundary-safe with synonym ("gcp" = "google cloud platform") and singular/plural normalization. Gemini results are enriched with the deterministic engine's category/priority metadata so AI and local analyses stay consistent. `extractResumeKeywords` runs the same engine per resume section so every resume keyword carries its evidence line and section area.
- Whole-resume JD optimization lives in `src/lib/resume/optimize.js`: `buildOptimizationPlan` matches JD terms against the entire resume, classifies missing terms as supported (a same-practice tool is evidenced — GitHub Actions ⇒ CI/CD) or unsupported (never claimed), then proposes per-section rewrites — summary weaving, strong-verb bullet upgrades with same-entry technology weaving, and a canonical-deduped skills merge. The review overlay in the Keywords panel applies all or selected changes to the real resume object (live preview + PDF), snapshots the original for one-click undo, and never injects a technology the resume does not evidence.
- A profile photo is resized in the browser before it is written to local storage.

The app does not store the user's resume, photo or pasted job description on NovexaHub. One exception: when a job description of 15+ words is pasted into the Keywords panel, the job description and resume text are sent once to `/api/resume/keywords` for AI analysis (relayed to Google Gemini; nothing is persisted server-side). Browser storage is device- and browser-specific; users should export a JSON backup before clearing browser data or switching devices.

## Testing

All resume parsing, extraction and normalization helpers live in `src/lib/resume/parser.js` as pure functions so they can be verified in Node without the browser. `src/app/resume-builder/ResumeBuilder.jsx` only wires them to UI state, localStorage, file input and dynamic PDF.js/Mammoth loading.

- `npm test` runs the `node:test` suites in `tests/`:
  - `tests/resume-parser.test.js` — unit coverage for section headings, date ranges, skills, projects, experience/education grouping, GitHub URL detection, LinkedIn CSV merge, JSON backup validation, print-title sanitization and `pdfPageToLines` row/column reconstruction.
  - `tests/resume-pdf-pipeline.test.js` — end-to-end `pdfjs-dist` checks against generated PDFs: single-column text resumes, two-column layouts (including name detection when the identity sits at the top of the main column), multi-page documents, image-only PDF rejection and corrupt-file handling.
  - `tests/resume-print-e2e.test.js` — gated by `PRINT_E2E=1`; prints the live editor to PDF with headless Chrome (`?view=editor` deep link) and re-extracts the text with PDF.js to prove the exported document is a real selectable-text A4 page with no app UI or layout offset.

## LinkedIn integration boundaries

V1 deliberately avoids collecting a LinkedIn password or pretending that an OAuth connection can read every profile field. LinkedIn's open OIDC permissions provide basic identity fields; additional profile APIs and programs require LinkedIn approval. The reliable import path is the member's own LinkedIn data export, where the user selects the CSV files they want to import.

Resume Studio does not claim to upload a PDF directly to a member profile through a generic LinkedIn API. It exports a PDF and opens LinkedIn Jobs so the member can attach it in the relevant application flow.

Official references:
- https://learn.microsoft.com/en-us/linkedin/shared/authentication/getting-access
- https://learn.microsoft.com/en-us/linkedin/shared/authentication/authentication

## SEO implementation

The route includes:
- Page-specific title, description, canonical URL, keywords, Open Graph and Twitter metadata.
- `SoftwareApplication`, `BreadcrumbList`, `HowTo` and `FAQPage` JSON-LD, with the FAQ and HowTo schema mirroring the visible on-page content.
- A human-readable feature explanation and FAQ content.
- Inclusion in `src/app/sitemap.ts`.
- Accessible labels, semantic sections, keyboard focus styles and reduced-motion support.

## Analytics

`/resume-builder` pageviews, heartbeats and conversions are recorded by the site tracker. The workspace also emits conversion events: `resume_created`, `resume_import_applied` and `resume_pdf_export`. The admin analytics view (`/admin/analytics` on the admin host, also reachable at `/analysis`, which redirects there) shows a dedicated Resume Studio section: unique visitors, visitors today, pageviews, average session engagement, action counts by type, plus sources, devices and locations filtered to the tool.

SEO implementation improves crawlability and topical relevance but cannot guarantee a particular search position. Performance, usefulness, competition, backlinks and ongoing content quality also affect rankings.

## Cloudflare deployment

The route uses the repository's existing Next.js + OpenNext Cloudflare Workers build. No new build dependency or environment variable is required for V1.

```bash
npm install
npm run dev
npm run build
npm run preview
```

The existing GitHub-to-Cloudflare production pipeline deploys commits on the configured production branch. Once deployed, the route is available at `https://<your-domain>/resume-builder`.

### Gemini keyword analysis

`POST /api/resume/keywords` needs `GEMINI_API_KEY` (Google AI Studio, free tier) as a server-side secret — it must never ship to the client or be committed:

- Local dev: `GEMINI_API_KEY=<key>` in `.env.local` (already gitignored).
- Production: `npx wrangler secret put GEMINI_API_KEY` on the `novexahub` Worker — do not put it in `wrangler.jsonc` `vars` or `.env.production` (both are committed plaintext).

Without the key the route still responds using the deterministic local analysis, so keyword matching degrades gracefully instead of failing. `scripts/check-gemini.mjs` verifies a configured key against the live API.

## Planned serverless evolution (not enabled in V1)

Do not enable these endpoints until the corresponding product capability and privacy controls are ready.

| Capability | Planned Worker endpoint | Notes |
|---|---|---|
| LinkedIn OAuth | `/api/v1/integrations/linkedin/start` and `/callback` | Requires an approved LinkedIn product and scopes. Keep client secrets and access tokens in Worker Secrets; use a short-lived, single-use OAuth state. |
| Cloud resume sync | `/api/v1/resumes` | Add sign-in and Cloudflare D1 only when users need multi-device sync. Encrypt sensitive fields where appropriate and provide deletion/export controls. |
| Advanced document parsing | `/api/v1/resumes/parse` | Prefer client-side parsing; use short-lived object storage only if large-document server parsing becomes necessary. |
| Keyword analysis | `/api/resume/keywords` (implemented) | Server route calls Gemini via `src/lib/resume/gemini.js` with a model fallback chain and a deterministic local fallback; results are suggestions only — the user chooses which keywords to apply, and no invented experience is added. |
| ATS readiness | `/api/v1/ats/score` | Show the criteria and limitations. Never present a heuristic as an employer's real ATS score or promise selection. |

Keep the resume data model independent of the view/template. Templates should render the same canonical resume object so new designs do not require separate storage schemas.
