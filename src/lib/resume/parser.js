// Resume Studio — pure parsing, model and import helpers.
// This module has no DOM or React dependencies so it can be unit-tested in Node
// and reused by the browser importer (PDF.js, Mammoth, CSV, JSON).
import { STOP_WORDS, analyzeJobDescription } from "./keywords.js";
import { autoLinkLabel } from "./builder-utils.js";

export { STOP_WORDS };

export const DEFAULT_RESUME_DESIGN = {
  font: "sans",
  textSize: "normal",
  spacing: "comfortable",
  photoShape: "circle",
  showPhoto: true,
  photoPosition: "sidebar",
  sectionStyle: "line",
  sidebarWidth: "34",
};

export const DEFAULT_SECTION_ORDER = [
  "profile",
  "experience",
  "education",
  "projects",
  "skills",
  "certificates",
  "languages",
  "interests",
  "achievements",
];

const TEMPLATE_IDS = [
  "professional", "chrono", "elegant", "circular", "modern", "luxe",
  "classic", "casual", "horizontal", "vertical", "atelier", "swiss",
  "folio", "signal", "monogram", "gridline",
];

const LEGACY_TEMPLATE_MAP = {
  minimal: "swiss",
  executive: "folio",
  tech: "signal",
  compact: "gridline",
  grid: "gridline",
};

export function makeId() {
  return "resume-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
}

export function starterResume(id) {
  return {
    id: id || "starter",
    title: "My first resume",
    template: "vertical",
    accent: "#920b36",
    design: { ...DEFAULT_RESUME_DESIGN },
    sectionOrder: ["education", "experience", "projects", "profile", "skills", "certificates", "interests", "languages", "achievements"],
    profile: {
      fullName: "Jordan Lee",
      headline: "Software Engineer",
      email: "jordan.lee@example.com",
      phone: "+1 555 010 2040",
      location: "Austin, TX",
      website: "jordanlee.dev",
      linkedin: "linkedin.com/in/jordanlee",
      github: "github.com/jordanlee",
      summary: "Software engineer focused on building thoughtful digital products, reliable web applications and clear user experiences. Comfortable collaborating across product, design and engineering to turn complex requirements into practical solutions.",
      photo: "",
    },
    experience: [
      { role: "Software Engineering Intern", company: "Northstar Labs", location: "Austin, TX", start: "Jun 2024", end: "Aug 2024", details: "Built reusable interface components and improved page performance across customer workflows.\nCollaborated with designers and engineers to ship product enhancements.\nDocumented implementation details and supported release testing." },
    ],
    education: [
      { degree: "BSc, Computer Science", school: "Westlake University", location: "Austin, TX", start: "2021", end: "2025", details: "Relevant coursework: Data Structures, Databases, Software Engineering." },
    ],
    projects: [
      { name: "Campus Connect", role: "Full-stack developer", link: "github.com/jordanlee/campus-connect", details: "Created a student community platform with searchable events, responsive dashboards and role-based access." },
    ],
    skills: ["JavaScript", "React", "Node.js", "REST APIs", "PostgreSQL", "Git", "UI Engineering"],
    languages: ["English — Native"],
    interests: ["Continuous learning", "Volunteering"],
    achievements: [],
    certificates: [],
    keywords: [],
  };
}

export function blankImportResume(existing) {
  const base = starterResume(existing?.id || makeId());
  return {
    ...base,
    title: "Imported resume",
    template: existing?.template || "vertical",
    accent: existing?.accent || "#920b36",
    design: { ...DEFAULT_RESUME_DESIGN, ...(existing?.design || {}) },
    sectionOrder: Array.isArray(existing?.sectionOrder) && existing.sectionOrder.length
      ? [...existing.sectionOrder]
      : [...DEFAULT_SECTION_ORDER],
    profile: { fullName: "", headline: "", email: "", phone: "", location: "", website: "", linkedin: "", github: "", summary: "", photo: "" },
    experience: [],
    education: [],
    projects: [],
    skills: [],
    languages: [],
    certificates: [],
    interests: [],
    achievements: [],
    keywords: [],
  };
}

const EMPTY_PROFILE = { fullName: "", headline: "", email: "", phone: "", location: "", website: "", linkedin: "", github: "", summary: "", photo: "" };

export function safeResume(value) {
  if (!value || typeof value !== "object") return null;
  const base = starterResume(value.id || makeId());
  // Strip generic words that slipped into lists via keyword extraction —
  // matches are whole-item only, so "Systems design" or "CI/CD" stay.
  const cleanTerms = (list) => (Array.isArray(list) ? list.filter((item) => !STOP_WORDS.has(String(item).trim().toLowerCase())) : []);
  return {
    ...base,
    ...value,
    template: LEGACY_TEMPLATE_MAP[value.template] || (TEMPLATE_IDS.includes(value.template) ? value.template : "vertical"),
    // Missing fields must stay blank — never backfill demo/starter content
    // into a restored or imported resume.
    profile: { ...EMPTY_PROFILE, ...(value.profile || {}) },
    design: { ...DEFAULT_RESUME_DESIGN, ...(value.design || {}) },
    sectionOrder: Array.isArray(value.sectionOrder) ? value.sectionOrder : base.sectionOrder,
    experience: Array.isArray(value.experience) ? value.experience : [],
    education: Array.isArray(value.education) ? value.education : [],
    projects: Array.isArray(value.projects) ? value.projects : [],
    skills: cleanTerms(value.skills),
    languages: Array.isArray(value.languages) ? value.languages : [],
    certificates: Array.isArray(value.certificates) ? value.certificates : [],
    interests: Array.isArray(value.interests) ? value.interests : [],
    achievements: Array.isArray(value.achievements) ? value.achievements : [],
    keywords: cleanTerms(value.keywords),
  };
}

// Term list for a document — powered by the JD keyword engine (lexicon +
// phrase extraction), ordered by priority then relevance. Returns plain
// strings for backward compatibility.
export function extractKeywords(text) {
  return analyzeJobDescription(text).slice(0, 28).map((entry) => entry.term);
}

export function parseCsv(source) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const text = String(source || "").replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"' && quoted && text[i + 1] === '"') { cell += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell); cell = "";
      if (row.some((part) => part.trim())) rows.push(row);
      row = [];
    } else cell += char;
  }
  row.push(cell);
  if (row.some((part) => part.trim())) rows.push(row);
  if (!rows.length) return [];
  const headers = rows.shift().map((header) => header.trim());
  return rows.map((values) => Object.fromEntries(headers.map((header, index) => [header, (values[index] || "").trim()])));
}

function keyOf(object) {
  return Object.keys(object || {}).reduce((acc, key) => {
    acc[key.toLowerCase().replace(/[^a-z0-9]/g, "")] = object[key];
    return acc;
  }, {});
}

function getValue(record, candidates) {
  const normalized = keyOf(record);
  for (const candidate of candidates) {
    const value = normalized[candidate.toLowerCase().replace(/[^a-z0-9]/g, "")];
    if (value) return value;
  }
  return "";
}

const SECTION_PATTERNS = [
  ["summary", /^(professional summary|career summary|summary|profile|career profile|objective|career objective|about me|professional profile|personal profile|profile summary|personal summary|executive summary|professional objective|career overview|overview|professional synopsis)$/i],
  ["experience", /^(professional experience|work experience|employment history|work history|job history|experience|employment|career history|[a-z]{3,15} experience|work experience and internships|employment experience|organisational experience|organizational experience|professional background|career experience|relevant experience|internship experience|employment record|work experience & internships|professional employment|volunteer experience|volunteer work|community service|volunteer history|career experience(?:\s*[/&]\s*job history)?|experience and internships?|experience \/ internships?)$/i],
  ["education", /^(education|academic background|education and training|qualifications|academic qualifications|education & credentials|education and credentials|education & training|academic credentials|educational background|educational qualifications|academic history|educational history|education history|scholastic record|education & professional training|education and technical proficienc(?:y|ies)|education (?:&|and) technical skills|education (?:&|and) professional development|education (?:&|and) certifications?|education (?:&|and) certificates?|education (?:&|and) licenses?|academic (?:&|and) certifications?)$/i],
  ["skills", /^(software\s*(?:&|and)\s*skills|technical skills|core skills|key skills|skills|competencies|core competencies|expertise|technical expertise|skill set|areas of expertise|technical skills and tools|soft skills|hard skills|technical proficiencies?|proficiencies|additional skills|other skills|skills (?:&|and) expertise|areas of knowledge|key competencies|professional skills|technology skills|skills summary|capabilities|computer skills|programming skills|tools? (?:&|and) technologies|special skills|highlights|professional highlights|career highlights|key highlights|summary of qualifications?|qualifications summary|strengths|key strengths|professional strengths|personal strengths|core strengths)$/i],
  // Domain-prefixed skills headings ("HR SKILLS", "IT Skills") — case-sensitive
  // so a lowercase "communication skills" bullet never starts a section.
  ["skills", /^(?!Language )[A-Z][A-Za-z]{1,14} (?:SKILLS|Skills)$/],
  ["projects", /^(selected projects|personal projects|academic projects|projects?|portfolio|key projects|extracurricular activities|extracurricular|selected work|project experience|notable projects|major projects|projects (?:&|and) portfolio|personal (?:&|and) school projects|course projects|university projects)$/i],
  ["achievements", /^(achievements|key achievements|selected achievements|accomplishments|honors and achievements|awards and achievements|awards & achievements|awards|honou?rs|awards and honou?rs|awards & honou?rs|conferences|publications|selected publications|presentations|talks|seminars|workshops|memberships|affiliations|patents|awards and recognition|recognition|awards received|awards & received|key accomplishments|flight time and ratings|additional information|other information|miscellaneous)$/i],
  ["certificates", /^(certifications?|certificates|licenses and certifications|licenses & certifications|licenses|courses|professional development|professional certifications|certifications and licenses|courses and certifications|courses & certifications|certificates & courses|training|training & certifications|certifications? (?:&|and) training)$/i],
  ["languages", /^(languages|language skills|spoken languages|language proficiency|language|languages? (?:&|and) proficiency|foreign languages?|linguistic skills|known languages?|languages? known|language competencies|language abilities|additional languages?|other languages?)$/i],
  ["interests", /^(hobbies|interests|hobbies (?:and|&) interests|activities|personal interests|hobbies & interests)$/i],
  ["contact", /^(contact|contact me|contact me at|contact details|contact information|personal details|personal information|personal info|get in touch|reach me|how to reach me|links|websites|online profiles|web presence|social links|links (?:and|&) profiles|websites(?:,| (?:and|&)) portfolios?)$/i],
  ["references", /^(references|references available upon request|referees|declaration|signature)$/i],
];

// Canonical headings per section for recovering OCR-mangled headings that
// the exact patterns miss ("PERSONAL ROFILE" → personal profile, "WORK
// TSTORY" → work history, "ACCOMPTISEMENTS" → accomplishments).
const SECTION_CANONICAL = {
  summary: ["summary", "profile", "objective", "professional summary", "personal profile", "career summary", "professional profile"],
  experience: ["experience", "work experience", "professional experience", "employment", "work history", "job history", "employment history", "career history"],
  education: ["education", "academic background", "qualifications", "educational history"],
  skills: ["skills", "technical skills", "core skills", "key skills", "competencies", "expertise", "highlights", "summary of qualifications"],
  projects: ["projects", "personal projects", "portfolio", "selected projects"],
  achievements: ["achievements", "accomplishments", "awards", "honors", "key achievements", "awards received"],
  certificates: ["certifications", "certificates", "licenses", "training", "courses"],
  languages: ["languages", "language", "language skills", "foreign languages", "languages & proficiency"],
  interests: ["hobbies", "interests", "activities"],
  contact: ["contact", "contact me", "contact me at", "personal details", "personal information", "links", "websites"],
  references: ["references"],
};

// Bounded Levenshtein — returns maxD+1 early when the strings can't match.
function editDistance(a, b, maxD = 2) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxD) return maxD + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let current = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      rowMin = Math.min(rowMin, current[j]);
    }
    if (rowMin > maxD) return maxD + 1;
    previous = current;
  }
  return previous[b.length];
}

// Fuzzy-recover a mangled heading, but only for lines that genuinely look
// like headings: short, few words, capitalized, no sentence punctuation.
function fuzzySectionKey(normalized) {
  const raw = String(normalized || "").trim();
  if (!raw || raw.length > 36 || /[.!;:,]$/.test(raw)) return null;
  const words = raw.split(/\s+/);
  if (words.length > 4) return null;
  if (!words.every((word) => /^[A-Z][A-Za-z'&-]+$/.test(word))) return null;
  const lower = raw.toLowerCase();
  let best = null;
  let bestDistance = 99;
  for (const [key, candidates] of Object.entries(SECTION_CANONICAL)) {
    for (const candidate of candidates) {
      // A third tier (distance ≤3) catches transposed/substituted OCR garbage
      // like "EpucarioNn" → education, but only for longer candidates that
      // share the first letter — short headings at that distance false-match
      // ordinary capitalized words.
      const maxD = candidate.length >= 9 ? (lower[0] === candidate[0] ? 3 : 2) : 1;
      const distance = editDistance(lower, candidate, maxD);
      // A canonical word followed by a short OCR-junk tail ("SKILLS QO",
      // "EDUCATION AND O") still identifies the section — the heading word
      // itself survived intact. A longer tail is allowed only when it is a
      // connector plus a short stray word ("and o", "& x"), not real text.
      const tail = lower.startsWith(candidate + " ") ? lower.slice(candidate.length + 1) : null;
      const tailWords = tail ? tail.split(/\s+/) : [];
      const prefixed = tail !== null && tail.length <= 9 && tailWords.length <= 2
        && (tailWords.length === 1 ? tailWords[0].length <= 3 : /^(?:and|or|&|of|for|the|to)\b/.test(tailWords[0]) && tailWords[1].length <= 3);
      if ((distance <= maxD || prefixed) && (distance < bestDistance || (prefixed && !best))) {
        bestDistance = Math.min(distance, bestDistance);
        best = key;
      }
    }
  }
  return best;
}

const MONTH_RE = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
// Date points cover the common resume spellings: "Apr 2016", "Apr. 2016",
// "Apr'16", "04/2016", "2016-04", "2016", "20xx" (placeholder years),
// "present/current/now".
const DATE_POINT_RE = "(?:" + MONTH_RE + "\\.?\\s*(?:19|20)?[\\dx]{2}|" + MONTH_RE + "\\s*'\\d{2}|(?:0?[1-9]|1[0-2])[/.](?:19|20)?[\\dx]{2}|(?:19|20)\\d{2}-(?:0?[1-9]|1[0-2])|(?:19|20)[\\dx]{2}|present|current|now)";
export const DATE_RANGE_RE = new RegExp("(" + DATE_POINT_RE + ")\\s*[|]?\\s*(?:-|–|—|to|until|through)\\s*[|]?\\s*(" + DATE_POINT_RE + ")", "i");
const LONE_DATE_POINT_RE = new RegExp("^\\s*(" + DATE_POINT_RE + ")\\s*$", "i");

// Single-word sub-labels ("Responsibilities", "Key Achievements") inside an
// entry are formatting, never the employer or a responsibility line.
const SUB_LABEL_RE = /^(responsibilities|duties|key responsibilities|major responsibilities|job description|description|role|position|key achievements|key qualifications?(?:\s*&\s*responsibilities)?|notable accomplishments?|significant accomplishments?|achievements|profile|overview)\s*:?$/i;
// Metric-value lines ("GPA 3.45/4.0", "CGPA: 3.9", "Score: 92%") are record
// metadata — never an employer name or the next record's lead-in.
const METRIC_LINE_RE = /^(?:g\.?p\.?a\.?|c\.?g\.?p\.?a\.?|score|grade|rank|percentage|percentile|marks?|result|honou?rs?|distinction|magna|summa|cum laude|dean'?s?\s*list|major|minor|concentration|thesis|coursework|relevant coursework|class|division|standing)\b/i;

const ROLE_WORD_RE = /\b(engineer|developer|programmer|designer|manager|analyst|consultant|intern|specialist|coordinator|director|lead|architect|officer|teacher|accountant|technician|administrator|founder|owner|associate|executive|researcher|scientist|product|sales|marketing|support|nurse|doctor|lawyer|editor|operator|supervisor|strategist|representative|assistant|producer|writer|recruiter|trainer|auditor|planner|advisor|adviser|pilot|waiter|waitress|server|bartender|cashier|teller|driver|chef|cook|baker|receptionist|guard|firefighter|paramedic|therapist|dentist|pharmacist|veterinarian|attorney|paralegal|broker|curator|librarian|professor|lecturer|tutor|instructor|journalist|reporter|photographer|illustrator|animator|translator|interpreter|dietitian|surgeon|physician|hygienist|bookkeeper|secretary|welder|carpenter|electrician|plumber|machinist|dispatcher|underwriter|actuary|statistician|economist|geologist|biologist|chemist|physicist|sociologist|psychologist|detective|sergeant|lieutenant|commander|soldier|sailor|steward|usher|porter|mover|packer|stocker|surveyor|appraiser|estimator|adjuster|assembler|installer|janitor|host|hostess|clerk|agent|artist|painter|foreman|laborer|mechanic|advocate|barista|housekeeper|aide|orderly|caregiver|sitter|counselor|counsellor|monitor|marshal|ranger|warden|inspector|examiner|investigator|collector|grader|sorter|seamstress|tailor|barber|cosmetologist|esthetician|masseuse|masseur|hrbp|faculty)\b/i;
const ACTION_START_RE = /^(painted|illustrated|sculpted|crafted|drew|edited|filmed|photographed|was|were|tasked|built|developed|created|designed|led|managed|worked|responsible|using|used|improved|increased|reduced|delivered|collaborated|consulted|implemented|supported|coordinated|maintained|launched|achieved|conducted|provided|performed|assisted|analyzed|analysed|contributed|automated|deployed|integrated|optimized|optimised|organized|organised|executed|streamlined|oversaw|spearheaded|communicated|ensured|monitored|reviewed|tested|wrote|written|resolved|handled|greeted|addressed|examined|prepared|tracked|accepted|discussed|supervised|arranged|liaised|flew|operated|processed|scheduled|answered|served|cleaned|stocked|inspected|measured|recorded|documented|filed|entered|verified|checked|calculated|estimated|invoiced|billed|collected|reconciled|audited|researched|surveyed|interviewed|recruited|trained|coached|mentored|taught|instructed|presented|facilitated|negotiated|marketed|promoted|sold|generated|expanded|grew|migrated|upgraded|fixed|debugged|refactored|redesigned|prototyped|fabricated|assembled|installed|configured|provisioned|secured|escalated|triaged|diagnosed|repaired|serviced|sampled|evaluated|assessed|rated|graded|inventoried|ordered|purchased|procured|sourced|contracted|licensed|registered|certified|validated|approved|authorized|endorsed|sponsored|advocated|mobilized|enlisted|drilled|stationed|assigned|transferred|rotated|relieved|won|earned|received|awarded|selected|nominated|appointed|completed|graduated|attended|studied|majored|minored|specialized|focused|volunteered|participated|engaged|joined|headed|chaired|administered|orchestrated|planned|programmed|budgeted|forecasted|projected|allocated|distributed|delegated|enabled|mediated|bargained|traded|merchandised|advertised|publicized|positioned|priced|packaged|shipped|dispatched|routed|transported|hauled|moved|carried|conveyed|transmitted|published|printed|issued|released|introduced|announced|declared|voiced|expressed|stated|sustained|upheld|defended|protected|safeguarded|preserved|conserved|saved|rescued|recovered|retrieved|restored|mended|patched|renewed|refreshed|rebuilt|reconstructed|remodeled|renovated|refurbished|overhauled|updated|modernized|enhanced|augmented|boosted|strengthened|fortified|reinforced|bolstered|revamped|reorganized|restructured|ensuring|counsel(?:l)?ed|partnered|drove|directed|guided|transformed|key|significant|major|primary|core|main|other|additional|various|successfully|results-driven|detail-oriented)\b/i;
// Present-tense third-person bullets ("Schedules meetings", "Conducts field
// visits") carry the same "this is a responsibility line" signal.
const THIRD_PERSON_START_RE = /^(?:also\s+|consistently\s+|effectively\s+|successfully\s+|actively\s+|regularly\s+|frequently\s+|additionally\s+|currently\s+)?(co-leads?|facilitates|responds?|schedules|organizes|serves|acts|notifies|conducts|inputs?|reviews|performs|assists|develops|participates|maintains|notifies|conducts|reviews|performs|assists|develops|participates|maintains|documents|collaborates|coordinates|monitors|evaluates|supervises|manages|leads|oversees|prepares|handles|processes|analyzes|trains|mentors|supports|delivers|implements|designs|builds|creates|writes|presents|communicates|reports|resolves|improves|achieves|completes|provides|utilizes|leverages|ensures|establishes|drives|executes|owns|tracks|measures|streamlines|automates|optimizes|generates|negotiates|administers|audits|reconciles|collects|invoices|greets|addresses|answers|files|enters|verifies|checks|calculates|surveys|interviews|recruits|coaches|instructs|teaches|tutors|lectures|publishes|edits|translates|interprets|counsels|advises|examines|diagnoses|repairs|services|inspects|records|samples|grades|rates|inventories|orders|purchases|procures|sources|contracts|licenses|registers|certifies|validates|approves|authorizes|endorses|sponsors|advocates|mobilizes|enlists|patrols|guards|escorts|transports|ships|dispatches|routes|carries|conveys|transmits|issues|releases|announces|declares|sustains|upholds|defends|protects|safeguards|preserves|saves|rescues|empowers|enables|equips|fortifies|strengthens|reinforces|boosts|enhances|enriches|supplements|consolidates|acquires|restructures|reorganizes|revamps|modernizes|harnesses|employs|activates|initiates|launches|commences|undertakes|founds|charters|institutes|erects|constructs|manufactures|produces|fabricates|assembles|engineers|invents|devises|conceives|formulates|drafts|authors|composes|compiles|curates|annotates|transcribes|paraphrases|summarizes|outlines|sketches|charts|maps|diagrams|graphs|plots|calibrates|aligns|balances|centers|positions|orients|directs|guides|steers|navigates|pilots|operates|functions|behaves|reacts|adapts|adjusts|accommodates|tailors|customizes|personalizes)\b/i;

const DEGREE_RE = /\b(b\.?\s?sc|bachelor|master|m\.?\s?sc|mba|ph\.?\s?d|doctorate|diploma|associate|matric|intermediate|fsc|a-level|o-level|bs\b|ms\b|bba\b|m\.?phil|certification|credential|b\.tech|m\.tech|btech|mtech|degree)\b|\bb\.?\s?s\.?(?![\w.])|\bm\.?\s?s\.?(?![\w.])|\bb\.?\s?a\.?(?![\w.])|\bm\.?\s?a\.?(?![\w.])|\bb\.?\s?e\.?(?![\w.])|\bm\.?\s?e\.?(?![\w.])|\ba\.?\s?a\.?(?![\w.])/i;
// "school education" — a subject/skill phrase ("middle school education"),
// not an institution. "Harvard School of Education" still matches via "of".
// instituto/universidad/politécnico/escuela — non-English institution names.
const INSTITUTION_RE = /\b(universit(?:y|ies)|colleges?|institutes?|academ(?:y|ies)|polytechnics?|instituto|universidad|universit[eé]|polit[eé]cnico|escuela|facultad|faculdade|ecole|hochschule)\b|\bschools?\b(?!\s+education)/i;
const MS_OFFICE_RE = /\bm\.?s\.?\s+(office|word|excel|powerpoint|outlook|project|visio|access|sql|teams?|paint|dos|windows)\b/i;
// A trailing state code is a place, not a credential — "Oxford, MS" must not
// read as "Master of Science" and split an institution out of its record.
// OCR-mangled degree words keep a recognizable tail — "Bz _helor of Science",
// "Di loma in Engineering". A word ending in a degree suffix only counts in
// degree-bearing contexts, guarded the same way as the main regex.
const DEGREE_SUFFIX_RE = /\b\w*(?:helor|ploma|egree|ctorate|ssociate)\w*\b/i;
const isDegreeLine = (line) => {
  const value = String(line || "").replace(/,\s*[A-Z]{2}\.?\s*$/, "");
  if (MS_OFFICE_RE.test(value)) return false;
  // "Middle school education" / "Health education" — a school subject or
  // skills cell, not an earned credential.
  if (/^(?:[a-z]+\s+){0,2}(?:elementary|middle|high|secondary|primary|health|physical|special|early|adult)\s+(?:school\s+|childhood\s+)?education$/i.test(value)) return false;
  return DEGREE_RE.test(value) || DEGREE_SUFFIX_RE.test(value);
};

// Letter-spaced display text ("E X P E R I E N C E") is produced by tracked
// headings and browser print output — each glyph arrives as its own span.
// Collapse the run, then re-split the blob with a resume/tech vocabulary so
// section detection and stored text both see real words.
const DESPACE_WORDS = ("experience education skills skill technical technologies technology tools projects project portfolio summary profile objective "
  + "certifications certification certificates certificate courses course training languages language interests hobbies activities achievements achievement "
  + "awards award honors honours references contact publications publication research volunteer volunteering employment work history career academic "
  + "professional personal details information credentials development extracurricular expertise highlights strengths qualifications competencies "
  + "capabilities proficiencies overview synopsis executive selected notable major key core additional other links memberships affiliations patents "
  + "declaration signature licenses license letters recommendations motivation cover letter appendix annex "
  + "engineer engineering developer development dev design designer designing manager management analyst analysis consultant consulting intern "
  + "internship specialist coordinator director lead leader architect officer founder cofounder administrator administration assistant associate "
  + "senior junior principal staff trainee freelance freelancer teacher teaching instructor professor researcher scientist doctor nurse accountant "
  + "lawyer editor writer producer support operations sales marketing finance hr qa tester recruiter supervisor strategist representative agent "
  + "pilot driver mechanic technician owner partner member head chief vp "
  + "full stack front frontend back backend web mobile app apps application applications software hardware system systems network networks cloud "
  + "security database databases data science machine learning deep vision nlp ai ml ui ux api apis rest graphql sdk ci cd devops sre it iot ar vr "
  + "saas paas iaas crm erp cms seo agile scrum kanban waterfall tdd bdd microservices serverless blockchain crypto fintech edtech gis bi "
  + "react reactjs next nextjs angular vue vuejs svelte node nodejs express django flask fastapi spring laravel rails php python java javascript "
  + "typescript kotlin swift dart flutter golang rust scala ruby perl bash powershell html html5 css css3 sass scss tailwind bootstrap jquery "
  + "redux mongodb mysql postgresql postgres sqlite redis elasticsearch firebase firestore supabase aws azure gcp docker kubernetes terraform "
  + "ansible jenkins github gitlab bitbucket git jira figma wordpress shopify linux unix windows macos ios android nginx apache kafka oauth jwt "
  + "tensorflow pytorch opencv pandas numpy spark hadoop tableau powerbi excel word powerpoint outlook office gsuite "
  + "and the of in on at to for with by from a an is or using based native cross platform real time driven oriented level end "
  + "co ex vice pre non re sub multi micro macro semi anti inter intra cross self mid mini pseudo quasi bi tri ultra post per uni omni pro"
).split(" ").map((word) => word.toUpperCase());
const DESPACE_WORD_SET = new Set(DESPACE_WORDS);
const DESPACE_PREFIX = new Set("CO EX VICE PRE NON SUB MULTI MICRO MACRO SEMI ANTI INTER INTRA CROSS SELF MID MINI PSEUDO QUASI BI TRI ULTRA E POST PRO".split(" "));

function despaceCapsLine(line) {
  const tokens = line.split(/\s+/).filter(Boolean);
  if (tokens.length < 4) return line;
  const small = tokens.filter((token) => /^[A-Z]{1,3}[.,'&·+/-]?$/.test(token));
  if (small.length < 4 || small.length / tokens.length < 0.6) return line;
  const blob = line.replace(/\s+/g, "");
  const out = [];
  let word = "";
  const pushToken = (token) => {
    if (!token) return;
    if (/^[./&+#-]/.test(token) && out.length) out[out.length - 1] += token;
    else out.push(token);
  };
  for (let i = 0; i < blob.length;) {
    const ch = blob[i];
    if (/[•·|]/.test(ch)) { pushToken(word); word = ""; out.push(" " + ch + " "); i += 1; continue; }
    if (!/[A-Z]/.test(ch)) { word += ch; i += 1; continue; }
    let best = "";
    for (const candidate of DESPACE_WORD_SET) {
      if (blob.startsWith(candidate, i) && candidate.length > best.length) best = candidate;
    }
    if (best) {
      if (word && !/[./&+#-]$/.test(word)) { pushToken(word); word = ""; }
      if (DESPACE_PREFIX.has(best) && !word && i + best.length < blob.length && /[A-Z]/.test(blob[i + best.length])) {
        word = best + "-";
      } else {
        pushToken(word + best);
        word = "";
      }
      i += best.length;
    } else {
      word += ch;
      i += 1;
    }
  }
  pushToken(word);
  const joined = out.join(" ").replace(/\s+/g, " ").trim();
  return joined || line;
}

// Right-hand fragments that commonly tail camelCase product words
// ("TensorF|low", "Git|Hub", "Java|Script") — joining only on these keeps
// real word pairs ("SaaS that", "LinkedIn is") untouched.
const CAMEL_TAIL_RE = /^(?:flow|force|point|cast|script|soft|ware|work|book|mark|hub|lab|low|chain|mind|scape|stack|storm|gate|house|field|code|pad|tube|gram|chat|app|pay|pal|pods|phone|db|sql|lite|base|store|source|forge|bucket|press|brains|charm|igniter|drive|torch|in|card|contact|campaign|response|kit|send|jet|post|gun|wire|magic|mobile|sms|bird|width|search|camp|share|rank|overflow|coder|wars|chef|sandbox|pen|sheets|docs|studio|console|connect|suite|cloud|engine|analytics|meeting|viewer|dog|relic|grid|books|time|desk|top|shop|cart|box|fox|tree|seed|leaf|root|link|vision|sense|works|play|day|ways?|side|note|now|go|run|dev|ops|net|io|ai|os|ex|it)$/i;

export function normalizeResumeLines(source) {
  const rawLines = String(source || "")
    .replace(/\u0000/g, " ")
    .replace(/\u00ad/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/\uFB01/g, "fi")
    .replace(/\uFB02/g, "fl")
    .replace(/\t+/g, " | ")
    .replace(/\f/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n");
  // Rejoin URLs broken at the wrap boundary — a line ending on an open URL
  // tail ("…/repo-", "…/details?id=") merges a single url-shaped fragment
  // from the next line. Prose lines have spaces and never qualify.
  const lines = [];
  rawLines.forEach((raw) => {
    const frag = raw.trim();
    const prev = lines[lines.length - 1];
    if (prev !== undefined
      && /https?:\/\/[^\s|,;)]+[\/\-_~?&=%]\s*$/i.test(prev)
      && /^[a-z0-9][a-z0-9\-._~%/?&=+#:]{0,80}$/i.test(frag)) {
      lines[lines.length - 1] = prev.replace(/\s*$/, "") + frag;
      return;
    }
    lines.push(raw);
  });
  return lines
    .map((line) => line.replace(/\s+/g, " ")
      // PDF/OCR spacing damage — repair before any structural parsing:
      // lowercase words split at their hyphen ("hands - on" → "hands-on",
      // "end - to - end" chains). Uppercase-anchored "Role - Company"
      // separators are untouched.
      .replace(/([a-z]) - ([a-z])/g, "$1-$2")
      // Hyphenation prefixes keep their hyphen across cases ("Co - Founder"
      // → "Co-Founder") — the prefix list is what marks these as compounds
      // rather than "Role - Company" separators.
      .replace(/\b(co|vice|ex|pre|non|sub|multi|cross|self|inter|intra|mid|mini|micro|macro|semi|anti|pseudo|quasi|bi|tri|ultra|e) - (?=[A-Za-z])/gi, "$1-")
      // Compound counts in duty lines ("a 2 - engineer team" → "2-engineer")
      // — digits on the right are left alone so "4 - 5" stays a range.
      .replace(/(\d) - ([a-z])/g, "$1-$2")
      // CamelCase words split mid-letters ("TensorF low" → "TensorFlow") —
      // the left fragment must end lower→upper so "iOS", "USA" and real
      // Title-Case pairs ("New York") never merge, and the right fragment
      // must be a known camel tail so real words like "SaaS that" and
      // "LinkedIn is" never glue.
      .replace(/\b([A-Za-z]*[a-z][A-Z]) ([a-z]{2,})\b/g, (whole, left, right) =>
        CAMEL_TAIL_RE.test(right) ? left + right : whole)
      // Years split mid-digits by extraction ("20 22", "202 0") — rejoin
      // when the two halves combine into a plausible 4-digit year.
      .replace(/\b((?:19|20)\d{0,2}) (\d{1,2})\b/g, (whole, left, right) =>
        (left + right).length === 4 ? left + right : whole)
      // A lone consonant glued to its word fragment ("b uilt", "d eveloped")
      // — vowels and "a"/"I" are real words and stay separate.
      .replace(/\b([bcdfghjklmnpqrstvwxz]) ([a-z]{2,})\b/g, "$1$2")
      // Orphaned spacing before punctuation ("sharing ,", "requirements .")
      // and inside label punctuation ("( Freelance)", "PostFlow : done").
      .replace(/(\S) ,/g, "$1,")
      .replace(/(\w) \.$/, "$1.")
      // A short fragment before a spaced hyphen is a split compound
      // ("AI - tools", "e - commerce") — a long word keeps its dash.
      .replace(/\b([A-Za-z]{1,3}) - (?=[a-z]{2,}\b)/g, "$1-")
      .replace(/\(\s+/g, "(")
      .replace(/\s+\)/g, ")")
      // Inside parens a spaced hyphen is a compound qualifier, never a
      // separator ("(Project - Based)", "(on - site)").
      .replace(/\(([^()]{1,60})\)/g, (whole, inner) =>
        "(" + inner.replace(/([A-Za-z]) - ([A-Za-z])/g, "$1-$2") + ")")
      .replace(/(\w) :/g, "$1:")
      // An injected link URL sits before its visible anchor text
      // ("https://x SafeApp to ship" → "Shipped SafeApp (https://x) …") —
      // reattach it so the URL stays bound to the entity it labelled. Inside
      // "( url Label )" the paren already groups them — reattaching would
      // nest parens and defeat label stripping.
      .replace(/(https?:\/\/[^\s|),]+) +((?:[A-Z0-9][^\s,;:()|]*)(?: +[A-Z0-9][^\s,;:()|]*){0,3})/g,
        (whole, url, anchor, offset, str) =>
          // An anchor run that ends flush against the NEXT URL is that
          // link's lead label ("…app Live App Store https://y"), not this
          // one's anchor text — leave the order alone.
          /^\s+(?:https?:\/\/|www\.[a-z0-9]|(?:www\.)?(?:github|gitlab)\.com\/)/i.test(str.slice(offset + whole.length))
          || str.lastIndexOf("(", offset) > str.lastIndexOf(")", offset)
            ? whole
            : anchor + " (" + url + ")")
      .replace(/^[•●▪◦‣*·\-–—~»›▸‹]\s*/, "").trim())
    .map((line) => despaceCapsLine(line))
    .filter((line) => line
      && !/^(page\s+)?\d+\s*(of\s+\d+)?$/i.test(line)
      // Browser print chrome — "11/24/26, 8:36 PM | File_Resume" headers and
      // "host/path | 1/2" footers carry no resume content.
      && !/^\d{1,2}\/\d{1,2}\/\d{2,4},\s+\d{1,2}:\d{2}\s*[ap]\.?m\.?\b/i.test(line)
      && !/(?:https?:\/\/)?(?:localhost|127\.0\.0\.1|(?:[a-z0-9-]+\.)+[a-z]{2,})(?::\d+)?(?:\/[^\s|]*)?\s*\|?\s*\d{1,3}\s*\/\s*\d{1,3}\s*$/i.test(line)
      // Template footers, boilerplate, dot-leader artifacts and personal-data
      // labels carry no resume content.
      && !/©|\bcopyright\b|\ball rights reserved\b/i.test(line)
      && !/^[.\-–—_|•·*~»›▸‹\s]{2,}$/.test(line)
      && !/^(?:date\s+of\s+birth|d\.?\s*o\.?\s*b\.?|gender|marital\s+status|nationality|father'?s?\s*(?:name)?|mother'?s?\s*(?:name)?|husband|wife|passport|cnic|nric|ssn|visa\s+status|permanent\s+address|correspondence\s+address|languages?\s+known|religion|caste|height|weight|blood\s+group)\s*[:：]/i.test(line));
}

export function normalizeSectionHeading(line) {
  return String(line || "")
    .replace(/^\s*(?:\d+(?:\.\d+)*[.)]?\s*)/, "")
    .replace(/^[#•▪◦*\-‘’“”'"«»‹›]+\s*/, "")
    .replace(/[:：|–—\-'‘’“”"«»‹›]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function splitResumeSections(lines) {
  const sections = { header: [] };
  let current = "header";
  const headingLines = [];
  // Two-column resumes frequently OCR/merge as "EDUCATION | SKILLS" heading
  // rows followed by "left content | right content" rows. When a row holds two
  // headings side by side we record the column→section map and route each
  // subsequent pipe-separated segment into its own section.
  let columnMap = null;
  let lazyTarget = null;
  const push = (section, line) => {
    if (!sections[section]) sections[section] = [];
    sections[section].push(line);
  };

  const sectionOf = (value) => {
    const normalized = normalizeSectionHeading(value);
    if (!normalized) return null;
    const found = SECTION_PATTERNS.find(([, pattern]) => pattern.test(normalized));
    let key = found ? found[0] : fuzzySectionKey(normalized);
    // "il Employment History" — a stray ≤2-char icon fragment before a real
    // heading is OCR icon noise (function words are never icon noise).
    if (!key) {
      // Leading icon fragment: "[1] Employment History", "il Employment
      // History", "i Employment History" — a token with no letters, a lone
      // char, or a ≤2-char non-function word before an exact heading is OCR
      // icon noise, never part of the heading itself.
      const lead = normalized.match(/^(\S{1,4})\s+/);
      const junkLead = lead && (/^[^a-zA-Z]+$/.test(lead[1]) || lead[1].length === 1
        || (lead[1].length === 2 && !/^(?:to|or|of|an|in|on|at|as|by|my|we|no|so|up|is|it|do|be|he|me|us|am|if|go|oh|ma|pa|ad|ed|ex|vs|ok|mr|ms|dr|st)$/i.test(lead[1])));
      if (junkLead) {
        const stripped = normalized.slice(lead[0].length);
        const retry = SECTION_PATTERNS.find(([, pattern]) => pattern.test(stripped));
        if (retry) key = retry[0];
      }
    }
    // Role/domain-prefixed experience headings ("PRODUCT SPECIALIST/FAS
    // EXPERIENCE", "TEACHING EXPERIENCE") — the descriptor carries role
    // vocabulary so a person's name + "Experience" never claims it, and
    // function-word leads ("of experience") never do either.
    if (!key && /\sexperience$/i.test(normalized) && !/\bprojects?\b/i.test(normalized)) {
      const prefix = normalized.replace(/\s+experience$/i, "");
      if (prefix.length >= 3 && prefix.length <= 45 && !/^(?:of|and|the|with|for|in|my|our|your)\b/i.test(prefix)
        && (ROLE_WORD_RE.test(prefix) || /\b(?:specialist|professional|teaching|research|industry|clinical|technical|field|leadership|academic|educational|fas|sre|devops|engineering)\b/i.test(prefix))) {
        key = "experience";
      }
    }
    return key ? { key, normalized } : null;
  };

  // The column a piped row last fed — weak continuation rows (a bare date or
  // place line) belong to that column's open entry, not a fixed semantic slot.
  let lastColumn = 0;
  let prevWasHeading = false;
  let prevHeadingKey = "";
  const routeColumnLine = (line) => {
    const parts = String(line).split(/\s*\|\s*/).map((part) => part.trim()).filter(Boolean);
    if (parts.length >= 2) {
      parts.forEach((part, index) => {
        const colIndex = Math.min(index, columnMap.length - 1);
        const target = columnMap[colIndex] || columnMap[0];
        if (part) push(target, part);
        lastColumn = colIndex;
      });
      return;
    }
    // Un-piped rows belong to one of the merged columns. Weak continuations —
    // dates, places and wrapped fragments — stay with the last-fed column (a
    // date after a job title is the job's dates, not an education record).
    // Strong signals still pick a column semantically.
    const eduIndex = columnMap.indexOf("education");
    const expIndex = columnMap.indexOf("experience");
    const skillIndex = columnMap.indexOf("skills");
    const words = line.split(/\s+/).filter(Boolean).length;
    const degreeish = isDegreeLine(line);
    const weak = extractDateRange(line) || isPurePlaceLine(line)
      || /^[A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+)*,\s*[A-Z]{2}/.test(line);
    if (weak) {
      // A bare date belongs to the dated-record column (experience or
      // education) even when a rail heading just claimed the last column.
      const datedIndex = (extractDateRange(line) || LONE_DATE_POINT_RE.test(line))
        ? columnMap.findIndex((key) => key === "experience" || key === "education")
        : -1;
      push(columnMap[datedIndex >= 0 ? datedIndex : lastColumn], line);
    } else if (eduIndex >= 0 && (degreeish || INSTITUTION_RE.test(line))) {
      lastColumn = eduIndex;
      push(columnMap[eduIndex], line);
    } else if (expIndex >= 0 && (ACTION_START_RE.test(line) || ROLE_WORD_RE.test(line)
        || (/\s[-–—/]\s/.test(line) && !/, *[A-Z]{2}\b/.test(line)))) {
      // "Doordash - Waitor" — an "Org - Role" line routes to experience even
      // when its role word is garbled, but "School Name - Chicago, IL" stays.
      lastColumn = expIndex;
      push(columnMap[expIndex], line);
    } else if (skillIndex >= 0 && words <= 6) {
      lastColumn = skillIndex;
      push(columnMap[skillIndex], line);
    } else {
      push(columnMap[lastColumn], line);
    }
  };

  // A heading embedded at the start of a content cell: "EDUCATION AND O
  // Master of Science" — the leading words claim the section and the
  // remainder is routed by its own signature.
  const leadingHeading = (part) => {
    const words = part.split(/\s+/);
    for (let count = Math.min(5, words.length - 1); count >= 1; count -= 1) {
      const hit = sectionOf(words.slice(0, count).join(" "));
      if (hit) {
        const rest = words.slice(count).join(" ").trim();
        // The remainder must be heading-boundary content — a title-cased
        // degree/role ("Master of Science") — never a lowercase sentence
        // fragment ("in streamlining financial operations").
        // A single-word canonical with a one-word remainder is almost always
        // content, not a heading: "Project Management" is a skill cell, not
        // a projects heading — the skill list it led would be swallowed. The
        // claim is keyed on the heading word itself, so a decorative prefix
        // ("* Project Management") does not slip past the check.
        if (rest && /^[A-Z0-9(]/.test(rest)
          && (hit.normalized.split(/\s+/).filter(Boolean).length > 1 || rest.split(/\s+/).filter(Boolean).length >= 2)) {
          return { ...hit, rest };
        }
        return null;
      }
    }
    return null;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const normalized = normalizeSectionHeading(line);
    let match = sectionOf(line);
    let inlineContent = "";
    let claimed = false;

    // A heading wrapped over two lines ("EDUCATION AND" / "TRAINING").
    // The first fragment must look heading-shaped itself — all-caps or
    // connector-ending — so a content line ("Flutter Developer") is never
    // absorbed into the next line's heading.
    if (!match && index + 1 < lines.length) {
      const fragmentish = /^[A-Z0-9 &/()'.,-]{3,}$/.test(normalized)
        || /\b(?:and|&|of|for|the|de|la|in)$/i.test(normalized);
      const joined = fragmentish && sectionOf(normalized + " " + normalizeSectionHeading(lines[index + 1]));
      if (joined && normalized.length <= 40) {
        match = joined;
        index += 1;
      }
    }

    if (!match) {
      // Several headings on one row: "EDUCATION | SKILLS".
      const parts = String(line).split(/\s*\|\s*/).map((part) => part.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const targets = parts.map((part) => sectionOf(part));
        if (targets.every(Boolean) && new Set(targets.map((target) => target.key)).size === parts.length) {
          columnMap = targets.map((target) => target.key);
          targets.forEach((target) => {
            if (!sections[target.key]) sections[target.key] = [];
            headingLines.push(target.normalized);
          });
          current = columnMap[0];
          lastColumn = columnMap.length - 1;
          prevWasHeading = true;
          prevHeadingKey = columnMap[columnMap.length - 1];
          continue;
        }
        // A heading sharing its row with another column's content —
        // "EDUCATION | <work bullet>" in a two-column region — claims its
        // column while the remaining parts keep their own routing.
        if (columnMap && targets.some(Boolean) && !targets.every(Boolean)) {
          parts.forEach((part, partIndex) => {
            const colIndex = Math.min(partIndex, columnMap.length - 1);
            let rest = null;
            let hitKey = null;
            if (targets[partIndex]) {
              hitKey = targets[partIndex].key;
              headingLines.push(targets[partIndex].normalized);
            } else {
              const embedded = leadingHeading(part);
              if (embedded) {
                hitKey = embedded.key;
                headingLines.push(embedded.normalized);
                rest = embedded.rest;
              }
            }
            if (hitKey) {
              columnMap[colIndex] = hitKey;
              if (!sections[hitKey]) sections[hitKey] = [];
              lastColumn = colIndex;
            }
            if (rest) {
              const isExp = !isDegreeLine(rest) && (ACTION_START_RE.test(rest)
                || (ROLE_WORD_RE.test(rest) && (ORG_WORD_RE.test(rest) || extractDateRange(rest) || extractOpenDate(rest))));
              const isEdu = !ROLE_WORD_RE.test(rest) && (isDegreeLine(rest) || INSTITUTION_RE.test(rest));
              const target = isExp && columnMap.includes("experience") ? "experience"
                : isEdu && columnMap.includes("education") ? "education"
                : hitKey || columnMap[colIndex] || current;
              push(target, rest);
            } else if (!hitKey) {
              const isExp = !isDegreeLine(part) && (ACTION_START_RE.test(part)
                || (ROLE_WORD_RE.test(part) && (ORG_WORD_RE.test(part) || extractDateRange(part) || extractOpenDate(part))));
              const isEdu = !ROLE_WORD_RE.test(part) && (isDegreeLine(part) || INSTITUTION_RE.test(part));
              const target = isExp && columnMap.includes("experience") ? "experience"
                : isEdu && columnMap.includes("education") ? "education"
                : columnMap[colIndex] || current;
              push(target, part);
              lastColumn = colIndex;
            }
          });
          current = columnMap[0];
          prevWasHeading = true;
          prevHeadingKey = columnMap[columnMap.length - 1];
          continue;
        }
      }

      const delimiter = String(line).match(/^(.{2,54}?)(?:\s*[:：]\s*|\s+[|]\s+|\s+[–—-]\s+)(.+)$/);
      if (delimiter) {
        const possible = sectionOf(delimiter[1]);
        if (possible) {
          const content = delimiter[2].trim();
          // A heading word glued to content of the section already open is a
          // wrapped continuation, not a new heading: "TRAINING | Carnegie
          // Mellon University" inside Education is the school's line, not a
          // credentials claim ("TRAINING" is also a certificates alias).
          // An explicit credential label ("Certifications: UI/UX for
          // Beginners · Python (Intermediate)") inside Education claims its
          // section even when the items carry degree-shaped words.
          const explicitCert = possible.key === "certificates" && /^(?:certifications?|certificates?|credentials?)\s*$/i.test(delimiter[1].trim());
          const eduContent = current === "education" && !explicitCert && (INSTITUTION_RE.test(content) || isDegreeLine(content)
            // "TRAINING" inside Education is the wrapped tail of "EDUCATION
            // AND TRAINING" — the content is a school line, not credentials.
            || /^training$/i.test(delimiter[1].trim()));
          const expContent = current === "experience" && (ACTION_START_RE.test(content) || (ROLE_WORD_RE.test(content) && !isDegreeLine(content)));
          // "Languages:" inside a skills section labels programming
          // languages ("Languages: JavaScript, TypeScript") — a human-language
          // row ("Languages: English, Urdu") still claims the section.
          const skillContent = current === "skills" && possible.key === "languages" && (() => {
            const cells = splitOutsideParentheses(content);
            return cells.length && cells.filter((cell) => !isLanguageEntry(cell)).length > cells.length / 2;
          })();
          if (eduContent || expContent || skillContent) {
            push(current, line);
            prevWasHeading = false;
            continue;
          }
          match = possible;
          inlineContent = content;
        }
      }
    }

    // "Key Achievements" / "Key Qualifications" are sub-labels inside a job
    // entry in many layouts — they only start a section at top level.
    if (match && current === "experience" && /^(key|selected|notable|major|significant|main)\s+(achievements|accomplishments|qualifications|responsibilities|results|contributions|highlights|strengths)\b/i.test(match.normalized || normalized)) {
      match = null;
    }

    if (match) {
      // Adjacent heading lines are column headers, not sequential sections,
      // when the rows beneath them interleave cells — "Employment History"
      // and "Skills" each own a column of a two-rail band.
      if (prevWasHeading && prevHeadingKey && prevHeadingKey !== match.key
          && lines.slice(index + 1, index + 8).some((ahead) => /\|/.test(ahead) && !new RegExp("^\\s*" + DATE_POINT_RE + "\\s*[-–—]?\\s*\\|", "i").test(ahead))) {
        columnMap = columnMap && !columnMap.includes(match.key) ? [...columnMap, match.key] : (columnMap || [prevHeadingKey, match.key]);
        if (!sections[match.key]) sections[match.key] = [];
        headingLines.push(match.normalized || normalized);
        if (inlineContent) sections[match.key].push(inlineContent);
        current = columnMap[0];
        lastColumn = columnMap.length - 1;
        prevWasHeading = true;
        prevHeadingKey = match.key;
        continue;
      }
      columnMap = null;
      lazyTarget = null;
      current = match.key;
      if (!sections[current]) sections[current] = [];
      headingLines.push(match.normalized || normalized);
      if (inlineContent) sections[current].push(inlineContent);
      claimed = true;
      prevWasHeading = true;
      prevHeadingKey = match.key;
    } else if (columnMap && current !== "header") {
      routeColumnLine(line);
    } else if (current === "projects" && /\|/.test(line)) {
      // "Name — stack | link | 2023" is one project record, not columns —
      // orphan cells like "2023" would otherwise become fake entries.
      push(current, line);
      lazyTarget = current;
    } else if (current !== "header" && /\|/.test(line)
      && !new RegExp("^\\s*" + DATE_POINT_RE + "\\s*[-–—]?\\s*\\|", "i").test(line)) {
      // Interleaved columns without a declared heading row: route each
      // pipe-segment by its own signature — role/action parts signal
      // experience, degree/institution parts signal education. Lines whose
      // first segment is a date point or full range ("2011 - 2015 | Role",
      // "2015 | Program") are date-anchored entries, not column merges —
      // entry parsing owns them whole.
      const parts = String(line).split(/\s*\|\s*/).map((part) => part.trim()).filter(Boolean);
      if (parts.length >= 2 && (extractDateRange(parts[0]) || LONE_DATE_POINT_RE.test(parts[0]))) {
        lazyTarget = current;
        push(current, line);
      } else if (parts.length >= 2) {
        // The left cell may be a heading row with content glued on:
        // "EDUCATION AND O Master of Science | Electrical Engineering | 2015".
        // A "heading" for the section already open is a content word —
        // "Portfolio Site — React" inside Projects keeps "Portfolio".
        const embedded = leadingHeading(parts[0]);
        if (embedded && embedded.key !== current) {
          current = embedded.key;
          if (!sections[current]) sections[current] = [];
          headingLines.push(embedded.normalized);
          push(current, embedded.rest);
          parts.slice(1).forEach((part) => push(current, part));
          lazyTarget = current;
          claimed = true;
          prevHeadingKey = embedded.key;
        } else {
        const targets = parts.map((part, partIndex) => {
          if (partIndex === 0) return current;
          // A bare role-word cell ("Trainer") inside a skills row is a skill
          // item — only date/org evidence moves it to experience.
          const roleEvidence = ACTION_START_RE.test(part)
            || (ROLE_WORD_RE.test(part) && !isDegreeLine(part)
              && (current !== "skills" || extractDateRange(part) || /\b(?:19|20)\d{2}\b/.test(part) || ORG_WORD_RE.test(part)));
          if (roleEvidence) {
            return "experience";
          }
          if (!ROLE_WORD_RE.test(part) && (isDegreeLine(part) || INSTITUTION_RE.test(part))) {
            return "education";
          }
          if (current !== "education" && extractDateRange(part)) {
            return "experience";
          }
          return current;
        });
        // A place/date rail segment ("Gainesville, TX") belongs to the column
        // its right-side content was routed to, not to whatever came before.
        if ((isPurePlaceLine(parts[0]) || extractDateRange(parts[0])) && targets.some((target) => target !== current)) {
          targets[0] = targets.find((target) => target !== current);
        }
        parts.forEach((part, partIndex) => {
          if (targets[partIndex] !== "header") push(targets[partIndex], part);
        });
        lazyTarget = targets[targets.length - 1];
        }
      } else {
        lazyTarget = current;
        push(current, line);
      }
    } else {
      // An un-piped line inside a lazy column region continues the column
      // the right-most routed part went to ("Seattle, WA • 05/2021 - 03/2022"
      // after "High School Diploma | Hilton Worldwide - Waitress").
      push(lazyTarget || current, line);
    }
    if (!claimed) {
      prevWasHeading = false;
      prevHeadingKey = "";
    } else {
      prevWasHeading = true;
    }
  }
  return { sections, headingLines };
}

export function extractDateRange(line) {
  const match = String(line || "").match(DATE_RANGE_RE);
  if (!match) return null;
  return { start: match[1].trim(), end: match[2].trim(), text: match[0] };
}

// "Since Feb'11 with Acme" — an open-ended single date is a range to present.
const SINCE_DATE_RE = new RegExp("(?:^|\\b)(?:since|from)\\s+(" + DATE_POINT_RE + ")(?!\\s*(?:-|–|—|to\\b))", "i");
export function extractOpenDate(line) {
  const match = String(line || "").match(SINCE_DATE_RE);
  if (!match) return null;
  return { start: match[1].trim(), end: "Present", text: match[0] };
}

// Column/rail layouts frequently split a date range across two or three
// physical lines: "2017-04" / "React Developer" / "- present", or
// "2017-06 - | Role" / "2019-07 | Company". Re-join them so entry parsing sees
// one date plus the surviving content lines.
export function joinSplitDateLines(lines, kind) {
  const lone = new RegExp("^\\s*(" + DATE_POINT_RE + ")\\s*[-–—]?\\s*\\|?\\s*$", "i");
  const trailingEnd = new RegExp("^\\s*[-–—]\\s*\\|?\\s*(" + DATE_POINT_RE + ")\\b(.*)$", "i");
  const headRange = new RegExp("^\\s*(" + DATE_POINT_RE + ")\\s*[-–—]\\s*\\|\\s*(.+)$", "i");
  const tailPoint = new RegExp("^\\s*(" + DATE_POINT_RE + ")\\s*\\|\\s*(.+)$", "i");
  const output = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const next = lines[index + 1];
    const after = lines[index + 2];
    if (next) {
      // "2017-06 - | Airline Pilot" + "2019-07 | jetBlue Airways"
      const head = line.match(headRange);
      const tail = next && next.match(tailPoint);
      if (head && tail && !extractDateRange(head[2])) {
        output.push(head[1].trim() + " - " + tail[1].trim());
        output.push(head[2].trim());
        output.push(tail[2].trim());
        index += 1;
        continue;
      }
      // "2017-04" / "React Developer" / "- present"  (three-line split).
      // The trailing dash is often stripped as a bullet — a bare end point
      // also closes the range when a content line sits between the parts.
      const loneStart = line.match(lone);
      const dashLedEnd = after && after.match(trailingEnd);
      const bareEnd = dashLedEnd || (after && LONE_DATE_POINT_RE.test(after) ? [null, after.trim(), ""] : null);
      // A bare (non-dash) end must be chronological — "2015 / Program / 2013"
      // is two separate year-stamped records, not a backwards range.
      const yearOf = (point) => {
        const found = String(point || "").match(/(19|20)\d{2}/);
        return found ? Number(found[0]) : null;
      };
      const chronoOk = Boolean(dashLedEnd)
        || !yearOf(bareEnd && bareEnd[1])
        || !yearOf(loneStart && loneStart[1])
        || yearOf(bareEnd[1]) >= yearOf(loneStart[1]);
      const midIsTitle = kind ? isLikelyEntryTitle(next, kind) : (!extractDateRange(next) && !LONE_DATE_POINT_RE.test(next));
      if (loneStart && bareEnd && midIsTitle && chronoOk) {
        output.push(loneStart[1].trim() + " - " + bareEnd[1].trim());
        output.push(next);
        if (bareEnd[2].trim()) output.push(bareEnd[2].trim());
        index += 2;
        continue;
      }
      // "2013-06" / "- 2016-07"  (two-line split; bare "present" also closes
      // a rail range, but a bare year alone is left untouched).
      const end = next && (next.match(trailingEnd) || (/^(?:present|current|now)$/i.test(next.trim()) ? [null, next.trim(), ""] : null));
      if (loneStart && end) {
        output.push(loneStart[1].trim() + " - " + end[1].trim());
        if (end[2].trim()) output.push(end[2].trim());
        index += 1;
        continue;
      }
    }
    output.push(line);
  }
  return output;
}

// "City, ST", "City ST", "City, Country" tails on company/school lines are the
// entry's location, not part of the organization name. Never split a name
// that grammatically continues into the place ("University of Tampa, FL").
const TRAILING_STATE_RE = /^(.*?)[\s,/|•·-]*?([A-Z][A-Za-z'.]+(?:\s+[A-Z][A-Za-z'.]+){0,3})\s*,?\s*([A-Z]{2})$/;
const TRAILING_COUNTRY_RE = /^(.*?)[\s,/|•·-]*?([A-Z][A-Za-z'.]+(?:\s+[A-Z][A-Za-z'.]+){0,3})\s*,\s*([A-Z][A-Za-z'.]+(?:\s+[A-Z][A-Za-z'.]+){0,3})$/;
// Institution words only block a place that IS the word ("University, IL") —
// "College Park, MD" is a real city. Corporate suffixes block anywhere in the
// name ("U.A.E Exchange Co L.L.C, U.A.E." is a company, not a place).
const PLACE_BLOCK_SINGLE = /^(airport|university|college|school|institute|academy|center|centre|building|tower|plaza|suite|floor|hospital|clinic|church|temple|mosque|library|museum|stadium|arena|station|terminal|harbor|port)$/i;
const PLACE_BLOCK_ANY = /\b(inc|llc|llp|ltd|plc|pty|gmbh|sarl|co|l\.l\.[cp]|l\.t\.d|corporation|company|enterprises?|holdings?|partners?|associates?|industries|technologies|solutions|systems|services|consulting|labs|studios|ventures?|capital|global|international|worldwide|brothers|sons|group|works|media|networks?|communications|trading|logistics|motors?|pharma(?:ceuticals?)?|airlines?|airways?|hotels?|resorts?|insurance|realty|properties|construction|manufacturing|software|digital|creative|designs?|engineering|analytics|intelligence|robotics|security|financial|exchange|bank(?:ing)?|bancorp|corp\.?|incorporate[ds]?)\b/i;
const isBlockedPlace = (text) => PLACE_BLOCK_SINGLE.test(String(text || "").trim()) || PLACE_BLOCK_ANY.test(text);
// Vocabulary that can tail an org/degree line after a comma but is never a
// city ("Deloitte, Senior", "Program, MBA", "Acme, Remote").
const TRAILING_CITY_BLOCK = /^(?:senior|junior|lead|principal|staff|head|chief|intern|internship|trainee|associate|assistant|executive|manager|director|officer|founder|cofounder|co-founder|degree|diploma|bs|ms|ba|ma|mba|phd|bsc|msc|btech|mtech|gpa|cgpa|remote|hybrid|onsite|freelance|contract|part|full|time|present|current|inc|llc|ltd|corp|co|plc|gmbh)$/i;
// Corporate vocabulary that marks an organization name — used to keep the
// "name" half of a "name + description" line ("United Bank Limited with…").
const ORG_WORD_RE = /\b(inc|llc|llp|ltd|plc|pty|gmbh|sarl|co\.?|l\.l\.[cp]|corporations?|compan(?:y|ies)|enterprises?|holdings?|groups?|industries|technologies|systems|solutions|services|labs?|studios?|partners?|associates?|consulting|consultants|global|international|worldwide|ventures?|capital|bank(?:ing)?|bancorp|corp\b|financial|exchange|trading|logistics|motors?|foods?|pharma(?:ceuticals?)?|airlines?|airways?|hotels?|resorts?|media|networks?|communications|health(?:care)?|energy|insurance|realty|properties|construction|manufacturing|software|digital|creative|designs?|engineering|analytics|intelligence|robotics|security|foundation|institute|university|college|academy|school|hospital|clinic|center|centre|authority|agency|bureau|department|ministry|commission|council|federal|national|state|city|county|municipal)\b/i;
export function extractTrailingLocation(text) {
  const value = String(text || "").trim().replace(/[\s,/|•·-]+$/g, "");
  if (!value) return { text: "", location: "" };
  let match = value.match(TRAILING_STATE_RE);
  if (!match) {
    match = value.match(TRAILING_COUNTRY_RE);
    if (match && !COUNTRY_RE.test(match[3].trim())) match = null;
  }
  if (!match) {
    // "Acme Corp, Lahore" — a comma-separated bare city tail carries no state
    // or country but is still the entry's location.
    const cityTail = value.match(/^(.*?),\s*([A-Z][A-Za-z'.]{2,})$/);
    if (cityTail && cityTail[1].trim() && !isBlockedPlace(cityTail[2]) && !TRAILING_CITY_BLOCK.test(cityTail[2])
      && !/(?:^|[\s-])(?:of|for|the|at|in|on|de|di|and|&|to)$/i.test(cityTail[1].trim())) {
      return { text: cityTail[1].trim().replace(/[\s,/|•·-]+$/g, ""), location: cityTail[2] };
    }
    return { text: value, location: "" };
  }
  const remainder = match[1].trim();
  // Whole function words only — "Knewton"/"Amazon" end with "on" but aren't
  // a name that grammatically continues into the trailing place.
  if (!remainder || /(?:^|[\s-])(?:of|for|the|at|in|on|de|di|and|&|to)$/i.test(remainder)) return { text: value, location: "" };
  const city = match[2].replace(/\s+/g, " ").trim();
  const region = match[3].trim();
  if (isBlockedPlace(city) || city.length < 2) return { text: value, location: "" };
  // "…, Chicago, Illinois, US" — a capitalized comma-segment just before the
  // captured tail is the city proper, not part of the remainder. Address and
  // org vocabulary disqualifies it ("…120 Main Street, Chicago, IL" keeps
  // only the tail).
  let location = city + ", " + region;
  let remainderText = remainder.replace(/[\s,/|•·-]+$/g, "");
  const segment = remainder.match(/,\s*([A-Z][A-Za-z'.]+(?:\s+[A-Z][A-Za-z'.]+){0,2})\s*$/);
  if (segment && !isBlockedPlace(segment[1])
    && !/\d|\b(?:street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|floor|suite|ste|apt|apartment|highway|hwy|po box|box)\b\.?/i.test(segment[1])) {
    location = segment[1] + ", " + location;
    remainderText = remainder.slice(0, remainder.length - segment[0].length).replace(/[\s,/|•·-]+$/g, "");
  } else {
    // "Q Chicago, Illinois, US" — OCR icon noise replaced the comma between
    // the city and the rest. A 1-2 char noise token before the last capital
    // word plays the comma's role.
    const iconRest = remainder.replace(/[\s,/|•·-]+$/g, "")
      .match(/^[A-Za-z]{1,2}\s+([A-Z][A-Za-z'.]+(?:\s+[A-Z][A-Za-z'.]+){0,2})$/);
    if (iconRest && !isBlockedPlace(iconRest[1])) {
      location = iconRest[1] + ", " + location;
      remainderText = "";
    }
  }
  return { text: remainderText, location };
}

// A whole line that is only a place: "New York, NY", "Chicago IL", "Karachi, Pakistan".
const COUNTRY_RE = /^(?:Pakistan|India|U\.?A\.?E\.?|United (?:States|Kingdom|Arab Emirates)|U\.?S\.?A\.?|U\.?K\.?|Canada|Australia|Germany|France|Spain|Italy|Netherlands|Belgium|Switzerland|Austria|Sweden|Norway|Denmark|Finland|Ireland|Portugal|Greece|Poland|Czechia|Czech Republic|Slovakia|Hungary|Romania|Bulgaria|Croatia|Serbia|Ukraine|Russia|Turkey|Egypt|Morocco|Tunisia|Algeria|Nigeria|Kenya|Ghana|Ethiopia|South Africa|Israel|Jordan|Lebanon|Saudi Arabia|Saudi|Qatar|Kuwait|Bahrain|Oman|Iraq|Iran|Afghanistan|Bangladesh|Sri Lanka|Nepal|Malaysia|Singapore|Indonesia|Philippines|Vietnam|Thailand|Myanmar|Cambodia|Laos|China|Japan|Korea|South Korea|Hong Kong|Taiwan|Mongolia|Kazakhstan|Uzbekistan|Azerbaijan|Georgia|Armenia|Mexico|Brazil|Argentina|Chile|Colombia|Peru|Venezuela|Ecuador|Bolivia|Paraguay|Uruguay|Costa Rica|Panama|Guatemala|Honduras|El Salvador|Nicaragua|Cuba|Jamaica|Dominican Republic|Puerto Rico|New Zealand|Fiji)$/i;
const US_STATE_RE = /^(?:Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming|District of Columbia)$/i;
export function isPurePlaceLine(line) {
  const value = String(line || "").replace(/[«»®©™‹›]/g, " ").replace(/\s+/g, " ").trim();
  if (!value || value.length > 46) return false;
  // Corporate vocabulary blocks the "city" slot — "First Horizon Bank, MS" is
  // an employer with its state, never a place (same rule as the country tail).
  const cityState = value.match(/^([A-Z][A-Za-z'.]+(?:\s+[A-Z][A-Za-z'.]+){0,3})\s*,\s*[A-Z]{2}$/);
  if (cityState && !isBlockedPlace(cityState[1])) return true;
  const cityStBare = value.match(/^([A-Z][A-Za-z'.]+(?:\s+[A-Z][A-Za-z'.]+){0,2})\s+[A-Z]{2}$/);
  if (cityStBare && !isBlockedPlace(cityStBare[1])) return true;
  if (US_STATE_RE.test(value.replace(/,$/, ""))) return true;
  // Territories and districts also read as bare place lines.
  if (/^(american samoa|guam|u\.?s\.?\s*virgin islands|virgin islands|northern mariana islands|district of columbia|washington d\.?c\.?)$/i.test(value.replace(/,$/, ""))) return true;
  const country = value.match(/^([A-Z][A-Za-z'.]+(?:\s+[A-Z][A-Za-z'.]+){0,3})\s*,\s*(.+)$/);
  // "U.A.E Exchange Co L.L.C, U.A.E." is a company with its country — the
  // "city" slot carrying corporate vocabulary is not a place.
  if (country && COUNTRY_RE.test(country[2].trim()) && !isBlockedPlace(country[1])) return true;
  return false;
}

// Lines like "BravDev Technologies, Remote" / "hybrid" carry the work mode.
const WORK_MODE_RE = /^(.*?)[\s,/|•·-]*?(remote|hybrid|on[- ]site|on\s*site|freelance|contract|part[- ]time|full[- ]time)\s*$/i;
export function extractWorkMode(text) {
  const value = String(text || "").trim();
  const match = value.match(WORK_MODE_RE);
  if (!match || !match[1].trim()) return { text: value, mode: "" };
  return { text: match[1].trim().replace(/[\s,/|•·-]+$/g, ""), mode: match[2].replace(/\s+/g, "-") };
}

// A bare "2015 | Airline Career Pilot Program" attaches a lone year to content.
const YEAR_PIPE_RE = new RegExp("^\\s*((?:19|20)\\d{2}x*)\\s*\\|\\s*(.+)$", "i");
export function splitYearPrefix(line) {
  const match = String(line || "").match(YEAR_PIPE_RE);
  if (!match) return null;
  return { year: match[1].trim(), rest: match[2].trim() };
}

export function extractLabeledValue(source, labels) {
  for (const label of labels) {
    const expression = new RegExp("(?:^|\\n)\\s*" + label + "\\s*[:：–—-]\\s*([^\\n]+)", "i");
    const match = String(source || "").match(expression);
    if (match?.[1]) return match[1].trim().replace(/[|•·]+$/, "").trim();
  }
  return "";
}

export function splitOutsideParentheses(value, separators = /[,;|•·•]+/) {
  const source = String(value || "");
  const output = [];
  let current = "";
  let depth = 0;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (char === "(" || char === "[" || char === "{") depth += 1;
    else if (char === ")" || char === "]" || char === "}") depth = Math.max(0, depth - 1);
    if (depth === 0 && separators.test(char)) {
      if (current.trim()) output.push(current.trim());
      current = "";
    } else current += char;
  }
  if (current.trim()) output.push(current.trim());
  return output;
}

// Human languages are never skills — a skills-section cell that is only a
// language name (optionally with a proficiency level or rating) is routed to
// the Languages section instead. Technical skills are untouched: "Python",
// "Java", "C++" are not in the language set and stay in Skills.
const LANGUAGE_NAMES = "(?:english|urdu|hindi|french|german|spanish|arabic|chinese|mandarin|cantonese|japanese|korean|russian|portuguese|italian|dutch|turkish|persian|farsi|bengali|punjabi|tamil|telugu|marathi|gujarati|kannada|malayalam|sindhi|pashto|balochi|saraiki|swahili|vietnamese|thai|indonesian|malay|tagalog|filipino|polish|ukrainian|czech|slovak|hungarian|romanian|bulgarian|greek|hebrew|swedish|norwegian|danish|finnish|icelandic|irish|welsh|catalan|basque|galician|serbian|croatian|bosnian|albanian|macedonian|slovenian|estonian|latvian|lithuanian|georgian|armenian|azerbaijani|kazakh|uzbek|turkmen|kyrgyz|tajik|mongolian|nepali|sinhala|sinhalese|burmese|khmer|lao|laotian|amharic|somali|yoruba|igbo|hausa|zulu|xhosa|afrikaans|twi|oromo|tigrinya|kurdish|dari|odia|assamese|maithili|haitian creole|creole)";
const LANGUAGE_PROFICIENCY = "(?:native(?:\\s*speaker)?|mother\\s*tongue|bilingual|fluent(?:\\s*speaker)?|professional(?:\\s*working)?(?:\\s*proficiency)?|full\\s*professional|intermediate|upper[-\\s]*intermediate|lower[-\\s]*intermediate|advanced|basic|elementary|beginner|conversational|limited\\s*working|proficient|working\\s*proficiency|spoken|written|good|fair|excellent|cefr\\s*[a-c][12]|[a-c][12]|ilr\\s*\\d+|level\\s*\\d+|\\d+\\s*/\\s*\\d+|[●○◯★☆]{2,})";
// "English", "Urdu — Fluent", "German (B2)", "French: Professional",
// "English & Urdu" — the whole item is language names plus at most a level.
const LANGUAGE_ENTRY_RE = new RegExp(
  "^(?:" + LANGUAGE_NAMES + ")(?:\\s*(?:,|&|and|/)\\s*(?:" + LANGUAGE_NAMES + "))*"
  + "(?:\\s*language)?"
  + "(?:\\s*[-–—:/|·•]\\s*\\(?\\s*" + LANGUAGE_PROFICIENCY + "\\)?\\s*|\\s+\\(?\\s*" + LANGUAGE_PROFICIENCY + "\\)?\\s*|\\s+[●○◯★☆]{2,})?$",
  "i"
);
export function isLanguageEntry(value) {
  const clean = String(value || "").trim();
  return clean.length > 1 && LANGUAGE_ENTRY_RE.test(clean);
}

function collectSkillItems(lines) {
  const skillLabelWord = "(?:programming(?:\\s*languages?)?|languages?|frameworks?|libraries|tools?|platforms?|databases?|cloud|technologies|technical skills|soft skills|hard skills|core competencies|methodologies|other skills?|core|back\\s*end|front\\s*end|full\\s*stack|data|analytics|delivery|devops|mobile|web|design|development|engineering|management|science|general|additional|also|extras?|other|strengths|specialties|specialities|skills?|competencies|expertise|areas of expertise|professional|technical|infrastructure|security|testing)";
  // Category labels may be &-joined or space-joined compounds:
  // "Frontend & Mobile:", "Databases & Cloud:", "Web Development:".
  const categoryPrefix = new RegExp("^" + skillLabelWord + "(?:\\s*[&/+]?\\s*" + skillLabelWord + ")*\\s*[:：-]\\s*", "i");
  // A lone group label ("Languages", "Tools & Platforms") carries no skill
  // itself — compounds here need an explicit joiner, so a standalone
  // "Data Science" or "Web Design" skill item is never swallowed.
  const groupLabel = new RegExp("^" + skillLabelWord + "(?:\\s*[&/+]\\s*" + skillLabelWord + ")*\\s*[:：-]?\\s*$", "i");
  // Competency sentences are prose, not skill tokens.
  const prose = /^(?:awareness|knowledge|experience|hands[- ]on|proven|fluent|native|intermediate|elementary|conversational|bilingual|basic|strong|ability|skilled|proficient|expertise|familiar|working knowledge|in[- ]depth|extensive|solid|excellent|good|deep|advanced|comprehensive|thorough|developed|demonstrated|proactively|liaising|sharing)\b/i;
  // Join lines whose parentheses were left open by a wrapped bullet:
  // "React fundamentals (JSX." + "Virtual DOM, Native, Node js)".
  const joined = [];
  (lines || []).forEach((line) => {
    const value = String(line || "").trim();
    if (joined.length) {
      const prev = joined[joined.length - 1];
      const opens = (prev.match(/\(/g) || []).length;
      const closes = (prev.match(/\)/g) || []).length;
      if (opens > closes) {
        joined[joined.length - 1] = prev + " " + value;
        return;
      }
    }
    joined.push(value);
  });
  // A skill row separated by spaces instead of delimiters ("React.js
  // Next.js TypeScript") — re-split when no token reads as a prose
  // function word. "strong communication and teamwork" never splits.
  const PROSE_TOKEN_RE = /^(?:and|the|of|for|with|to|in|on|at|by|or|a|an|is|are|was|were|be|been|has|have|had|using|via|into|from|over|under|per|vs|versus|etc|as|so|such|like|than|then|that|this|these|those|it|its|we|our|you|your|they|their|he|she|his|her|them|us|me|i|my|but|not|no|all|any|some|each|every|both|either|neither|more|most|less|least|very|too|also|just|only|even|still|yet|already|always|never|often|about|between|among|within|without|during|before|after|while|when|where|why|how|what|which|who|if|unless|until|though|because|since|despite|through|across|around|behind|beyond|near|off|out|up|down|here|there|now|today|soon|later|ago)\.?$/i;
  // Lowercase tool/domain words are name-shaped tokens too — without this
  // list "python java react" would fail the capitalized-shape check.
  const SKILL_LOWER_RE = /^(?:frontend|backend|fullstack|full-stack|devops|web|mobile|api|apis|rest|graphql|sql|nosql|orm|ui|ux|css|html|xml|json|yaml|yml|bash|zsh|sh|vim|git|svn|linux|unix|ios|android|macos|windows|jquery|nodejs|nextjs|reactjs|vuejs|tailwind|bootstrap|webpack|vite|npm|yarn|pnpm|docker|kubernetes|k8s|aws|azure|gcp|firebase|supabase|vercel|netlify|heroku|mongodb|postgresql|mysql|sqlite|redis|elasticsearch|kafka|rabbitmq|grpc|oauth|jwt|saml|sso|seo|sem|cms|crm|erp|saas|paas|iaas|etl|ci|cd|tdd|bdd|mvc|mvvm|agile|scrum|kanban|jira|confluence|figma|sketch|zeplin|photoshop|illustrator|premiere|blender|unity|unreal|autocad|matlab|opencv|tensorflow|pytorch|keras|sklearn|pandas|numpy|scipy|matplotlib|seaborn|tableau|powerbi|excel|vba|sap|salesforce|shopify|wordpress|webflow|drupal|magento|woocommerce|strapi|python|java|javascript|typescript|rust|golang|ruby|php|perl|swift|kotlin|scala|clojure|haskell|erlang|elixir|dart|lua|julia|powershell|react|vue|angular|svelte|next|nuxt|express|django|flask|laravel|spring|rails|fastapi|node|deno|bun|redux|zustand|mobx|gatsby|astro|remix|three|d3|chart|highcharts|leaflet|mapbox|stripe|paypal|razorpay|twilio|sendgrid|mailchimp|cloudinary|algolia|prisma|sequelize|mongoose|typeorm|drizzle|supabase|trpc|axios|lodash|moment|dayjs|webpack|babel|eslint|prettier|jest|vitest|mocha|cypress|playwright|selenium|puppeteer|storybook|husky|nginx|apache|postman|swagger|openapi|grpc|websocket|socketio|pwa|spa|ssr|ssg|isr|csr)$/i;
  // Multi-word products/subjects survive the space split as one skill.
  const SKILL_COMPOUND_RE = /\b(google play console|app store connect|play store|app store|google play|google cloud|google analytics|google ads|google workspace|google maps|google sheets|google docs|visual studio code|visual studio|android studio|machine learning|deep learning|big data|data science|data analysis|data engineering|data structures|web development|mobile development|front end|back end|full stack|object oriented|test driven|version control|problem solving|time management|project management|power bi|ms office|ms word|ms excel|ms powerpoint|rest apis?|graphql api|open ai|hugging face|natural language processing|computer vision|cloud computing|unit testing|integration testing|user experience|user interface|responsive design|network security|information security|operating systems|distributed systems|design patterns|quality assurance|business analysis|digital marketing|social media|search engine optimization|adobe photoshop|adobe illustrator|adobe premiere|adobe xd|final cut|new relic|sap abap|ms dynamics|speech recognition|reinforcement learning|transfer learning|feature engineering|exploratory data analysis|continuous integration|continuous deployment|ci cd|api gateway|load balanc(?:er|ing)|reverse proxy|single sign[- ]on|role based|event driven|domain driven|test automation|regression testing|performance testing|penetration testing|threat modeling|incident response|disaster recovery|high availability|fault tolerance|edge computing|server side|client side|state management|content management|customer relationship|supply chain|human resources|public relations|market research|financial analysis|risk management|business development|account management|technical support|customer service|sales support|data entry|data mining|data warehousing|data modeling|data visualization|predictive modeling|statistical analysis|a\/b testing|growth hacking|email marketing|content marketing|brand management|product management|product development|agile methodologies|scrum master|sprint planning|code review|pair programming|mob programming|design sprints?|user research|usability testing|wireframing|prototyping|information architecture|interaction design|visual design|motion graphics|graphic design|ui\/ux|ux research|design systems?|design thinking|lean startup|business intelligence|etl pipelines?|data pipelines?|real time|batch processing|stream processing|message queues?|service oriented|micro frontends?|design tokens?|component libraries|style guides?|accessibility standards?|web standards?|browser compatibility|cross browser|mobile first|responsive web|progressive enhancement|graceful degradation|site reliability|platform engineering|infrastructure as code|configuration management|secrets management|identity management|access control|threat detection|vulnerability assessment|security auditing|compliance management|governance frameworks?|it service|help desk|technical documentation|knowledge management|change management|release management|vendor management|stakeholder management|requirements gathering|use cases?|user stories|acceptance criteria|backlog grooming|roadmap planning|competitive analysis|market positioning|pricing strategy|revenue modeling|financial modeling|budget forecasting|cost optimization|resource allocation|capacity planning|performance tuning|memory management|cache optimization|query optimization|index tuning|schema design|database design|normalization|denormalization|data migration|legacy systems?|system integration|middleware development|enterprise architecture|solution architecture|technical architecture|cloud architecture|security architecture|network architecture|application architecture)\b/gi;
  const items = [];
  joined.forEach((line) => {
    if (groupLabel.test(line)) return;
    const value = line.replace(categoryPrefix, "").trim();
    splitOutsideParentheses(value).forEach((item) => {
      let clean = item.replace(/^[•●▪◦‣*·\-–—~»›▸‹.'‘’“”"«»[\]{_]+\s*/, "")
        .replace(/\s+[\d©®™*•●○◯★☆◦‣_]+$/, "").trim();
      const rowTokens = clean.split(/\s+/).filter(Boolean);
      const proseHit = rowTokens.some((token) => PROSE_TOKEN_RE.test(token.replace(/[(),;:.]+$/, "")));
      const allSkillShaped = rowTokens.every((token) =>
        /^[A-Z0-9(+#]/.test(token) || SKILL_LOWER_RE.test(token) || /[/.+#]/.test(token));
      // For 3–8 word rows require real tool evidence — most tokens carry a
      // punctuated tool form, an acronym, or a known tool word — so
      // "Python Dart Redux Tailwind" splits but "High Performance
      // Computing" and "Managing Multiple Scrum Teams" stay whole.
      const toolish = rowTokens.filter((token) =>
        SKILL_LOWER_RE.test(token) || /[/.+#]/.test(token) || /^[A-Z]{2,6}\d*$/.test(token));
      const toolRow = allSkillShaped && toolish.length / rowTokens.length >= 0.6;
      if (rowTokens.length >= 3 && !proseHit && (rowTokens.length > 8 || toolRow)) {
        // Multi-word products would be shredded by a space split ("Google
        // Play Console", "Visual Studio Code") — protect them behind a
        // sentinel so each survives as one skill.
        const protectedRow = clean.replace(SKILL_COMPOUND_RE, (match) => match.replace(/\s/g, ""));
        const spaceItems = splitOutsideParentheses(protectedRow, /\s+/).map((token) => token.replace(//g, " "));
        if (spaceItems.length > 1) {
          spaceItems.forEach((sub) => {
            const subClean = sub.replace(/^[•●▪◦‣*·\-–—~»›▸‹.'‘’“”"«»[\]{_]+\s*/, "").trim();
            if (!subClean) return;
            // A bare "(X, Y)" qualifier belongs to the tool before it —
            // "Firebase (Auth, Firestore, Cloud Functions)".
            if (/^\(.*\)$/.test(subClean) && items.length) {
              items[items.length - 1] += " " + subClean;
              return;
            }
            if (subClean.length < 72) items.push(subClean);
          });
          return;
        }
      }
      const words = clean.split(/\s+/).filter(Boolean).length;
      // Pronoun-led or period-terminated multi-word items are sentences, not
      // skill tokens ("We believe in continuous learning and growth.").
      const sentence = /^(?:we|i|our|the|this|these|my|they|he|she|it)\s/i.test(clean) || (words >= 4 && /[.!?]$/.test(clean));
      if (!clean || words > 8 || prose.test(clean) || sentence) return;
      // Rating glyphs/bars without letters: "00000", "●●●○○", "★★★★".
      if (!/[a-zA-Z]/.test(clean)) return;
      // A "|" surviving inside an item came from an unbalanced bracket
      // swallowing later cells — junk-glued text, not a skill.
      if (/\|/.test(clean)) return;
      // OCR'd section content that leaked under a skills heading: date ranges,
      // job/compound separators, place names, institution lines, fragment
      // leads and action-verb sentences are never skill tokens.
      if (DATE_RANGE_RE.test(clean) || /\d{1,2}\/\d{4}|\b(?:19|20)\d{2}\b/.test(clean)) return;
      if (/^(?:and|or|for|to|in|of|at|by|with)\s/i.test(clean)) return;
      if (/^[a-z]{3,}ed\b/.test(clean)) return;
      if (/\b(?:university|college|institute|school|academy|inc\.?|llc|corp\.?|company|ltd\.?|technologies)\b/i.test(clean)) return;
      if (isPurePlaceLine(clean)) return;
      if (SECTION_PATTERNS.some(([, pattern]) => pattern.test(clean))) return;
      if ((clean.length > 1 || /^(c|r)$/i.test(clean)) && clean.length < 72 && !/^skills?$/i.test(clean)) items.push(clean);
    });
  });
  return items;
}

function dedupeItems(items) {
  return Array.from(new Map((items || []).map((item) => [item.toLowerCase(), item])).values());
}

export function extractSkillItems(lines) {
  // Human languages are never skills — cells like "Urdu — Fluent" are routed
  // to Languages; "Languages: Python, Java" still means programming skills.
  return dedupeItems(collectSkillItems(lines).filter((item) => !isLanguageEntry(item))).slice(0, 60);
}

// Language-shaped cells found under a skills heading are recovered so they
// can be merged into the Languages section instead of silently dropped.
export function extractSkillLanguageItems(lines) {
  return dedupeItems(collectSkillItems(lines).filter(isLanguageEntry)).slice(0, 12);
}

// Link-label chrome — the anchor words of hyperlink groups in exported CVs
// ("GitHub", "Google Play", "Live", "App Store"). A line or trailing
// sentence made only of these is print residue, not content.
const LINK_LABEL_TOKENS = new Set(("github gitlab bitbucket google play store app apple live demo site website link links url video apk ios android web repo repository source docs documentation npm pypi chrome extension hosted deployed deployment download portfolio case study try it view open click here prod production pages vercel netlify heroku firebase codepen codesandbox figma youtube vimeo and the it its playstore appstore app-store play-store googleplay chrome-web-store campaign fundraiser research paper survey article blog publication press media gallery design designs mockup wireframe prototype landing hugo medium substack behance dribbble notion pdf slides presentation deck podcast").split(" "));
function isAllLinkLabels(text) {
  const tokens = String(text || "").replace(/[()[\]{}]/g, " ").split(/[\s,+|/&•·]+/).filter(Boolean);
  return tokens.length > 0 && tokens.every((token) => LINK_LABEL_TOKENS.has(token.toLowerCase().replace(/[.,;:!?]+$/, "")));
}
// True hyperlink anchors — a name made only of these is residue, but
// web-generic nouns ("site", "app", "store") are excluded because real
// project names legitimately contain them.
const ANCHOR_LABEL_TOKENS = new Set(("github gitlab bitbucket live demo website link links url video apk repo repository source docs documentation npm pypi hosted deployed deployment download codepen codesandbox youtube vimeo vercel netlify heroku portfolio").split(" "));
function isAllAnchorLabels(text) {
  const tokens = String(text || "").replace(/[()[\]{}]/g, " ").split(/[\s,+|/&•·]+/).filter(Boolean);
  return tokens.length > 0 && tokens.every((token) => ANCHOR_LABEL_TOKENS.has(token.toLowerCase().replace(/[.,;:!?]+$/, "")));
}
const URL_ANY_SRC = "https?:\\/\\/[^\\s|,;)]+|(?:www\\.)?(?:github|gitlab)\\.com\\/[^\\s|,)]+|www\\.[a-z0-9][a-z0-9.-]*\\.[a-z]{2,}(?:\\/[^\\s|,),;]*)?";
const URL_ANY_RE = new RegExp(URL_ANY_SRC, "gi");
// Clause punctuation glued to a URL tail ("https://x.com:") is not part of
// the link — split it off so "Name url: description" still parses.
function splitUrlPunct(raw) {
  const url = String(raw || "").replace(/[,;:.!?\]}>'"»›]+$/, "");
  return { url, tail: String(raw || "").slice(url.length) };
}
const isLinkLabelTok = (token) => LINK_LABEL_TOKENS.has(token.toLowerCase().replace(/[.,;:!?]+$/, ""));
const isAnchorLabelTok = (token) => ANCHOR_LABEL_TOKENS.has(token.toLowerCase().replace(/[.,;:!?]+$/, ""));
// Pair each URL span (ordered [{index, length}] into `text`) with an adjacent
// anchor-label run — a trailing run wins ("…/repo GitHub"), else a leading
// one ("GitHub https://x"). A run must contain a strong anchor token (the
// ANCHOR set) so glue words alone ("the", "and") never become labels, and
// real text ("… SafeApp", a project name) stays out of labels entirely.
// Consumed label runs report labelStart/labelEnd so callers can blank them
// out of the surviving text — labels belong to links, not to names.
function pairLinkLabels(text, spans) {
  return spans.map((span, i) => {
    const { url } = splitUrlPunct(text.slice(span.index, span.index + span.length));
    // Forward run — consecutive label tokens after the URL.
    let cursor = span.index + span.length + (text.slice(span.index + span.length).match(/^\s*/) || [""])[0].length;
    const limit = Math.min(text.length, cursor + 80);
    const run = [];
    while (cursor < limit) {
      const m = text.slice(cursor).match(/^\S+/);
      if (!m || !isLinkLabelTok(m[0])) break;
      run.push({ tok: m[0], start: cursor, end: cursor + m[0].length });
      cursor += m[0].length + (text.slice(cursor + m[0].length).match(/^\s*/) || [""])[0].length;
    }
    if (run.some((t) => isAnchorLabelTok(t.tok))) {
      let kept = run;
      // A run flush against the next URL is partly that URL's lead anchor —
      // "…app Live App Store https://y" labels this link "Live" and leaves
      // "App Store" beside the link it names.
      const next = spans[i + 1];
      if (next != null && /^\s*$/.test(text.slice(run[run.length - 1].end, next.index))) {
        const firstStrong = run.findIndex((t) => isAnchorLabelTok(t.tok));
        kept = run.slice(0, firstStrong + 1);
      }
      return { url, label: kept.map((t) => t.tok).join(" "), labelStart: kept[0].start, labelEnd: kept[kept.length - 1].end };
    }
    // Backward lead walk — consecutive label tokens before the URL.
    const beforeRaw = text.slice(0, span.index);
    let end = beforeRaw.length - (beforeRaw.match(/\s*$/) || [""])[0].length;
    const lead = [];
    while (end > Math.max(0, beforeRaw.length - 90) && lead.length < 8) {
      const m = beforeRaw.slice(0, end).match(/\S+$/);
      if (!m || !isLinkLabelTok(m[0])) break;
      const start = end - m[0].length;
      lead.unshift({ tok: m[0], start, end });
      end = start - (beforeRaw.slice(0, start).match(/\s*$/) || [""])[0].length;
    }
    if (lead.some((t) => isAnchorLabelTok(t.tok))) {
      return { url, label: lead.map((t) => t.tok).join(" "), labelStart: lead[0].start, labelEnd: lead[lead.length - 1].end };
    }
    return { url, label: "" };
  });
}

// "( https://x Label )" groups carry a URL plus its anchor label — pull the
// URLs into links and drop the label parens. Bare label parens naming a
// link on the same line are chrome too; real parens like "(PGE)" survive.
// Returns links as {url, label} in source order — label "" falls back to
// autoLinkLabel later. Paren-held URLs are marked in place (\u0000n\u0000) so
// they interleave correctly with bare URLs in the emitted order.
function extractLineLinks(text) {
  const parenLinks = [];
  let rest = String(text || "");
  // A paren may follow its anchor ("GitHub (https://x)") — an all-label run
  // immediately before it is that link's label and leaves the text with the
  // paren; a non-label run ("SafeApp (https://x)") is the project name and
  // stays. A label-only paren after a URL is that URL's label — unwrap it so
  // the label run pairs to the URL in the bare pass ("…/demo ( Live Demo )").
  rest = rest.replace(/((?:[\w+.-]+\s+){0,4})\(([^()]*)\)/g, (whole, lead, inner, offset) => {
    const innerUrls = [];
    const labelText = inner
      .replace(URL_ANY_RE, (raw) => { innerUrls.push(splitUrlPunct(raw).url); return " "; })
      .replace(/[|,;•·]+/g, " ").replace(/\s+/g, " ").trim();
    if (innerUrls.length) {
      // The label may sit inside the paren ("( url GitHub )") or be a label
      // run at the lead's tail ("repo GitHub (url)" — the URL residue word
      // keeps the URL whole, only the label tail is consumed).
      let label = labelText;
      let keptLead = lead || "";
      if (!label) {
        const leadTokens = String(lead || "").trim().split(/\s+/).filter(Boolean);
        const run = [];
        let i = leadTokens.length;
        while (i > 0 && isLinkLabelTok(leadTokens[i - 1])) { run.unshift(leadTokens[i - 1]); i--; }
        if (run.some(isAnchorLabelTok)) {
          label = run.join(" ");
          keptLead = leadTokens.slice(0, i).join(" ");
          if (keptLead) keptLead += " ";
        }
      }
      const start = parenLinks.length;
      // One label anchors every URL the paren holds.
      innerUrls.forEach((url, i) => parenLinks.push({ url, label: i === 0 ? label : "" }));
      const marks = innerUrls.map((_, i) => `\u0000${start + i}\u0000`).join(" ");
      return keptLead + marks + " ";
    }
    if (isAllLinkLabels(inner)) {
      // A label-only paren right after a URL is that URL's label — unwrap so
      // the label run pairs in the bare pass; elsewhere it is chrome.
      const urlBefore = new RegExp("(?:" + URL_ANY_SRC + ")\\s*$", "i").test(rest.slice(0, offset) + lead);
      return urlBefore ? lead + inner.trim() + " " : lead + " ";
    }
    return whole;
  });
  const spans = [];
  const order = [];
  const markerOrUrl = new RegExp("\\u0000(\\d+)\\u0000|" + URL_ANY_SRC, "gi");
  rest.replace(markerOrUrl, (raw, idx, ...args) => {
    if (idx !== undefined) order.push({ paren: +idx });
    else {
      order.push({ bare: spans.length });
      spans.push({ index: args[args.length - 2], length: splitUrlPunct(raw).url.length });
    }
    return raw;
  });
  const bare = pairLinkLabels(rest, spans);
  // Blank URLs, markers and consumed label runs out of the surviving text.
  const ranges = [];
  spans.forEach((s) => ranges.push([s.index, s.index + s.length]));
  bare.forEach((b) => { if (b.labelStart != null) ranges.push([b.labelStart, b.labelEnd]); });
  ranges.sort((a, b) => a[0] - b[0]);
  let stripped = "";
  let pos = 0;
  ranges.forEach(([s, e]) => { stripped += rest.slice(pos, s) + " "; pos = e; });
  rest = (stripped + rest.slice(pos)).replace(/\u0000\d+\u0000/g, " ");
  const links = order.map((entry) => (entry.paren !== undefined ? parenLinks[entry.paren] : bare[entry.bare]));
  return { links, text: rest.replace(/\s+/g, " ").replace(/\s+([,;:.!?])/g, "$1").trim() };
}
// A sentence at the end of a description made only of link labels
// ("… shipped. GitHub Google Play App Store") is the anchor residue of the
// URLs already captured — strip it, keep real prose untouched.
function stripTrailingLinkLabels(text) {
  let out = String(text || "");
  for (;;) {
    const match = out.match(/^(.*?)([.!?:;|•·]\s*)([^.!?:;|•·]+)$/);
    if (!match) break;
    const tail = match[3].trim();
    if (!tail || !isAllLinkLabels(tail)) break;
    out = (match[1] + match[2]).trim();
    if (!match[1].trim()) { out = ""; break; }
  }
  return out;
}
function safeHostname(url) {
  try {
    const raw = String(url || "");
    return new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw).hostname.replace(/^www\./, "");
  } catch { return ""; }
}


function parseSimpleList(lines, splitInline = false, limit = 30) {
  const output = [];
  (lines || []).forEach((rawLine) => {
    const line = String(rawLine || "").replace(/^[•●▪◦‣*·\-–—~»›▸‹]+\s*/, "").trim();
    if (!line) return;
    const parts = splitInline ? splitOutsideParentheses(line, /[,;|•·]+/) : [line];
    parts.forEach((part) => {
      const clean = part.trim().replace(/^[•●▪◦‣*·\-–—~»›▸‹]+\s*/, "");
      if (clean && !output.some((item) => item.toLowerCase() === clean.toLowerCase())) output.push(clean);
    });
  });
  return output.slice(0, limit);
}

function isLikelyEntryTitle(line, kind) {
  const value = String(line || "").replace(/^[•●▪◦‣*·]\s*/, "").trim();
  if (value.length < 3 || value.length > 115 || ACTION_START_RE.test(value)) return false;
  // Degree abbreviations legitimately end with periods ("M.S.", "Ph.D.").
  if (/[.!?]$/.test(value) && !(kind === "education" && isDegreeLine(value))) return false;
  if (/@|https?:\/\//i.test(value)) return false;
  if (extractDateRange(value)) return false;
  if (kind === "education") {
    if (/\bm\.?s\.?\s+(office|word|excel|powerpoint|outlook|project|visio|access|sql|teams?|paint|dos|windows)\b/i.test(value)) return false;
    return isDegreeLine(value) || (INSTITUTION_RE.test(value) && value.length < 95);
  }
  if (kind === "project") {
    const words = value.split(/\s+/).filter(Boolean).length;
    if (words > 9 || /[,;:]$/.test(value)) return false;
    // "CLIENT" — a lone all-caps label, not a project name.
    if (/^[A-Z]{4,}$/.test(value)) return false;
    // "Cobertura. Junit" — a mid-sentence fragment is not a name.
    if (/\.\s+[A-Z]/.test(value)) return false;
    // "TATA CONSULTANCY SERVICES City, STATE" — an org+place line is the
    // project's employer rail, not its name.
    if (/,\s*(?:[A-Z]{2}|STATE|ST|CITY|COUNTRY)\s*$/i.test(value)) return false;
    // "CLIENT: Cognizant Technology Solutions" — a field label prefixing an
    // employer or stack is project metadata, not a name.
    if (/^(?:client|company|employer|organization|organisation|technolog(?:y|ies)|tech\s*stack|stack|tools?|role|duration|team|environment)\s*[:：]/i.test(value)) return false;
    // A wrapped description line is not a name — real project names start
    // with a capital or digit and never with a past-tense work verb.
    if (/^[a-z(]/.test(value)) return false;
    if (/^(?:built|developed|created|designed|implemented|used|using|incorporated|utilized|adopted|leveraged|employed|delivered|worked|helped|assisted|led|managed|collaborated)\b/i.test(value)) return false;
    // Lowercase prose connectors mark a wrapped description, not a title:
    // "Personal site with blog engine" vs the name "Portfolio Site".
    if (/ (?:with|using|via|that|which|featuring|including|while|where|because|for|of|on|in|to|at|from|by|into|or|a|an|the|and|as|is|are|was|were|be|been|has|have|had) /.test(value)) return false;
    // A line made only of link ANCHOR words ("GitHub Live", "Repo Demo") is
    // print residue of hyperlinks, never a project name. The strict anchor
    // set excludes web-generic nouns so real names like "Portfolio Site"
    // and "App Store Clone" survive.
    if (isAllAnchorLabels(value)) return false;
    return value.length <= 100 && !/^https?:\/\//i.test(value);
  }
  const words = value.split(/\s+/).filter(Boolean).length;
  // "Department Of Defense - Adjunct Faculty, School of X" — an org-role
  // record header can legitimately exceed the word cap. A short
  // capitalized left segment plus role vocabulary on the right still
  // makes it a title; a duty led by a verb or containing scale numbers
  // ("Led 15+ engineers - building…") does not.
  const sepMatch = value.match(/\s+[-–—|]\s+/);
  if (words > 9 && sepMatch && sepMatch.index > 0) {
    const left = value.slice(0, sepMatch.index);
    const right = value.slice(sepMatch.index + sepMatch[0].length);
    const leftOk = left.split(/\s+/).length <= 8 && /^[A-Z]/.test(left)
      && !ACTION_START_RE.test(left) && !THIRD_PERSON_START_RE.test(left)
      && !isPurePlaceLine(left) && !extractDateRange(left) && !/\d{2,}/.test(left);
    const rightRole = ROLE_WORD_RE.test(right.split(/\s+/).slice(0, 5).join(" "));
    if (leftOk && (ROLE_WORD_RE.test(left) || rightRole)) return true;
  }
  // Job titles are short and capitalized. A "title" longer than ~9 words,
  // ending on a function word, or starting lowercase ("rocessed sales…" —
  // an OCR-clipped bullet) is a wrapped responsibility, not a new entry.
  // "as per" / "as part of" phrasing marks a duty description, not a role.
  if (words > 9 || /^[a-z]/.test(value) || /\b(?:and|or|of|the|to|in|for|with|under|on|at|as|by|are|is)\.?$/i.test(value)
    || /\bas\s+(?:per\b|part\s+of\b|a\s+part\s+of\b)/i.test(value)) return false;
  // A long "title" containing a preposition+article run or a duty-gerund pair
  // is a responsibility sentence ("Perform operational support and analysis
  // for an assigned area", "Seek new work by marketing and giving
  // presentations"), not a job title.
  if (words >= 7 && /\b(?:and|or|with|for|by|to|in|of|as|at)\s+(?:a|an|the|their|our|your|its|his|her)\b|\band\s+(?:giving|doing|making|taking|using|driving|working|leading|managing|building|creating)\b/i.test(value)) return false;
  // "Management Software (EPDMS)" — a named tool with an acronym tail and
  // no role vocabulary is skills-list content, not a job title ("product"
  // alone does not rescue it — that word also names software).
  if (/\([A-Za-z.]{2,}\)\s*$/.test(value) && !ROLE_WORD_RE.test(value.replace(/\bproducts?\b/gi, ""))) return false;
  return ROLE_WORD_RE.test(value) || /\s+at\s+/i.test(value) || /\s+\|\s+/.test(value);
}

function splitRoleAndOrganization(value) {
  const text = String(value || "").trim().replace(/^[|·•–—\s]+|[|·•–—,/\s]+$/g, "").trim();
  // "Los Angeles, CA // Director of Data Science" — rail layouts join the
  // location and the role with a double slash; the place is not the title.
  const slashParts = text.split(/\s*\/\/\s*/).map((part) => part.trim()).filter(Boolean);
  if (slashParts.length === 2 && (isPurePlaceLine(slashParts[0]) || isPurePlaceLine(slashParts[1]))) {
    const place = isPurePlaceLine(slashParts[0]) ? slashParts[0] : slashParts[1];
    const rest = slashParts[0] === place ? slashParts[1] : slashParts[0];
    return { title: rest, organization: place, extras: [] };
  }
  // Separator split that respects parentheses — "(Project - Based)" is part
  // of the title, not a title/org boundary.
  const explicitParts = [];
  {
    let depth = 0;
    let buffer = "";
    for (let index = 0; index < text.length; index += 1) {
      const ch = text[index];
      const separator = depth === 0 && text.slice(index).match(/^\s+[|·•/]\s+|^\s+[–—-]\s+/);
      if (separator) {
        if (buffer.trim()) explicitParts.push(buffer.trim());
        buffer = "";
        index += separator[0].length - 1;
        continue;
      }
      if (ch === "(" || ch === "[") depth += 1;
      else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
      buffer += ch;
    }
    if (buffer.trim()) explicitParts.push(buffer.trim());
  }
  // A dash-separated pair of role words is one compound title
  // ("Airline Pilot - First Officer"), not "Role - Company".
  if (explicitParts.length >= 2 && !(explicitParts.length === 2 && ROLE_WORD_RE.test(explicitParts[0]) && ROLE_WORD_RE.test(explicitParts[1]))) {
    return { title: explicitParts[0], organization: explicitParts[1], extras: explicitParts.slice(2) };
  }
  const spacedParts = text.split(/\s{2,}/).map((part) => part.trim()).filter(Boolean);
  if (spacedParts.length >= 2) return { title: spacedParts[0], organization: spacedParts[1], extras: spacedParts.slice(2) };
  // "Acme Corp, Karachi as Senior QA Manager" — company first, role after "as".
  // "with Info System, Bangalore as Senior QA Manager" drops the preposition.
  const stripPrep = (org) => String(org || "").replace(/^(?:with|at|for|of|in|from|since|commenced\s+career\s+(?:from\s+)?|the)\s+/i, "").trim();
  const asMatch = text.match(/^(.+?)\s+as\s+(.+)$/i);
  if (asMatch && ROLE_WORD_RE.test(asMatch[2])) return { title: asMatch[2].trim(), organization: stripPrep(asMatch[1]), extras: [] };
  const atMatch = text.match(/^(.+?)\s+at\s+(.+)$/i);
  if (atMatch) return { title: atMatch[1].trim(), organization: stripPrep(atMatch[2]), extras: [] };
  const commaParts = text.split(/,\s*/).map((part) => part.trim()).filter(Boolean);
  if (commaParts.length >= 2 && ROLE_WORD_RE.test(commaParts[0])) {
    return { title: commaParts[0], organization: commaParts.slice(1).join(", "), extras: [] };
  }
  return { title: text, organization: "", extras: [] };
}

function parseEntryBlocks(lines, kind) {
  const clean = joinSplitDateLines(
    (lines || []).map((line) => String(line || "").trim()).filter(Boolean),
    kind
  );
  if (!clean.length) return [];
  const groups = [];
  let current = [];
  const hasDate = () => current.some((item) => item && typeof item === "object" && item.type === "date");
  const currentText = () => current.filter((item) => typeof item === "string");
  const currentHasTitle = () => currentText().some((line) => isLikelyEntryTitle(line, kind));
  const flush = () => {
    if (current.length) groups.push(current);
    current = [];
  };

  clean.forEach((rawLine, lineIndex) => {
    // Rail bleed: a wrapped section heading donates its second word to the
    // next line — "EDUCATION AND | Master…" then "TRAINING | Carnegie
    // Mellon University". The leading heading word + pipe is not content.
    let line = String(rawLine || "").replace(/^(?:education|training|employment|experience|work history|skills?|certifications?|summary|profile|qualifications?|history|expertise|awards?|achievements?|interests?|hobbies|activities|projects?|objective)\s*\|\s*/i, "").trim();
    if (!line) return;
    // A wrapped employer name: "…Manager at Southern" + "Bancorp, MS" on the
    // next line is one org name split by the column width — rejoin it.
    if (/\b(?:at|with|for|in)\s+[A-Z][A-Za-z'.&-]+\s*$/.test(line) && lineIndex + 1 < clean.length) {
      const cont = String(clean[lineIndex + 1]).match(/^([A-Z][A-Za-z'.&-]+(?:\s+[A-Z][A-Za-z'.&-]+){0,2})\s*,\s*([A-Z]{2})\b/);
      if (cont && ORG_WORD_RE.test(cont[1])) {
        line = line + " " + cont[1] + ", " + cont[2];
        clean[lineIndex + 1] = String(clean[lineIndex + 1]).slice(cont[0].length).replace(/^[\s|,]+/, "");
      }
    }
    // "2015 | Airline Career Pilot Program" — a lone year pinned to content.
    const yearPipe = splitYearPrefix(line);
    if (yearPipe && !extractDateRange(line)) {
      if (current.length && hasDate()) flush();
      current.push({ type: "date", start: kind === "education" ? "" : yearPipe.year, end: kind === "education" ? yearPipe.year : "" });
      current.push(yearPipe.rest);
      return;
    }
    // "Top Producer of the Month- April 2016" — a title-shaped line ending in
    // a lone date point inside an open dated group is a dated note (award,
    // milestone), not a new record: entries anchor on ranges or free dates.
    const tailDate = line.match(new RegExp("[-–—|,]?\\s*(" + DATE_POINT_RE + ")\\s*$", "i"));
    if (tailDate && !extractDateRange(line)) {
      const rest = line.slice(0, line.length - tailDate[0].length).replace(/[-–—|,\s]+$/, "").trim();
      if (rest && isLikelyEntryTitle(rest, kind)) {
        // An institution-first group ("FAIRFIELD UNIVERSITY" with no degree
        // yet) completes on the next degree line — don't split it apart.
        const eduCompletes = kind === "education" && isDegreeLine(rest)
          && currentText().some((item) => INSTITUTION_RE.test(item) && !isDegreeLine(item))
          && !currentText().some((item) => isDegreeLine(item));
        if (current.length && hasDate() && !eduCompletes
          && !(kind === "education" && isDegreeLine(rest) && currentText().some((item) => isDegreeLine(item)))) {
          current.push(line);
        } else {
          // A title/degree line pinned to a lone year opens a new record —
          // the year is that record's own end/start date.
          if (current.length && !eduCompletes) flush();
          current.push({ type: "date", start: "", end: tailDate[1].trim() });
          current.push(rest);
        }
        return;
      }
    }
    // "Zydus Wellness Ltd Sep 2019 - Present" / "Lead Developer, 02/2016 -
    // 06/2016" — a trailing range on an org line keeps its record open; on a
    // title line it opens a new record (the flush must not be skipped).
    const tailRangeM = line.match(DATE_RANGE_RE);
    if (tailRangeM && line.slice(line.indexOf(tailRangeM[0]) + tailRangeM[0].length).trim() === "") {
      const rest = line.slice(0, line.indexOf(tailRangeM[0])).replace(/[-–—|,\s]+$/, "").trim();
      const titleRest = isLikelyEntryTitle(rest, kind);
      const orgLike = !titleRest && ORG_WORD_RE.test(rest) && rest.split(/\s+/).length <= 6 && !/^[a-z]/.test(rest) && !ACTION_START_RE.test(rest);
      if (rest && !extractDateRange(rest) && (titleRest || orgLike)) {
        // Education records split as "degree line → dated institution line"
        // ("Intermediate" then "Punjab Group of Colleges Sep 2019 – Jun 2021")
        // or the reverse — the dated tail completes the open group instead
        // of starting a new record.
        const eduCompletesTail = kind === "education" && titleRest
          && ((INSTITUTION_RE.test(rest) && !isDegreeLine(rest)
                && currentText().some((item) => isDegreeLine(item))
                && !currentText().some((item) => INSTITUTION_RE.test(item) && !isDegreeLine(item)))
              || (isDegreeLine(rest)
                && currentText().some((item) => INSTITUTION_RE.test(item) && !isDegreeLine(item))
                && !currentText().some((item) => isDegreeLine(item))));
        if (titleRest && current.length && !eduCompletesTail) flush();
        const parsed = extractDateRange(line);
        current.push({ type: "date", start: parsed.start, end: parsed.end });
        current.push(rest);
        return;
      }
    }
    const date = extractDateRange(line) || extractOpenDate(line);
    const withoutDate = date
      ? line.replace(DATE_RANGE_RE, " ").replace(SINCE_DATE_RE, " ").replace(/[·•]+/g, " ").replace(/\s+/g, " ").replace(/^(?:(?:commenced\s+career|started|joined|from|with|as|at)\s+)+/i, "").replace(/[|\s,/–—-]+$/g, "").replace(/^[|\s,/–—-]+/g, "").trim()
      : line;
    const newTitle = isLikelyEntryTitle(withoutDate, kind);
    // Single-line entries ("BS — University of X", "Role | Company") carry the
    // same strong-title signal as multi-line headers. When the current group
    // already has a strong title, a second strong title starts a new entry;
    // otherwise one-line entries merge and middle records silently vanish.
    const strongWord = kind === "education" ? DEGREE_RE : ROLE_WORD_RE;
    const currentTitleText = currentText().find((item) => isLikelyEntryTitle(item, kind)) || "";
    let startsNewEntry = newTitle && currentHasTitle() &&
      (currentText().length >= 2 || (strongWord.test(withoutDate) && strongWord.test(currentTitleText)));
    // Education records are commonly "degree line → field → school → place /
    // dates" or the reverse. A title that supplies the signal the group still
    // lacks (institution after a degree title, degree after an institution
    // title) completes the record rather than opening a new one.
    if (kind === "education" && startsNewEntry) {
      const groupHasDegree = currentText().some((item) => isDegreeLine(item));
      const groupHasInstitution = currentText().some((item) => INSTITUTION_RE.test(item));
      const newIsDegree = isDegreeLine(withoutDate);
      const newIsInstitution = INSTITUTION_RE.test(withoutDate) && !newIsDegree;
      // Institution-first completion ("FAIRFIELD UNIVERSITY" then its degree)
      // only applies when the group STARTED with the school. A group opened
      // by a degree/phrase and closed by a school is degree-first — the next
      // degree begins a new record.
      const groupOpenedWithSchool = INSTITUTION_RE.test(currentText()[0] || "");
      if ((newIsInstitution && groupHasDegree && !groupHasInstitution) ||
          (newIsDegree && groupHasInstitution && !groupHasDegree && groupOpenedWithSchool)) {
        startsNewEntry = false;
      }
    }
    // "BERGSTROM INC | 09/2016 - 12/2019" and company-first layouts
    // ("FELTSOFT PUBLISHING" then "Trainee Painting Artist") put the next
    // entry's bare organization directly before its title or date — a
    // trailing org-like line is never the old entry's last detail line.
    const lastText = () => [...current].reverse().find((item) => typeof item === "string");
    // Education groups order "degree → school": an org-shaped tail after a
    // degree line that still lacks an institution is that record's school,
    // not the next record's employer.
    const eduTailIsSchool = () => kind === "education"
      && currentText().some((item) => isDegreeLine(item))
      && !currentText().some((item) => INSTITUTION_RE.test(item) && !isDegreeLine(item));
    const trailingOrg = () => {
      const tail = lastText();
      return tail && !eduTailIsSchool()
        && !isLikelyEntryTitle(tail, kind)
        && !isPurePlaceLine(tail)
        && !METRIC_LINE_RE.test(tail)
        && !ACTION_START_RE.test(tail)
        && !THIRD_PERSON_START_RE.test(tail)
        && !SUB_LABEL_RE.test(tail)
        && !/[.!?]$/.test(tail)
        && !extractDateRange(tail)
        && tail.length <= 60
        ? tail : "";
    };
    if (current.length && date && hasDate()) {
      const tail = trailingOrg();
      if (tail) {
        current.splice(current.lastIndexOf(tail), 1);
        flush();
        current.push(tail);
      } else {
        flush();
      }
    }
    else if (current.length && startsNewEntry) {
      const tail = trailingOrg();
      if (tail) {
        current.splice(current.lastIndexOf(tail), 1);
        flush();
        current.push(tail);
      } else {
        flush();
      }
    }

    if (date) {
      current.push({ type: "date", start: date.start, end: date.end });
      if (withoutDate) current.push(withoutDate);
    } else if (LONE_DATE_POINT_RE.test(line)) {
      // A bare year/month is the record's own date — end for graduation,
      // start for employment — not a detail line.
      current.push({ type: "date", start: kind === "education" ? "" : line.trim(), end: kind === "education" ? line.trim() : "" });
    } else {
      current.push(line);
    }
  });
  flush();

  return groups.map((group) => {
    const date = group.find((item) => item && typeof item === "object" && item.type === "date");
    const content = group.filter((item) => typeof item === "string")
      .map((line) => line.replace(/^[•●▪◦‣*·]\s*/, "").trim())
      .filter(Boolean);
    const headerCandidates = content.filter((line) =>
      line.length <= 115 &&
      !ACTION_START_RE.test(line) &&
      !THIRD_PERSON_START_RE.test(line) &&
      (!/[.!?]$/.test(line) || (kind === "education" && isDegreeLine(line))) &&
      !/^https?:\/\//i.test(line) &&
      !isPurePlaceLine(line)
    );
    let titleLine = headerCandidates.find((line) => isLikelyEntryTitle(line, kind))
      || (kind === "experience" && headerCandidates.find((line) => {
        const parts = String(line).split(/\s*\/\/\s*/);
        return parts.length === 2 && parts.some((part) => isPurePlaceLine(part));
      }))
      || headerCandidates[0] || content[0] || "";
    const split = splitRoleAndOrganization(titleLine);
    let organization = split.organization;
    // Company-first lines ("Apex Systems - Senior Field Application
    // Scientist", "Department Of Defense - Adjunct Faculty") split into
    // title=org, org=role. Swap before the weak-org upgrade can mistake
    // the role text — or a stray body line — for the employer.
    if (organization && kind === "experience" && !ROLE_WORD_RE.test(split.title) && ROLE_WORD_RE.test(organization)) {
      const swapped = split.title;
      titleLine = organization;
      split.title = organization;
      organization = swapped;
      split.organization = swapped;
    }
    // The split-derived organization can also be a duty tail glued to the
    // title ("Trainer — Helped clients…") — same evidence bar as remaining
    // lines, and the rejected text returns to the record's details.
    if (organization && kind === "experience"
      && (ACTION_START_RE.test(organization) || THIRD_PERSON_START_RE.test(organization)
        || (/^[A-Z][a-z]{2,}ed\b/.test(organization) && !ORG_WORD_RE.test(organization)))) {
      split.extras.push(organization);
      organization = "";
      split.organization = "";
    }
    const remaining = content.filter((line) => line !== titleLine && !split.extras.includes(line));
    split.extras.forEach((extra) => {
      if (!split.organization && !remaining.includes(extra)) remaining.unshift(extra);
    });
    const isOrgCandidate = (line) =>
      line.length <= 95 &&
      // "2"/"0000" — bare rating glyphs or page numbers, never an employer.
      /[a-zA-Z]/.test(line) &&
      !ACTION_START_RE.test(line) &&
      !THIRD_PERSON_START_RE.test(line) &&
      // Imperative bullets too — "Perform other duties" fails as "Performs…".
      !THIRD_PERSON_START_RE.test(line.replace(/^([A-Za-z-]+)/, "$1s")) &&
      // A mid-line sentence break ("Timekeeper for HR department. (…") is
      // two sentences, never a single organization name.
      !/\.\s+[A-Z(]/.test(line) &&
      // A terminal period marks a sentence — except dotted acronym tails
      // like "U.A.E." / "L.L.C." and org-suffix abbreviations ("Ltd.",
      // "Inc.", "LLC.") which are part of the organization name.
      !(/[.!?]$/.test(line) && !/[A-Z]\.$/.test(line) && !/\b(?:ltd|inc|llc|llp|corp|co|pty|gmbh|pvt|plc)\.$/i.test(line)) &&
      !extractDateRange(line) &&
      !LONE_DATE_POINT_RE.test(line) &&
      !/^(remote|hybrid|on[- ]site|full[- ]time|part[- ]time)$/i.test(line) &&
      !METRIC_LINE_RE.test(line) &&
      !/^https?:\/\//i.test(line) &&
      // "U.A.E Exchange is a leading and trusted global money transfer brand"
      // is a company description, not the company name itself.
      !/\b(?:is|was|are|were|has|have|had)\s+(?:a|an|the|one|over|under|more|less|among|amongst)\b/i.test(line) &&
      // "over 7.9 million customers, more than 750 branches" — digits and
      // scale words make a long line a description, not an employer name.
      !(line.split(/\s+/).length > 6 && /\d|customers?|employees?|branches?|offices?|stores?|million|billion|trillion|countries|cities|rating|products?|locations/i.test(line)) &&
      !SUB_LABEL_RE.test(line) &&
      // A responsibility line that opens on a work verb is a duty, never an
      // employer name ("Revamped organizational introduction…").
      !ACTION_START_RE.test(line) &&
      !THIRD_PERSON_START_RE.test(line) &&
      // Any past-tense-verb lead is a duty — "Helped clients of all ages
      // improve health" (the verb list can't name every verb). Org names
      // survive only when the whole line is short and name-shaped —
      // "Advanced Micro Devices", "United Airlines" — not a prose sentence
      // that merely contains an org word mid-stream.
      !(/^[A-Z][a-z]{2,}ed\b/.test(line)
        && !(ORG_WORD_RE.test(line) && line.split(/\s+/).length <= 6)
        && !/^(?:advanced|united|applied|associated|allied|combined|consolidated|dedicated|affiliated|accredited)\b/i.test(line)) &&
      // A wrapped bullet can end mid-sentence ("…algorithms and programming
      // languages to") — an organization never ends on a function word.
      !/\b(?:and|or|of|the|to|in|for|with|under|on|at|as|by|are|is|an?|its?|their|our|your|we|from)\.?$/i.test(line) &&
      // "during the Patient accounting cycle" — lowercase-start and
      // enumeration fragments ("Improvement, and Patient Relations") are
      // wrapped responsibility text, never an employer name.
      !/^[a-z]/.test(line) &&
      !/,\s*(?:and|or)\s+/i.test(line) &&
      // "Thorough understanding and experience in performing…" — competency
      // prose, not an employer.
      !/\b(?:experience|knowledge|understanding|proficiency|expertise|familiarity|skills?|ability|abilities)\s+(?:in|with|of|to)\b/i.test(line) &&
      // A bare role word is a job title cell, not an employer ("Educator",
      // "Manager" lifted from a wrapped title line).
      !(line.split(/\s+/).length <= 2 && ROLE_WORD_RE.test(line) && !ORG_WORD_RE.test(line)) &&
      // "123 Magnolia Street…" — digit-led lines are addresses or list
      // numbering, never an employer name ("3M" has no space, still passes).
      !/^\d+\s/.test(line) &&
      // "— $575K capital-expense…" — punctuation-led lines are wrapped
      // achievement fragments, not employers.
      !/^[—–‐‑‒―|•●▪◦‣*·~»›▸‹$#€£]/.test(line) &&
      // "…Personalization, Customization and Recommendations Engine" — a
      // comma'd enumeration that long is a skills/portfolio list, not a
      // name; "Org, Inc. — City, ST" still passes via its place tail.
      !(line.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length > 6
        && line.includes(",") && !extractTrailingLocation(line).location) &&
      // "Relevant Coursework: Financial Management, Corporate Finance," — a
      // fragment ending on a comma/semicolon is mid-sentence, not an org.
      !/[,;:]\s*$/.test(line) &&
      // "Investment Analysis, Financial Markets, Managerial Accounting,
      // Strategic" — a multi-comma enumeration is coursework, not a name;
      // an org with a place tail ("Acme Corp, New York, NY") still passes.
      ((line.match(/,/g) || []).length < 2 || Boolean(extractTrailingLocation(line).location)) &&
      // Resume-template boilerplate ("+ Edit or add your own") is editor
      // chrome, not an employer.
      !/edit\s+or\s+add\s+your\s+own|add\s+your\s+own|lorem\s+ipsum/i.test(line);
    const cleanOrg = (candidate) => {
      // "with Info System, Bangalore" / "at Delta Corporation" — the
      // preposition belongs to the sentence, not the organization name.
      // Longer lines may lead with the name then describe it: "United Bank
      // Limited with credit rating of AA+…" keeps only the name prefix.
      let org = candidate.replace(/^(?:with|at|for|of|in|the)\s+/i, "");
      const descCut = org.match(/^(.{3,50}?)\s+(?:with|is|was|are|having|which|that|offering|serving|featuring)\s+.{6,}$/i);
      if (descCut && (ORG_WORD_RE.test(descCut[1]) || /^[A-Z][A-Za-z'.&-]+(?:\s+[A-Z][A-Za-z'.&-]+){0,4}$/.test(descCut[1].trim()))) {
        org = descCut[1].trim();
      }
      // "Dartmouth College — Hanover, NH" donates its place to location —
      // the leftover separator is not part of the name. "— City" tails are
      // template placeholders dropped the same way.
      return org.replace(/[\s—–‐‑‒―|-]+$/, "").replace(/\s*[—–‐‑‒―-]+\s*(?:City|State|Country)\s*$/i, "").trim();
    };
    const takeOrgAt = (orgIndex) => {
      if (orgIndex < 0 || (kind !== "education" && isLikelyEntryTitle(remaining[orgIndex], kind))) return false;
      organization = cleanOrg(remaining[orgIndex]);
      remaining.splice(orgIndex, 1);
      return true;
    };
    // Wrapped names: "… - Sometown," + "GA" on the next line is one
    // org+place split by the column width — rejoin them before the pick.
    for (let index = 0; index < remaining.length - 1; index += 1) {
      if (/[,;:]\s*$/.test(remaining[index]) && (/^[A-Z]{2}$/.test(remaining[index + 1].trim()) || isPurePlaceLine(remaining[index + 1]))) {
        remaining[index] = remaining[index].replace(/[,;:\s]+$/g, "") + ", " + remaining[index + 1].trim();
        remaining.splice(index + 1, 1);
      }
    }
    const organizationIndex = remaining.findIndex(isOrgCandidate);
    if (!organization && organizationIndex >= 0 && kind !== "project") {
      takeOrgAt(organizationIndex);
    }
    // The title split can leave a weak cell in the org slot ("HRBP -
    // North") while the real employer sits in the body — upgrade when a
    // candidate with actual organization vocabulary exists.
    if (organization && !ORG_WORD_RE.test(organization) && kind === "experience") {
      const strongIndex = remaining.findIndex((line) => isOrgCandidate(line) && ORG_WORD_RE.test(line));
      if (strongIndex >= 0) {
        const weak = organization;
        organization = "";
        takeOrgAt(strongIndex);
        remaining.unshift(weak);
      }
    }
    // Second pass for "name + description" lines the filter rejected
    // ("United Bank Limited with credit rating of AA+ and a customer base…").
    if (!organization && kind === "experience") {
      const descIndex = remaining.findIndex((line) => {
        if (line.length > 95 || ACTION_START_RE.test(line) || extractDateRange(line) || SUB_LABEL_RE.test(line)) return false;
        const cut = line.match(/^(.{3,50}?)\s+(?:with|is|was|are|having|which|that|offering|serving|featuring)\s+.{6,}$/i);
        return cut && ORG_WORD_RE.test(cut[1]);
      });
      if (descIndex >= 0) {
        const org = cleanOrg(remaining[descIndex]);
        if (org) {
          organization = org;
          remaining.splice(descIndex, 1);
        }
      }
    }
    // Standalone place lines inside an entry ("New York, NY") are locations,
    // not responsibilities.
    let inlineLocation = "";
    for (let index = remaining.length - 1; index >= 0; index -= 1) {
      if (isPurePlaceLine(remaining[index])) {
        if (!inlineLocation) inlineLocation = remaining[index].replace(/\s+/g, " ");
        remaining.splice(index, 1);
      }
    }
    // Standalone work-mode lines ("Hybrid", "Remote", "On-site") describe
    // where the work happened — they are the entry's location, not bullets.
    for (let index = remaining.length - 1; index >= 0; index -= 1) {
      const bare = remaining[index].trim().replace(/^[•●▪◦‣*·~»›▸‹]\s*/, "");
      if (/^(remote|hybrid|on[- ]?site|freelance|contract|part[- ]?time|full[- ]?time)\.?$/i.test(bare)) {
        if (!inlineLocation) inlineLocation = bare.replace(/\s+/g, " ").replace(/\.$/, "");
        remaining.splice(index, 1);
      }
    }
    for (let index = remaining.length - 1; index >= 0; index -= 1) {
      if (SUB_LABEL_RE.test(remaining[index])) remaining.splice(index, 1);
    }
    // The chosen organization can be a bare place ("Los Angeles, CA" from a
    // "place // role" title) — it is the entry's location, and the real
    // employer/school is the next candidate line.
    if (organization && isPurePlaceLine(organization) && kind !== "project") {
      if (!inlineLocation) inlineLocation = organization;
      const nextIndex = remaining.findIndex(isOrgCandidate);
      if (nextIndex >= 0) takeOrgAt(nextIndex);
    }
    // An action-led "org" is a responsibility line in the wrong slot —
    // return it to the body as detail text, not the employer.
    if (organization && (ACTION_START_RE.test(organization) || THIRD_PERSON_START_RE.test(organization))) {
      remaining.unshift(organization);
      organization = "";
    }
    // Bullet markers are stripped upstream, so a wrapped bullet arrives as
    // two lines ("…frontend and" + "backend layers."). Rejoin a line that
    // grammatically continues the previous one — the previous line ends
    // mid-sentence (comma, conjunction, preposition) or this line starts
    // lowercase — so exports don't render fake extra bullets.
    const details = remaining.reduce((joined, line) => {
      const prev = joined[joined.length - 1];
      const prevOpen = prev && !/[.!?:;)\]}"'%»›]\s*$/.test(prev);
      // A trailing plain hyphen is a wrap mid-compound ("…with pre -" +
      // "publish checks") — rebind it instead of leaving "pre - publish".
      if (prev && /[A-Za-z]\s*-$/.test(prev) && /^[A-Za-z]/.test(line)) {
        joined[joined.length - 1] = prev.replace(/\s*-$/, "-") + line;
      } else if (prev && prevOpen && (/^[a-z]/.test(line) || /(?:,|;|and|or|of|the|to|in|for|with|by|on|at|as|&|an?|into|via|using)\s*$/i.test(prev))) {
        joined[joined.length - 1] = prev + " " + line;
      } else {
        joined.push(line);
      }
      return joined;
    }, []).join("\n").replace(/^[•●▪◦‣*·~»›▸‹]\s*/gm, "").trim();

    if (kind === "education") {
      const degreeLine = content.find((line) => isDegreeLine(line)) || titleLine;
      // A titled institution line ("Bishop State Community College") with no
      // degree language is the school, not the degree — but a real degree
      // line elsewhere in the entry still wins ("FAIRFIELD UNIVERSITY" then
      // "Master of Art degree in Art History, June 2003").
      const titledInstitution = !isDegreeLine(titleLine) && INSTITUTION_RE.test(titleLine);
      const foundDegree = content.find((line) => line !== titleLine && isDegreeLine(line));
      // A piped "Institution / Degree" line arrives swapped relative to the
      // usual "Degree / Institution" order — put each part in its own field.
      const pipedSwap = split.organization && !isDegreeLine(split.title) && INSTITUTION_RE.test(split.title) && isDegreeLine(split.organization);
      let degree = pipedSwap ? split.organization : titledInstitution ? (foundDegree || "") : (split.organization ? split.title : degreeLine);
      if (pipedSwap) organization = "";
      const institutionLine = content.find((line) => INSTITUTION_RE.test(line) && line !== degreeLine && line !== titleLine);
      // Keyword-less schools still present as a capitalized name with an
      // optional place tail ("BITS PILLANI, bangalore").
      const schoolish = institutionLine || content.find((line) =>
        line !== degreeLine && line !== titleLine && !isDegreeLine(line)
        && !extractDateRange(line) && !ACTION_START_RE.test(line) && !THIRD_PERSON_START_RE.test(line) && !SUB_LABEL_RE.test(line)
        && (extractTrailingLocation(line).location || /^[A-Z][A-Z0-9 &'.-]{2,50}(?:\s*,\s*[A-Za-z][A-Za-z .-]*)*$/.test(line)));
      let school = (pipedSwap
        ? split.title
        : titledInstitution
          ? titleLine
          : (schoolish || (INSTITUTION_RE.test(organization) ? organization : ""))
      ).replace(/^(?:at|from|in|of|the)\s+/i, "").trim();
      let location = inlineLocation;
      let end = date?.end || "";
      // "12/2019 | Bachelor of Science: Biology" — a piped date+degree row:
      // the degree keeps the degree part, the date part becomes the grad date.
      if (degree && /\s\|\s/.test(degree)) {
        const parts = degree.split(/\s*\|\s*/).map((part) => part.trim()).filter(Boolean);
        const datePart = parts.find((part) => LONE_DATE_POINT_RE.test(part) || new RegExp(`^(?:${DATE_RANGE_RE.source})$`, "i").test(part));
        const degreePart = parts.find((part) => part !== datePart && isDegreeLine(part)) || parts.find((part) => part !== datePart);
        if (degreePart) {
          // Extra cells after the degree word are the field of study
          // ("O | Master of Science | Electrical Engineering") — keep them,
          // dropping OCR-junk single letters and place/date cells.
          const extras = parts.filter((part) => part !== datePart && part !== degreePart
            && !isPurePlaceLine(part)
            && !/^[A-Za-z]{1,2}$/.test(part));
          degree = extras.length ? degreePart + ": " + extras.join(", ") : degreePart;
          if (datePart && !end) end = datePart;
        }
      }
      // OCR bullet garbage leads the degree cell ("O Master of Science"),
      // and wrapped records keep a trailing label colon ("Diploma:").
      degree = degree
        .replace(/^(?:and|&|of|the)\s+/i, "")
        .replace(/^[A-Za-z]{1,2}\s+(?=\w*(?:helor|egree|ploma|ssociate|ctorate)|(?:master|bachelor|doctor|ph\.?d|mba)\b)/i, "")
        .replace(/:\s*$/, "")
        .trim();
      // An OCR-mangled degree word keeps its tail — normalize it back to
      // the canonical credential ("helor of Science" → "Bachelor of Science").
      degree = degree.replace(/^\W*(\w*(helor|egree|ploma|ssociate|ctorate))\w*/i, (match, _full, tail) => {
        const canon = { helor: "Bachelor", egree: "Degree", ploma: "Diploma", ssociate: "Associate", ctorate: "Doctorate" };
        return canon[tail.toLowerCase()] || match;
      });
      // A lone date line is never a degree — it is the record's own
      // graduation date, recycled into the date fields.
      if (degree && (LONE_DATE_POINT_RE.test(degree) || new RegExp(`^(?:${DATE_RANGE_RE.source})$`, "i").test(degree))) {
        const rangeMatch = degree.match(DATE_RANGE_RE);
        if (!end) end = rangeMatch ? rangeMatch[2] : degree;
        degree = "";
      }
      // A school segment can carry its trailing city ("University of Illinois,
      // Chicago, IL").
      if (school) {
        const schoolTail = extractTrailingLocation(school);
        if (schoolTail.location) {
          school = schoolTail.text;
          location = location || schoolTail.location;
        } else {
          // "Amravati University, Shegaon, Maharashtra" — the institution
          // name ends at the first comma; the rest is its location.
          const boundary = school.match(/^(.{3,70}?\b(?:universit(?:y|ies)|colleges?|institutes?|academ(?:y|ies)|polytechnics?|schools?|high schools?)\b[^,]*)\s*,\s*(.+)$/i);
          if (boundary && !location) {
            school = boundary[1].trim();
            location = boundary[2].replace(/[,|]+/g, ", ").replace(/\s+/g, " ").trim();
          }
        }
      }
      // "BS in Computer Science, University of Michigan" — degree and school
      // share one line; split at the institution phrase.
      const inlineSchool = degree.match(/^(.*?)(?:\s+from\s+|\s+at\s+|,\s*)([A-Za-z&' .-]*?\b(?:universit(?:y|ies)|colleges?|institutes?|academ(?:y|ies)|polytechnics?|community colleges?)\b[^,|]*?)([,/|].*)?$/i);
      if (!school && inlineSchool && isDegreeLine(inlineSchool[1]) && inlineSchool[1].trim().length > 2) {
        degree = inlineSchool[1].trim().replace(/[,\s]+$/g, "");
        school = inlineSchool[2].trim();
        // "..., Belgaum, Karnataka in 2004" — the tail carries city and year.
        const rest = inlineSchool[3] || "";
        const restYear = rest.match(/\b((?:19|20)\d{2})\b/);
        if (restYear && !date) end = restYear[1];
        const restPlace = rest.replace(/[,/|]/g, " ").replace(/\bin\s+(?:19|20)\d{2}\b/i, " ").replace(/\s+/g, " ").trim();
        if (restPlace && COUNTRY_RE.test(restPlace)) location = location || restPlace;
        else {
          const placeTail = extractTrailingLocation(school + " " + restPlace);
          if (placeTail.location) {
            school = placeTail.text;
            location = location || placeTail.location;
          }
        }
      }
      // An org segment can carry a trailing grad date ("Pilot Point, TX •
      // 05/1988") — split it before deciding what the text itself is.
      if (organization) {
        const orgDateTail = organization.match(new RegExp("^(.*?)[\\s,•·|/–—-]*(" + DATE_POINT_RE + ")\\s*$", "i"));
        if (orgDateTail && orgDateTail[1].trim().length > 1) {
          if (!end) end = orgDateTail[2].trim();
          organization = orgDateTail[1].trim().replace(/[\s,•·|/–—-]+$/g, "");
        }
      }
      // A pure place ("Mobile, AL") is the entry's location; a non-institution
      // organization leftover is the field of study ("Computer Science") and
      // belongs with the degree, not the school. Digit-bearing leftovers are
      // garbled metadata — keep them out of the degree entirely.
      if (organization && isPurePlaceLine(organization)) {
        location = organization;
      } else if (organization && !INSTITUTION_RE.test(organization)) {
        if (!degree && isDegreeLine(organization)) {
          // Institution-first layouts put the degree line after the school
          // ("FAIRFIELD UNIVERSITY" / "Master of Art degree in Art History").
          degree = organization;
        } else {
          const tail = extractTrailingLocation(organization);
          // Only academic-field vocabulary belongs on the degree line —
          // "Painted yearbook cover" is an activity, not a field of study.
          const FIELD_RE = /\b(sciences?|arts?|engineering|technology|studies|commerce|business|administration|management|computers?|math(?:ematics)?|physics|economics|finance|accounting|law|medicine|nursing|education|history|literature|languages?|philosophy|psychology|sociology|biology|chemistry|design|music|fine|liberal|humanities|communications?|marketing|architecture|statistics|informatics|systems|information|humanities|telecommunications?|electronics?|mechanical|civil|electrical)\b/i;
          if (tail.location) {
            location = tail.location;
            if (tail.text && FIELD_RE.test(tail.text) && !ACTION_START_RE.test(tail.text) && !THIRD_PERSON_START_RE.test(tail.text)) degree = degree ? degree + ", " + tail.text : tail.text;
          } else if (!isDegreeLine(organization) && !/\d/.test(organization)) {
            // A non-institution leftover is the credential or field of study
            // ("Computer Science", "Airline Career Pilot Program").
            degree = degree ? degree + ", " + organization : organization;
          }
        }
      }
      if (school) {
        const tail = extractTrailingLocation(school);
        if (tail.location) {
          location = location || tail.location;
          school = tail.text;
        }
      }
      const consumed = new Set([degreeLine, titleLine, organization, institutionLine, school]);
      // "Bachelor of Arts degree in Fine Arts, June 2001" — trailing grad date.
      const gradTail = degree.match(/^(.*?),\s*((?:in\s+)?(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(?:19|20)\d{2}|(?:19|20)\d{2}x*)\s*$/i);
      if (gradTail && gradTail[1].trim()) {
        degree = gradTail[1].trim();
        if (!date) end = gradTail[2].replace(/^in\s+/i, "");
      }
      return {
        degree,
        school: school || "",
        location,
        start: date?.start || "",
        end,
        details: content.filter((line) => !consumed.has(line)).join("\n").trim(),
      };
    }
    if (kind === "project") {
      return {
        name: titleLine,
        role: organization,
        link: content.find((line) => /https?:\/\/|github\.com|gitlab\.com/i.test(line)) || "",
        details,
      };
    }
    // Company-first layouts: "Dermovia (Menovi, LLC) | Oct 2017 - Mar 2019"
    // followed by the role line. When the title looks like an organization
    // and the candidate line is clearly a role, swap them.
    let role = split.title || titleLine;
    let company = organization ? cleanOrg(organization) : "";
    let location = "";
    let start = date?.start || "";
    let end = date?.end || "";
    // "Hilton Worldwide - Waitress" splits as title=org, candidate=role —
    // when the title carries no role word but the candidate does, the layout
    // was company-first and the two belong swapped.
    if (!ROLE_WORD_RE.test(role) && ROLE_WORD_RE.test(company)) {
      const swap = role;
      role = company;
      company = swap;
    }
    // An org-shaped role with an empty company slot is the inversion the
    // swap above misses ("Zydus Wellness Ltd." as title).
    if (!company && ORG_WORD_RE.test(role) && !ROLE_WORD_RE.test(role)) {
      company = role;
      role = "";
    }
    // "Deputy Manager | HRBP - North" — a piped role line keeps its org cell.
    if (!company && /\s\|\s/.test(role)) {
      const pipeParts = role.split(/\s*\|\s*/).map((part) => part.trim()).filter(Boolean);
      if (pipeParts.length === 2 && (ORG_WORD_RE.test(pipeParts[1]) || !ROLE_WORD_RE.test(pipeParts[1]))) {
        role = pipeParts[0];
        company = pipeParts[1];
      }
    }
    if (company) {
      const mode = extractWorkMode(company);
      const tail = extractTrailingLocation(mode.text);
      company = tail.text.replace(/[\s—–‐‑‒―|-]+$/g, "").replace(/\s*[—–‐‑‒―-]+\s*(?:City|State|Country)\s*$/i, "").trim();
      location = tail.location || mode.mode;
      // A bare place in the company slot is the entry's location.
      if (!location && isPurePlaceLine(company)) {
        location = company;
        company = "";
      }
      // A single lowercase word is never an employer name — it is a wrapped
      // sentence fragment ("branch" from "…to field & branch employees").
      if (/^[a-z][a-z'\s-]*$/.test(company)) company = "";
      // A date range in the company slot belongs to start/end, and a bare
      // two-letter state to location — neither is an employer name.
      const companyDate = company && (extractDateRange(company) || (/^(?:since|from)\s+/i.test(company) && extractOpenDate(company)));
      if (companyDate) {
        if (companyDate.start && !start) start = companyDate.start;
        if (companyDate.end && !end) end = companyDate.end;
        company = "";
      } else if (/^[A-Z]{2}$/.test(company)) {
        if (!location) location = company;
        company = "";
      }
    }
    if (!location) {
      // Pipe/extras tails after the date ("…| Jul 2026 • Hybrid",
      // "…• Lahore, Pakistan") are work mode or place, not detail text.
      for (const extra of split.extras) {
        if (isPurePlaceLine(extra)) { location = extra.replace(/\s+/g, " "); break; }
        const mode = extractWorkMode(extra).mode;
        if (mode) { location = mode; break; }
      }
    }
    if (!location) location = inlineLocation;
    return {
      role: String(role || "").replace(/\(\s*\)|\[\s*\]/g, "").replace(/\s+/g, " ").replace(/[,\s]+$/, "").trim(),
      company,
      location,
      start,
      end,
      details,
    };
  }).map((item, index, arr) => {
    // "See Above" is a cross-reference, not an employer name — it resolves
    // to the previous record's company when one exists.
    if (item && item.company && /^see\s+(above|previous)\b/i.test(item.company)) {
      item.company = (arr.slice(0, index).reverse().find((prior) => prior.company && !/^see\s+(above|previous)\b/i.test(prior.company)) || {}).company || "";
    }
    return item;
  }).filter((item) => {
    if (kind === "education") return Boolean(item.degree || item.school);
    if (kind === "project") return Boolean(item.name || item.details);
    // A "record" that is only a named tool ("…Software (EPDMS)") with no
    // role vocabulary is skills-rail bleed, not employment.
    if (!ROLE_WORD_RE.test((item.role || "").replace(/\bproducts?\b/gi, "")) && /\([A-Za-z.]{2,}\)\s*$/.test(item.company || "")) return false;
    // A "record" whose title is a responsibility sentence with no employer
    // evidence is a wrapped duty, not a job.
    if (!item.company && item.role && !ROLE_WORD_RE.test(item.role)
      && (ACTION_START_RE.test(item.role) || /^[A-Z][a-z]+ing\b/.test(item.role) || item.role.split(/\s+/).length > 7)) return false;
    return Boolean(item.role || item.company || item.details);
  });
}

// Finalize a collected [{url,label}] list into the stored shape: deduped
// links[] with autoLinkLabel fallbacks + the legacy " | "-joined `link`
// mirror the keyword matcher and older consumers still read.
function finishProjectLinks(entries) {
  const seen = new Set();
  const links = [];
  (entries || []).forEach((entry) => {
    const url = String(entry?.url || entry || "").trim();
    if (!url || seen.has(url)) return;
    seen.add(url);
    const label = String(entry?.label || "").trim();
    links.push({ url, label: label || autoLinkLabel(url, "Live Project") });
  });
  return { links, link: links.map((entry) => entry.url).join(" | ") };
}

function parseProjectEntries(lines) {
  const clean = (lines || []).map((line) => String(line || "").trim()).filter(Boolean);
  const projects = [];
  let current = null;
  let skipLighthouseMetrics = false;
  // URL-only lines with no open project ride forward — links printed above
  // a title attach to the project that follows them; leftovers emit as a
  // hostname-named record at the end.
  let pendingLinks = [];
  let pendingDetails = [];
  const flushPending = () => {
    if (!pendingLinks.length && !pendingDetails.length) return;
    const host = safeHostname(pendingLinks[0]?.url);
    const details = pendingDetails.join("\n").trim();
    if (host || details) projects.push({ name: host || "Links", role: "", ...finishProjectLinks(pendingLinks), details });
    pendingLinks = [];
    pendingDetails = [];
  };
  const openPending = () => {
    const links = pendingLinks;
    const details = pendingDetails;
    pendingLinks = [];
    pendingDetails = [];
    return { links, details };
  };

  const flush = () => {
    if (current && (current.name || current.details.length)) {
      const name = String(current.name || "").trim();
      const details = current.details.join("\n").trim();
      if (name && !/^lighthouse averages?\b/i.test(name)) {
        projects.push({ name, role: current.role || "", ...finishProjectLinks(current.links), details });
      }
    }
    current = null;
  };

  const appendDetailsAndLinks = (line) => {
    if (!current || !line) return;
    const extracted = extractLineLinks(line);
    extracted.links.forEach((entry) => current.links.push(entry));
    const withoutUrls = extracted.links.length
      ? extracted.text.replace(/\s*\|\s*/g, " ").trim()
      : extracted.text;
    const cleaned = current.links.length ? stripTrailingLinkLabels(withoutUrls) : withoutUrls;
    if (cleaned && /[A-Za-z0-9]/.test(cleaned) && !isAllLinkLabels(cleaned)) current.details.push(cleaned);
  };

  const isProjectName = (value) => {
    const name = String(value || "").trim();
    const words = name.split(/\s+/).filter(Boolean).length;
    if (name.length < 2 || name.length > 90 || words > 9) return false;
    if (/^[a-z(]/.test(name)) return false;
    if (/^(?:lighthouse|performance|accessibility|best practices|seo|also built|also contributed|and|or)\b/i.test(name)) return false;
    // A lone contribution label ("Creator", "Team Lead") is the project's
    // role, never a new project.
    if (/^(?:creator|developer|designer|contributor|collaborator|owner|lead|team lead|co-author|author|member|solo|personal|volunteer|founder|maintainer)\b\.?$/i.test(name)) return false;
    if (/^(?:built|developed|created|designed|implemented|utilized|incorporated|worked|helped|assisted|led|managed|used|using|collaborated|delivered|designed and developed)\b/i.test(name)) return false;
    // Lowercase prose connectors mark a wrapped description, not a name.
    if (/ (?:with|using|via|that|which|featuring|including|while|where|because|for|of|on|in|to|at|from|by|into|or|a|an|the|and|as|is|are|was|were|be|been|has|have|had) /.test(name)) return false;
    if (/@|https?|www\.|\.com\b|[.!?]$/.test(name)) return false;
    // "CLIENT:" / "COMPANY:" — a lone all-caps label prefixes the employer,
    // it is not itself a project name.
    if (/^[A-Z]{4,}$/.test(name)) return false;
    if (/\.\s+[A-Z]/.test(name)) return false;
    if (/,\s*(?:[A-Z]{2}|STATE|ST|CITY|COUNTRY)\s*$/i.test(name)) return false;
    if (isAllAnchorLabels(name)) return false;
    return true;
  };

  let contribBuffer = "";
  let contribMode = false;
  let lastContrib = null;
  const flushContrib = () => {
    if (!contribBuffer.trim()) return;
    splitOutsideParentheses(contribBuffer, /[,;]+/).forEach((entry) => {
      const value = entry.trim().replace(/[.]$/, "");
      if (!value) return;
      const status = value.match(/^(.*?)(\s*\((?:contributed|in development|under development)[^)]*\))$/i);
      const core = (status ? status[1] : value).trim();
      // "https://x Label" — the URL is the link, the label is the name.
      const extracted = extractLineLinks(core);
      const name = extracted.text
        .replace(/\s*\|\s*/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/[,:;|]+$/, "")
        .trim();
      if (!name && !extracted.links.length) return;
      if (/^lighthouse averages?\b/i.test(name)) return;
      lastContrib = {
        name: name || safeHostname(extracted.links[0]?.url),
        role: "",
        ...finishProjectLinks(extracted.links),
        details: status ? status[2].replace(/^\s*\(/, "").replace(/\)$/, "") : "",
      };
      projects.push(lastContrib);
    });
    contribBuffer = "";
  };

  clean.forEach((rawLine) => {
    const hadBullet = /^[•●▪◦‣*·]\s*/.test(rawLine);
    const line = rawLine.replace(/^[•●▪◦‣*·]\s*/, "").trim();
    if (!line) return;

    // "Also contributed to" / "Other projects" / "Also built:" — a
    // contribution label opens a run of compact project records, each line
    // its own project ("Name url ( labels ): description").
    const contribHead = line.match(/^(also\s+(?:built|developed|created|designed|worked\s+on|contributed(?:\s+to)?|shipped|helped\s+(?:build|develop|create))|contributed\s+to|worked\s+on|other\s+projects?|additional\s+projects?|more\s+projects?|further\s+projects?|selected\s+contributions?)\s*:?[ \t]*(.*)$/i);
    if (contribHead) {
      flush();
      flushContrib();
      flushPending();
      skipLighthouseMetrics = false;
      contribMode = true;
      contribBuffer = contribHead[2].trim();
      return;
    }

    // Lighthouse/SEO score summaries are metrics, not portfolio projects.
    // PDF extraction can detach a score row from its heading.
    if (/^lighthouse\s+averages?\b/i.test(line)) {
      flush();
      skipLighthouseMetrics = true;
      return;
    }
    if (/^(?:performance|accessibility|best\s+practices|practices|seo)\s*\d{1,3}\b/i.test(line)) {
      flush();
      return;
    }
    if (skipLighthouseMetrics) return;

    if (contribMode) {
      const extracted = extractLineLinks(line);
      const descSplit = extracted.text.match(/^(.{2,90}?)\s*[:：]\s*(.+)$/);
      if (extracted.links.length || descSplit) {
        flushContrib();
        const headText = descSplit ? descSplit[1] : extracted.text;
        const dashParts = headText.split(/\s*—\s*|\s+–\s+/).map((part) => part.trim()).filter(Boolean);
        const name = (dashParts.shift() || "").replace(/[,:;|]+$/, "").trim();
        const detail = stripTrailingLinkLabels([descSplit ? descSplit[2] : "", ...dashParts]
          .filter(Boolean).join(" — ").trim());
        if (!name && !extracted.links.length) return;
        lastContrib = {
          name: name || safeHostname(extracted.links[0]?.url),
          role: "",
          ...finishProjectLinks(extracted.links),
          details: detail || "",
        };
        projects.push(lastContrib);
        return;
      }
      // A wrapped continuation of the previous contributed record attaches
      // to it; otherwise the line joins the bare-name list buffer.
      if (lastContrib && /^[a-z(]/.test(line)) {
        lastContrib.details = [lastContrib.details, stripTrailingLinkLabels(line)].filter(Boolean).join(" ");
        return;
      }
      contribBuffer = [contribBuffer, line].filter(Boolean).join(" ");
      return;
    }

    // A standalone contribution label under a project name is its role:
    // "Cryptocurrency Price Tracker / Creator / • Incorporated API calls…".
    if (current && /^(?:creator|developer|designer|contributor|collaborator|owner|lead|team lead|co-author|author|member|solo|personal|volunteer|founder|maintainer)\b\.?$/i.test(line)) {
      if (!current.role) current.role = line;
      return;
    }

    // URLs and "( url Label )" groups ride inside project lines — pull them
    // into links first so name/tech/description parse on clean text.
    const extracted = extractLineLinks(line);
    if (extracted.links.length) {
      const cells = extracted.text.split(/\s*\|\s*/).map((cell) => cell.trim()).filter(Boolean);
      const headRaw = cells.shift() || "";
      // A pure link row under an open project ("https://x ( Campaign )") —
      // the leftover text is all anchor chrome; attach to the open record
      // instead of opening a project named after a label.
      if (current && !cells.length && isAllLinkLabels(headRaw)) {
        extracted.links.forEach((entry) => current.links.push(entry));
        return;
      }
      // "Name: description" in the head cell — the colon prefix is the
      // project name even though the line carried a URL; the after-colon
      // text is its description.
      const colonSplit = headRaw.match(/^([^:：]{2,90})\s*[:：]\s*(.+)$/);
      const colonName = colonSplit ? colonSplit[1].trim() : "";
      if (colonName && isProjectName(colonName)) {
        flush();
        const pending = openPending();
        current = { name: colonName, role: "", links: [...pending.links, ...extracted.links], details: pending.details };
        appendDetailsAndLinks(colonSplit[2].trim());
        cells.forEach((cell) => appendDetailsAndLinks(cell));
        return;
      }
      // "Name — stack" in the head cell — the stack tail is role, not name.
      const headParts = headRaw.split(/\s*—\s*|\s+–\s+/).map((part) => part.trim()).filter(Boolean);
      const head = headParts.shift() || "";
      cells.unshift(...headParts);
      // "Name, Subtitle" — the subtitle carries into role when it is real
      // text, never when it is a corporate suffix.
      const subMatch = head.match(/^([^,;]{2,50}?),\s*(.{4,80})$/);
      const subtitle = subMatch && !/^(?:inc|llc|ltd|corp|co|plc|gmbh|pty|jr|sr|ii|iii|iv)\.?$/i.test(subMatch[2]) ? subMatch[2].trim() : "";
      const nameCandidate = subtitle ? subMatch[1].trim() : head;
      if (nameCandidate && isLikelyEntryTitle(nameCandidate, "project")) {
        flush();
        const pending = openPending();
        current = { name: nameCandidate, role: subtitle, links: [...pending.links, ...extracted.links], details: pending.details };
        cells.forEach((cell) => {
          if (/^(?:19|20)\d{2}x?(?:\s*[-–—]\s*(?:(?:19|20)\d{2}x?|present|current))?$/i.test(cell)) current.details.push(cell);
          else if (!isAllLinkLabels(cell)) current.role = [current.role, cell].filter(Boolean).join(" — ");
        });
        return;
      }
      if (current) {
        extracted.links.forEach((entry) => current.links.push(entry));
        const leftover = stripTrailingLinkLabels(extracted.text);
        if (leftover && /[A-Za-z0-9]/.test(leftover) && !isAllLinkLabels(leftover)) current.details.push(leftover);
        return;
      }
      // A URL line with no open project and no name-shaped text rides
      // forward — it labels the project the next title opens.
      pendingLinks.push(...extracted.links);
      const pendingLeft = stripTrailingLinkLabels(extracted.text);
      if (pendingLeft && /[A-Za-z0-9]/.test(pendingLeft) && !isAllLinkLabels(pendingLeft)) pendingDetails.push(pendingLeft);
      return;
    }

    // A standalone contribution label under a project name is its role:
    // "Cryptocurrency Price Tracker / Creator / • Incorporated API calls…".
    if (current && /^(?:creator|developer|designer|contributor|collaborator|owner|lead|team lead|co-author|author|member|solo|personal|volunteer|founder|maintainer)\b\.?$/i.test(line)) {
      if (!current.role) current.role = line;
      return;
    }

    // Many CVs place the project name and its description on one bullet:
    // "SafeApp: Flutter secure messaging app ...". Treat the short prefix as
    // the project name and retain the complete text after the colon.
    const inline = line.match(/^([^:：]{2,90})\s*[:：]\s*(.+)$/);
    if (inline && isProjectName(inline[1])) {
      flush();
      const pending = openPending();
      current = { name: inline[1].trim(), role: "", links: pending.links, details: pending.details };
      appendDetailsAndLinks(inline[2].trim());
      return;
    }

    // A bare date line inside the section belongs to the open project —
    // never a project title ("2023" is not a name).
    if (extractDateRange(line) || LONE_DATE_POINT_RE.test(line)) {
      if (current) appendDetailsAndLinks(line);
      return;
    }

    const stackParts = line.split(/\s*—\s*|\s+–\s+/);
    const possibleTitle = stackParts[0].trim();
    // A bulleted single-cell line under an open project is a wrapped detail —
    // "• Personal site with blog engine" is not a new project name.
    if (hadBullet && current && stackParts.length === 1) {
      appendDetailsAndLinks(line);
      return;
    }
    if (isLikelyEntryTitle(possibleTitle, "project")) {
      flush();
      // "Name — stack | link | year" — URLs go to link, lone date cells to
      // details, the rest is the tech/role tail.
      const restCells = stackParts.length > 1 ? stackParts.slice(1).flatMap((part) => part.split(/\s*\|\s*/)).filter(Boolean) : [];
      const linkParts = [];
      const roleParts = [];
      const dateParts = [];
      restCells.forEach((cell) => {
        const cellLinks = extractLineLinks(cell);
        if (cellLinks.links.length) {
          cellLinks.links.forEach((entry) => linkParts.push(entry));
          const leftover = cellLinks.text;
          if (leftover && !isAllLinkLabels(leftover)) roleParts.push(leftover);
        } else if (/^(?:19|20)\d{2}x?(?:\s*[-–—]\s*(?:(?:19|20)\d{2}x?|present|current))?$/i.test(cell.trim())) {
          dateParts.push(cell.trim());
        } else {
          roleParts.push(cell);
        }
      });
      const pending = openPending();
      current = {
        name: possibleTitle,
        role: roleParts.join(" — ").trim(),
        links: [...pending.links, ...linkParts],
        details: [...pending.details, ...dateParts],
      };
      return;
    }

    if (current) appendDetailsAndLinks(line);
  });

  flush();
  flushContrib();
  flushPending();

  // De-duplicate accidental repeated headings while preserving source order.
  const seen = new Set();
  const unique = projects.filter((project) => {
    const key = project.name.toLowerCase().replace(/\s+/g, " ").trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  // A run of bare name-only entries is a misrouted list section (skills,
  // interests) wearing a projects heading — real project records carry at
  // least details, a role, a link or dates somewhere in the group.
  if (unique.length >= 4 && unique.every((project) => !project.details && !project.link && !project.role)) return [];
  return unique.slice(0, 30);
}

export function extractGithubProfileUrl(source) {
  const text = String(source || "");
  const labeled = extractLabeledValue(text, [
    "github profile url",
    "github profile",
    "github url",
    "github account",
    "github",
  ]);
  // Extraction sometimes pads hyphens inside handles ("syed - hamza") — allow
  // spaced hyphen chains, then strip the spaces back out.
  const urlMatch = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Z0-9_-]+(?:\s*-\s*[A-Z0-9_-]+)*)(?:\/[A-Z0-9_.-]+)?/i);
  const handle = urlMatch?.[1]?.replace(/\s/g, "");
  if (handle && handle.length <= 39) return "https://github.com/" + handle;

  if (labeled) {
    const valueMatch = labeled.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Z0-9-]{1,39})/i);
    if (valueMatch?.[1]) return "https://github.com/" + valueMatch[1];
    const handle = labeled.trim().replace(/^@/, "").match(/^([A-Z0-9-]{1,39})$/i);
    if (handle?.[1]) return "https://github.com/" + handle[1];
  }
  return "";
}

export function parseTextIntoResume(source, existing = {}, meta = {}) {
  const existingProfile = existing.profile || {};
  const raw = String(source || "").replace(/\u0000/g, " ").trim();
  const lines = normalizeResumeLines(raw);
  const { sections, headingLines } = splitResumeSections(lines);
  const header = [...(sections.header || []), ...(sections.contact || [])];
  const explicitName = raw.match(/(?:^|\n)\s*(?:full\s+name|name)\s*[:：-]\s*([^\n]+)/i);
  const explicitHeadline = extractLabeledValue(raw, ["professional headline", "headline", "job title", "designation", "title"]);
  const explicitLocation = extractLabeledValue(raw, ["location", "city", "current location", "address"]);
  // OCR can split an address around the @ ("resumesample @ example.com") —
  // retry on a copy with the whitespace around @ removed.
  const emailMatch = raw.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)
    || raw.replace(/\s*@\s*/g, "@").match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneCandidates = raw.match(/(?:\+\d{1,3}[ .-]?)?(?:\(?\d{2,4}\)?[ .-]?)?\d[\d .()-]{5,18}\d/g) || [];
  const phoneMatch = phoneCandidates
    .map((candidate) => candidate.trim())
    .filter((candidate) => {
      const digits = candidate.replace(/\D/g, "");
      // OCR noise: a year-pair run ("4 2017 2022", "(1998 2005") or a date
      // range is not a phone number.
      if (digits.length < 8 || digits.length > 15 || DATE_RANGE_RE.test(candidate)) return false;
      const years = candidate.match(/(?:19|20)\d{2}/g) || [];
      if (years.length >= 2) return false;
      return true;
    })
    // Prefer complete phone shapes over truncated/embedded digit runs: strip
    // a leading stray digit cluster left by the bounded window ("3 (555)
    // 432-100" → "(555) 432-100" is still cut) and rank real formats first.
    .map((candidate) => candidate.replace(/^\d{1,2}\s+|^\d{5,6}\s+(?=\(\d{3}\)|\d{3}[ .-]\d{3})/, ""))
    .sort((a, b) => (/^\+\d|^(\(\d{3}\)\s*\d{3}|\d{3}[ .-]\d{3}[ .-]\d{4})/.test(a) ? 0 : 1) - (/^\+\d|^(\(\d{3}\)\s*\d{3}|\d{3}[ .-]\d{3}[ .-]\d{4})/.test(b) ? 0 : 1))
    .find((candidate) => {
      const digits = candidate.replace(/\D/g, "");
      return digits.length >= 8 && digits.length <= 15;
    });
  // A hyperlinked display slug ("linkedin.com/in/syed" linking to the full
  // URL) truncates the plain-text match — the injected annotation URL is the
  // canonical slug, so prefer the explicit https:// form when present.
  const linkedinMatch = raw.match(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[A-Z0-9%_-]+(?:\s*-\s*[A-Z0-9%_-]+)*/i)
    || raw.match(/(?:www\.)?linkedin\.com\/in\/[A-Z0-9%_-]+(?:\s*-\s*[A-Z0-9%_-]+)*/i);
  // Prefer a profile URL found in the document header over the first GitHub
  // mention anywhere — project links later in the file would otherwise win.
  const github = extractGithubProfileUrl(header.join("\n")) || extractGithubProfileUrl(raw);
  const websiteSource = raw
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, " ")
    .replace(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Z0-9%_-]+(?:\s*-\s*[A-Z0-9%_-]+)*/gi, " ")
    .replace(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Z0-9_-]+(?:\s*-\s*[A-Z0-9_-]+)*(?:\/[A-Z0-9_.-]+)?/gi, " ");
  // "React.js"/"Node.js" look like domains to a naive regex. Skip
  // filename-style TLDs so a headline or skills token never wins the website.
  const websiteMatch = (websiteSource.match(/(?:https?:\/\/)?(?:www\.)?(?:[A-Z0-9-]+\.)+[A-Z]{2,}(?:\/[^\s|]*)?/gi) || [])
    .find((value) => !/\.(js|ts|jsx|tsx|py|css|html?|java|json|xml|md|rb|go|php|cs|cpp|sh|txt|ya?ml)$/i.test(value));
  // Header candidates are evaluated per segment — a merged contact row like
  // "DIVIKA PAI | Mobile: 0992... | E-Mail: x@y.com" still yields the name.
  const NAME_NOISE_RE = /@|https?:\/\/|www\.|linkedin\.com|github\.com|\b[\w-]+\.(?:com|net|org|io|co|dev|me|ai|in|us|uk)\b|:$|\d{3,}|(?:\D*\d){3,}|^(?:resume|curriculum vitae|curriculum vit[aá]e|cv|profile|personal details|contact|contact details|contact information|personal information|personal info)$/i;
  const NAME_BOILERPLATE_RE = /\b(resumes?|curriculum\s+vitae|sample|example|template|companion|genius|builder)\b/i;
  const NAME_LABEL_RE = /^(?:position\s+applied|applied\s+(?:for|position)|job\s+(?:title|position)|phone|mobile|tel|telephone|e-?mail|address|website|portfolio|linkedin|github|objective|summary|location|city|dob|date\s+of\s+birth|gender|nationality|father|mother|marital|passport|cnic|visa)\s*[:：]/i;
  const headerSegments = header.flatMap((line) =>
    // `#`, `§` and similar glyphs are frequent OCR noise for icons/bullets in
    // colored headers — treat them as separators so embedded City, ST and
    // contact details stay reachable.
    String(line).split(/\s*[|•·*#§]\s*|\s{3,}/).map((part) => part.trim()).filter(Boolean)
  );
  // Two-part names frequently render as two stacked header lines ("DANA" /
  // "LOWELL", "JESSICA" / "CLAIRE") — each line is a single capitalized
  // name-word on its own row, and OCR keeps them as separate segments.
  const loneNameWord = (segment) => /^[A-Z][A-Za-z'&-]{1,14}$/.test(segment) && !/^[A-Z]{2}$/.test(segment) && !NAME_NOISE_RE.test(segment) && !NAME_BOILERPLATE_RE.test(segment) && !NAME_LABEL_RE.test(segment) && !isPurePlaceLine(segment) && !SECTION_PATTERNS.some(([, pattern]) => pattern.test(segment));
  const stackedName = (() => {
    const splitLine = (line) => String(line || "").split(/\s*[|•·*#§]\s*|\s{3,}/).map((part) => part.trim()).filter(Boolean);
    for (let index = 0; index < Math.min(header.length, 4); index += 1) {
      const parts = splitLine(header[index]);
      // One visual name row with a column gap: "DANA | LOWELL". Require all
      // caps here — a title-case fragment pair is more likely a split place
      // or label than a name.
      if (parts.length >= 2 && parts.length <= 4 && parts.every((part) => loneNameWord(part) && /^[A-Z'&-]{3,14}$/.test(part))) return parts.join(" ");
      // Stacked rows: "JESSICA" / "CLAIRE" as separate lines — or sharing a
      // row with a rail heading ("CLAIRE | PROFILE"), so take each line's
      // first name-shaped segment.
      const next = splitLine(header[index + 1]);
      const firstA = parts.find(loneNameWord);
      const firstB = next.find(loneNameWord);
      if (firstA && firstB && (parts.length === 1 || next.length === 1)) return `${firstA} ${firstB}`;
    }
    return "";
  })();
  const nameCandidate = (explicitName?.[1] || "").trim() || stackedName || headerSegments.find((segment) =>
    segment.length >= 3 &&
    segment.length <= 58 &&
    // Names contain only letters, spaces and name punctuation — anything else
    // (/, >, =, stray OCR glyphs) marks a garbled heading or boilerplate line.
    !/[^\p{L}\s'.,-]/u.test(segment) &&
    !/^(?:and|the|an?|of|to|in|for|with|as|at|by|on) /.test(segment) &&
    !segment.endsWith("-") &&
    !(segment.includes(" ") && segment === segment.toLowerCase()) &&
    !NAME_NOISE_RE.test(segment) &&
    !NAME_BOILERPLATE_RE.test(segment) &&
    !NAME_LABEL_RE.test(segment) &&
    !isPurePlaceLine(segment) &&
    !/^(?:\d+\s+)?[\w' .-]+\b(?:street|st\.?|avenue|ave\.?|road|rd\.?|lane|ln\.?|drive|dr\.?|boulevard|blvd\.?|knolls|parkway|pkwy\.?|way|court|ct\.?|circle|terrace|place|block|phase|sector|colony|town|nagar|colony)\b/i.test(segment) &&
    !/\b(?:Pakistan|India|United States|United Kingdom|Canada|Australia|UAE|Dubai)\b/i.test(segment) &&
    !DATE_RANGE_RE.test(segment) &&
    !LONE_DATE_POINT_RE.test(segment)
  ) || "";
  // Fallback only: when the header yields no name, an email local part like
  // "alina.rudimenko@…" or "john-wood@…" can carry the name itself. Not used
  // to override a header pick — the header is the authoritative region.
  const emailName = (() => {
    const local = emailMatch?.[0]?.split("@")[0] || "";
    const tokens = local.split(/[._+\-]+/).filter((token) => /^[a-z]{2,15}$/i.test(token));
    if (tokens.length < 2 || tokens.length > 4) return "";
    const joined = tokens.map((token) => token[0].toUpperCase() + token.slice(1)).join(" ");
    return /^[A-Z][a-z'&-]+(?:\s+[A-Z][a-z'&-]+){1,3}$/.test(joined) ? joined : "";
  })();
  const finalName = nameCandidate || emailName;
  const headlineCandidate = explicitHeadline || headerSegments.find((segment) =>
    segment !== nameCandidate &&
    segment.length >= 3 &&
    segment.length <= 90 &&
    ROLE_WORD_RE.test(segment) &&
    !NAME_NOISE_RE.test(segment) &&
    !NAME_BOILERPLATE_RE.test(segment) &&
    !NAME_LABEL_RE.test(segment) &&
    !isPurePlaceLine(segment) &&
    !/\b(?:block|street|road|phase|sector|paragon city)\b/i.test(segment) &&
    !DATE_RANGE_RE.test(segment)
  ) || "";

  const summaryLines = (sections.summary || []).slice(0, 14);
  const summary = summaryLines.join(" ").replace(/\s+/g, " ").trim();
  // A resume whose experience heading was OCR-lost leaves its job records
  // inside the header region. A role line paired with a date range within
  // ±1 line is strong evidence of an unclaimed work section — split the
  // header there rather than dropping the records entirely. Fires whenever
  // the claimed experience section holds fewer than two dated lines (a
  // real work block almost always carries dates).
  const expDateLines = (sections.experience || []).filter((line) => extractDateRange(line)).length;
  if (expDateLines < 2 && (sections.header || []).length > 6) {
    const headerLines = sections.header;
    const startIndex = headerLines.findIndex((line, i) =>
      isLikelyEntryTitle(line, "experience")
      && (extractDateRange(line)
        || (i > 0 && extractDateRange(headerLines[i - 1]) && !isLikelyEntryTitle(headerLines[i - 1], "experience"))
        || (i + 1 < headerLines.length && extractDateRange(headerLines[i + 1]) && !isLikelyEntryTitle(headerLines[i + 1], "experience"))));
    if (startIndex >= 0) {
      const blockStart = startIndex > 0 && extractDateRange(headerLines[startIndex - 1])
        && !isLikelyEntryTitle(headerLines[startIndex - 1], "experience") ? startIndex - 1 : startIndex;
      sections.experience = (sections.experience || []).concat(headerLines.splice(blockStart));
    }
  }
  const experience = parseEntryBlocks(sections.experience || [], "experience").slice(0, 12);
  // Shared-employer layouts ("ABC BANK — 2008 to Present" heading a block of
  // "Role — dates" rows) leave the employer on the first record only. A
  // following record with a role and dates but no org line of its own
  // belongs to the same employer.
  const ownOrgLine = (record) => String(record.details || "").split("\n").some((line) =>
    ORG_WORD_RE.test(line) && line.length <= 70 && !ACTION_START_RE.test(line) && !THIRD_PERSON_START_RE.test(line));
  for (let i = 1; i < experience.length; i += 1) {
    const record = experience[i];
    const previous = experience[i - 1];
    if (!record.company && record.role && (record.start || record.end) && previous.company && !ownOrgLine(record)) {
      record.company = previous.company;
    }
  }
  // Auditor certifications ("Internal Auditor ISO 9001", "Lead Auditor API
  // Q2") carry role vocabulary that pulls cert-grid cells into Experience. A
  // bare auditor-standards record with no genuine job fields is a credential.
  const AUDITOR_CERT_RE = /\bauditor\b[^\n]*\b(?:api\s*q\d|iso\s*\d{3,}|iatf|asq|ts\s*\d{4}|o?hsas|as\s+per\b)/i;
  const auditorCerts = experience.filter((record) =>
    AUDITOR_CERT_RE.test(record.role || "")
    && !(record.company && ORG_WORD_RE.test(record.company)));
  if (auditorCerts.length) {
    for (const record of auditorCerts) {
      experience.splice(experience.indexOf(record), 1);
      (sections.certificates = sections.certificates || []).push(
        (record.role + (record.start || record.end ? " (" + [record.start, record.end].filter(Boolean).join(" - ") + ")" : ""))
          .replace(/^[.\s*•·]+/, "").replace(/[:\s]+$/, ""));
    }
  }
  // Two-column PDFs sometimes align a work date beside an education row.
  // If the exact same date range is present in Experience, do not duplicate
  // it onto an Education record unless it is independently listed there.
  const experienceDateKeys = new Set((sections.experience || [])
    .map((line) => extractDateRange(line))
    .filter(Boolean)
    .map((date) => date.start.toLowerCase() + "|" + date.end.toLowerCase()));
  const educationLines = (sections.education || []).map((line) => {
    const date = extractDateRange(line);
    if (!date || !experienceDateKeys.has(date.start.toLowerCase() + "|" + date.end.toLowerCase())) return line;
    return line.replace(DATE_RANGE_RE, " ").replace(/\s*\|\s*/g, " ").replace(/\s+/g, " ").trim();
  }).filter(Boolean);
  let education = parseEntryBlocks(educationLines, "education").slice(0, 8).map((record) => {
    const out = { ...record };
    const junkLead = /^[.·•«»'"*_—–\-|\s]+/;
    // A degree value that is a place ("Roanoke, VA"), a single bare word
    // ("Davis"), or punctuation junk is layout contamination, not a degree.
    if (out.degree) {
      const degree = out.degree.replace(junkLead, "").trim();
      // "Bachelor of Science: Biotechnology, Biotechnology" — the field tail
      // repeats after a comma; drop exact/suffix duplicates, and place or
      // date segments that belong to location/start-end rather than degree.
      const seenSegments = new Set();
      const rawSegments = degree.split(/\s*,\s*/).map((part) => part.replace(/[«»'"*_—–\-|\s]+$/, "").trim());
      const segments = [];
      for (let index = 0; index < rawSegments.length; index += 1) {
        const part = rawSegments[index];
        if (!part) continue;
        const pair = rawSegments[index + 1] ? part + ", " + rawSegments[index + 1] : null;
        if (isPurePlaceLine(part) || DATE_RANGE_RE.test(part) || LONE_DATE_POINT_RE.test(part) || /^[A-Z]{2}$/.test(part)
          || (pair && isPurePlaceLine(pair))) {
          if (pair && isPurePlaceLine(pair)) index += 1;
          continue;
        }
        const key = part.toLowerCase();
        if (seenSegments.has(key) || [...seenSegments].some((prev) => prev.endsWith(key))) continue;
        seenSegments.add(key);
        segments.push(part);
      }
      const deduped = segments.join(", ");
      if (!deduped || isPurePlaceLine(deduped) || (!DEGREE_RE.test(deduped) && deduped.split(/\s+/).filter(Boolean).length < 2)) out.degree = "";
      else out.degree = deduped;
    }
    if (out.school) {
      let school = out.school.replace(junkLead, "").trim();
      // "Middle school education" is a field of study, not an institution —
      // it carries no institutional anchor word at all.
      if (!out.degree && /\beducation\b/i.test(school) && !/\b(university|college|institute|academy|school\s+of)\b/i.test(school)) {
        out.degree = school;
        school = "";
      }
      out.school = school;
    }
    return out;
  });
  const projects = parseProjectEntries(sections.projects || []);
  const skills = extractSkillItems(sections.skills || []);
  // Wrapped certificate rows merge into one credential: a line that is only a
  // date, only a place, starts lowercase, or completes an open parenthesis
  // continues the previous certificate.
  // "Certifications: UI/UX for Beginners · Python (Intermediate)" — middot
  // and bullet separators delimit distinct credentials on one line.
  const certLines = (sections.certificates || [])
    .flatMap((line) => splitOutsideParentheses(line, /\s*[·•]\s*/))
    .map((line) => line.trim()).filter(Boolean);
  // "Certification in …" rows that landed inside an Education section are
  // credentials, not degrees — reclassify them where they belong.
  const eduCertSpill = education.filter((entry) => /^(?:on[- ]?going\s+)?certifications?\b/i.test(entry.degree || "") && !entry.school);
  if (eduCertSpill.length) {
    certLines.push(...eduCertSpill.map((entry) => entry.degree));
    education = education.filter((entry) => !eduCertSpill.includes(entry));
  }
  const mergedCerts = [];
  certLines.forEach((line) => {
    const previous = mergedCerts[mergedCerts.length - 1];
    const prevOpen = previous ? (previous.match(/[([{]/g) || []).length > (previous.match(/[)\]}]/g) || []).length : false;
    const continuation = previous && (
      prevOpen ||
      /^[a-z(,;]/.test(line) ||
      LONE_DATE_POINT_RE.test(line) ||
      /^[A-Z][A-Za-z'.]+(?:\s+[A-Z][A-Za-z'.]+){0,3}\s*,\s*[A-Z]{2}\s*(?:[/|]?\s*(?:19|20)\d{2})?$/.test(line)
    );
    if (continuation) mergedCerts[mergedCerts.length - 1] += " " + line;
    else mergedCerts.push(line);
  });
  // Issuers sit on their own line under the credential name ("Adult
  // Education Centre Chicago, IL / 2017" under "TEACHING ASSISTANT COURSE").
  // A line dominated by issuer vocabulary attaches to the previous cert.
  const ISSUER_WORD_RE = /\b(centres?|centers?|institutes?|institutions?|colleges?|universit(?:y|ies)|academ(?:y|ies|ics)|schools?|boards?|associations?|councils?|societ(?:y|ies)|foundations?|corporations?|compan(?:y|ies)|inc|llc|ltd|gmbh|agencies|departments?|bureaus?|amazon|google|microsoft|apple|meta|ibm|cisco|oracle|pmi|axelos|isc2|comptia|coursera|udemy|edx|udacity|pluralsight|linkedin|skillsoft|hubspot|salesforce|adobe|autodesk|red\s?hat|linux|aws|azure|gcp|cambridge|oxford|harvard|stanford|mit|ielts|toefl|ets|pearson|vue|prometric|online|trainings?|learnings?|bootcamps?|codecademy|freecodecamp|kaggle|datacamp|courses?)\b/i;
  const groupedCerts = [];
  mergedCerts.forEach((line) => {
    const previous = groupedCerts[groupedCerts.length - 1];
    if (previous && ISSUER_WORD_RE.test(line) && !/\bcertif(?:ied|icate|ication|ications)|diploma|licensed?\b/i.test(line)) {
      groupedCerts[groupedCerts.length - 1] += " ~~ " + line;
    } else {
      groupedCerts.push(line);
    }
  });
  const certificates = groupedCerts.slice(0, 12).map((entry) => {
    const [line, ...issuerParts] = entry.split(" ~~ ");
    let name = line.trim();
    let issuer = issuerParts.join(" ").trim();
    // "Adult Education Centre Chicago, IL / 2017" — the issuer tail carries
    // the credential year as well.
    const issuerDate = issuer.match(/\s*[/|]?\s*\b((?:19|20)\d{2}x*)\s*$/);
    const issuerDateValue = issuerDate ? issuerDate[1] : "";
    if (issuerDate) issuer = issuer.replace(/\s*[/|]?\s*\b(?:19|20)\d{2}x*\s*$/, "").trim();
    const dateMatch = name.match(/\b((?:19|20)\d{2}x*)\b/);
    const urlMatch = name.match(/https?:\/\/\S+|www\.\S+/i);
    const link = urlMatch ? urlMatch[0] : "";
    if (urlMatch) name = name.replace(urlMatch[0], " ").trim();
    // "AWS Certified DevOps — Amazon Web Services" / "PMP (PMI)" — but a
    // level/edition paren ("Python (Intermediate)", "AWS (v2)") belongs to
    // the credential name, not the issuing body.
    const issuerSplit = name.match(/^(.+?)\s+[—–-]\s+(.+)$/) || name.match(/^(.+?)\s*\(([^()]{3,60})\)\s*$/);
    if (issuerSplit && !/^\d/.test(issuerSplit[2])
      && !/^(?:beginners?|intermediate|advanced|expert|basic|elementary|proficient|native|fluent|intro(?:ductory)?|foundation(?:al)?|fundamentals?|essentials?|professional|associate|specialist|level\s*\w+|part\s*\w+|i{1,3}|iv|vi{0,3}|x|vol(?:ume)?\.?\s*\w+|edition|ed\.?|ver(?:sion)?\.?\s*\w+|v\d+|module\s*\w+|series|track|exam|course|badge|recertification|renewal|update|upgrade|refresher)$/i.test(issuerSplit[2].trim())) {
      name = issuerSplit[1].trim();
      issuer = issuer ? issuer + " " + issuerSplit[2].trim() : issuerSplit[2].trim();
    }
    return { name: name.replace(/[,\s]+$/, ""), issuer: issuer.replace(/[,\s]+$/, ""), date: (dateMatch && dateMatch[1]) || issuerDateValue, link };
  });
  // Dot leaders ("Hindi ..... Native") separate a language from its level.
  const languages = (sections.languages || [])
    .join(" | ")
    .replace(/\s*\.{2,}\s*/g, " — ")
    .split(/[,;|•·]\s*|\n/)
    .map((item) => {
      const clean = item.trim().replace(/^[~»›▸‹•●▪◦‣*·\-–—]+\s*/, "").replace(/[:：]\s*$/, "").trim();
      // "Fluent in Spanish" / "Native Spanish" normalize to "Spanish — Fluent"
      // so the strict language-entry check below accepts inverted forms.
      const inverted = clean.match(/^(native|fluent|professional|intermediate|basic|conversational|bilingual|elementary|proficient|mother tongue|cefr\s+[a-c][12]|[a-c][12])\s+(?:in|speaking|speaker of|speaker)\s+(.+)$/i)
        || clean.match(/^(native|fluent|professional|intermediate|basic|conversational|bilingual|elementary|proficient|mother tongue|cefr\s+[a-c][12]|[a-c][12])\s+(.+)$/i);
      if (inverted && isLanguageEntry(inverted[2])) return inverted[2].trim() + " — " + inverted[1].trim();
      return clean;
    })
    // A languages-section item that is not language-shaped ("Advanced Excel",
    // "reducing the time spent") is column bleed, not a language.
    .filter((item) => isLanguageEntry(item)).slice(0, 12);
  // Language cells that landed under a skills heading are recovered here —
  // they were already excluded from skills by extractSkillItems.
  extractSkillLanguageItems(sections.skills || []).forEach((entry) => {
    if (languages.length < 12 && !languages.some((lang) => lang.toLowerCase() === entry.toLowerCase())) languages.push(entry);
  });
  const interests = parseSimpleList(sections.interests || [], true, 30);
  const achievements = parseSimpleList(sections.achievements || [], false, 30);
  const profile = {
    ...existingProfile,
    fullName: finalName || existingProfile.fullName || "",
    headline: headlineCandidate || existingProfile.headline || "",
    email: emailMatch ? emailMatch[0] : "",
    phone: phoneMatch ? phoneMatch.trim() : "",
    linkedin: linkedinMatch ? linkedinMatch[0].replace(/\s/g, "").replace(/^https?:\/\//i, "").replace(/^www\./i, "") : "",
    github,
    website: extractLabeledValue(raw, ["portfolio", "website", "personal website"]) || websiteMatch || "",
    location: explicitLocation || (() => {
      const stripContact = (line) => String(line || "")
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, " ")
        .replace(/https?:\/\/\S+|www\.\S+/gi, " ")
        .replace(/\+?\d[\d .()/-]{7,}\d/g, " ")
        .replace(/\s+/g, " ").trim();
      const segments = header.flatMap((line) =>
        stripContact(line).split(/\s*[|•·*#§]\s*/).map((part) => part.trim()).filter(Boolean)
      );
      // 1. A segment that is only a place: "New York, NY", "Karachi, Pakistan".
      const pure = segments.find((segment) => isPurePlaceLine(segment) && segment !== nameCandidate);
      if (pure) return pure;
      // 2. A "City, ST"/"City, Country" tail on an address line:
      //    "123 Elm Street • College Park, MD 20741" → "College Park, MD".
      //    Postal tails cover US ZIP, Canadian "K1A 0B1", UK "SW1A 1AA",
      //    and Dutch "1234 AB" shapes.
      const POSTAL_TAIL = String.raw`(?:\s+(?:\d{4,6}(?:-\d{4})?|\d{4}\s?[A-Z]{2}|[A-Z]\d[A-Z]\s?\d[A-Z]\d|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}))?`;
      for (const segment of segments) {
        const tail = segment.match(new RegExp("([A-Z][A-Za-z'.]+(?:\\s+[A-Z][A-Za-z'.]+){0,3})\\s*,\\s*([A-Z]{2})" + POSTAL_TAIL + "$"))
          || (() => {
            const m = segment.match(/([A-Z][A-Za-z'.]+(?:\s+[A-Z][A-Za-z'.]+){0,3})\s*,\s*([A-Z][A-Za-z'.]+(?:\s+[A-Z][A-Za-z'.]+){0,3})\s*$/);
            return m && COUNTRY_RE.test(m[2].trim()) ? m : null;
          })();
        if (tail && tail[1] && !/^(street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd|knolls|parkway|pkwy|way|court|ct|block|phase|sector|floor|suite|apt|apartment|house|flat|nagar|colony|town|village)$/i.test(tail[1].trim().split(/\s+/).pop())) {
          const location = tail[1].trim() + ", " + tail[2].trim();
          if (location !== nameCandidate) return location;
        }
      }
      return existingProfile.location || "";
    })(),
    summary: summary || "",
  };
  const resume = {
    ...existing,
    title: "Imported resume",
    profile,
    experience: experience.length ? experience : [],
    education: education.length ? education : [],
    projects: projects.length ? projects : [],
    skills,
    languages,
    certificates,
    interests,
    achievements,
  };
  const detected = {
    name: Boolean(profile.fullName),
    github: Boolean(profile.github),
    email: Boolean(profile.email),
    phone: Boolean(profile.phone),
    summary: Boolean(profile.summary),
    experience: experience.length,
    education: education.length,
    projects: projects.length,
    skills: skills.length,
    certificates: certificates.length,
    languages: languages.length,
    interests: interests.length,
    achievements: achievements.length,
  };
  const sectionTotal = [detected.summary, detected.experience, detected.education, detected.projects, detected.skills, detected.certificates, detected.languages, detected.interests, detected.achievements].filter(Boolean).length;
  const identityFound = detected.name || detected.email || detected.phone || detected.github;
  const contentFound = sectionTotal > 0;
  const warnings = [];
  if (!detected.name) warnings.push("A clear name was not detected. Add it manually before exporting.");
  if (!detected.experience) warnings.push("No work-experience section was confidently detected.");
  if (!detected.education) warnings.push("No education section was confidently detected.");
  if (!detected.skills) warnings.push("No skills section was confidently detected.");
  if (!detected.email && !detected.phone) warnings.push("No email address or phone number was detected.");

  // ---- Evidence trail -----------------------------------------------------
  // Every populated field keeps the source line it came from, the page it
  // was read on (when page metadata is supplied), the extraction method and
  // a confidence score. Fields that could not be identified are flagged in
  // `review` — empty is honest; guessing would be fabrication.
  const pageTexts = Array.isArray(meta?.pageTexts) ? meta.pageTexts : null;
  const probePage = (needle) => {
    const text = String(needle || "").toLowerCase().replace(/\s+/g, " ").trim().slice(0, 40);
    if (!pageTexts || !text) return null;
    const index = pageTexts.findIndex((page) => page.toLowerCase().replace(/\s+/g, " ").includes(text));
    return index >= 0 ? index + 1 : null;
  };
  const findSourceLine = (haystack, value) => {
    const probe = String(value || "").toLowerCase().replace(/\s+/g, " ").trim();
    if (!probe) return "";
    const hit = (haystack || []).find((line) => line.toLowerCase().replace(/\s+/g, " ").includes(probe.slice(0, 30)));
    return hit || "";
  };
  const ev = (value, haystack, method, confidence) => {
    const sourceText = findSourceLine(haystack, value);
    return {
      value,
      sourceText,
      page: probePage(value) ?? probePage(sourceText),
      method,
      confidence: value ? confidence : 0,
    };
  };
  const evidence = {};
  const review = [];
  const flag = (field, reason, sourceLine) => review.push({ field, reason, sourceLine: sourceLine || "" });
  const expLines = sections.experience || [];
  const eduLines = sections.education || [];
  const projLines = sections.projects || [];
  const certificationLines = sections.certificates || [];
  const contactLines = [...header, ...(sections.contact || [])];
  evidence["profile.fullName"] = ev(profile.fullName, contactLines, nameCandidate ? "header-segment" : "email-local-part", nameCandidate ? 0.9 : 0.5);
  if (!profile.fullName) flag("profile.fullName", "No clear name detected — add it manually.");
  else if (!nameCandidate) flag("profile.fullName", "Name inferred from the email address — verify it is correct.");
  evidence["profile.headline"] = ev(profile.headline, contactLines, "header-segment", 0.85);
  evidence["profile.email"] = ev(profile.email, raw.split("\n"), "regex", 0.95);
  evidence["profile.phone"] = ev(profile.phone, raw.split("\n"), "regex", 0.9);
  if (!profile.email && !profile.phone) flag("profile.email", "No email address or phone number was detected.");
  evidence["profile.location"] = ev(profile.location, contactLines, "place-regex", 0.8);
  evidence["profile.summary"] = ev(profile.summary, sections.summary || [], "section", 0.85);
  experience.forEach((item, index) => {
    const roleSource = findSourceLine(expLines, item.role);
    evidence[`experience.${index}.role`] = ev(item.role, expLines, "entry-title", 0.75);
    evidence[`experience.${index}.company`] = ev(item.company, expLines, "entry-org", 0.7);
    evidence[`experience.${index}.dates`] = {
      value: [item.start, item.end].filter(Boolean).join(" – ") || "",
      sourceText: roleSource,
      page: probePage(roleSource),
      method: "date-range",
      confidence: item.start || item.end ? 0.9 : 0,
    };
    if (!item.company) flag(`experience.${index}.company`, "Employer not detected — verify this entry.", roleSource);
  });
  education.forEach((item, index) => {
    evidence[`education.${index}.degree`] = ev(item.degree, eduLines, "degree-line", 0.7);
    evidence[`education.${index}.school`] = ev(item.school, eduLines, "institution", 0.7);
    if (!item.degree) flag(`education.${index}.degree`, "Degree not detected — verify this record.", findSourceLine(eduLines, item.school));
    if (!item.school) flag(`education.${index}.school`, "Institution not detected — verify this record.", findSourceLine(eduLines, item.degree));
  });
  projects.forEach((item, index) => {
    evidence[`projects.${index}.name`] = ev(item.name, projLines, "entry-title", 0.75);
    if (item.technologies) evidence[`projects.${index}.technologies`] = ev(item.technologies, projLines, "tech-list", 0.7);
  });
  certificates.forEach((item, index) => {
    evidence[`certificates.${index}.name`] = ev(item.name, certificationLines, "cert-name", 0.75);
    evidence[`certificates.${index}.issuer`] = ev(item.issuer, certificationLines, "cert-issuer", 0.65);
    if (!item.issuer) flag(`certificates.${index}.issuer`, "Issuer not detected — verify this credential.", findSourceLine(certificationLines, item.name));
  });
  evidence.skills = { value: skills, count: skills.length, method: "skill-list", confidence: skills.length ? 0.8 : 0 };
  evidence.languages = { value: languages, count: languages.length, method: "list", confidence: languages.length ? 0.75 : 0 };
  const confidenceValues = Object.values(evidence)
    .flatMap((entry) => (entry && typeof entry === "object" && "confidence" in entry ? [entry.confidence] : []))
    .filter((value) => value > 0);
  const meanConfidence = confidenceValues.length
    ? Math.round((confidenceValues.reduce((a, b) => a + b, 0) / confidenceValues.length) * 100) / 100
    : 0;

  const report = {
    characters: raw.length,
    rawPreview: raw.slice(0, 6000),
    detected,
    headingLines,
    warnings,
    evidence,
    review,
    confidence: meanConfidence,
    ocr: Boolean(meta?.ocrAttempted),
    valid: raw.length >= 80 && contentFound && (identityFound || sectionTotal >= 2),
    message: raw.length < 80
      ? "The file contains too little readable text to safely build a resume."
      : !contentFound
        ? "Resume sections could not be identified. Try a text-based PDF, DOCX or paste the resume text."
        : !identityFound && sectionTotal < 2
          ? "We could not identify enough resume information. Check the file and try again."
          : "",
  };
  return { resume, report };
}

export function importLinkedInRows(files, base) {
  if (!files.length) throw new Error("Choose at least one LinkedIn CSV export file.");
  const result = { ...base, profile: { ...base.profile } };
  const experience = [];
  const education = [];
  const skills = [];
  const certificates = [];
  const importedParts = [];
  files.forEach(({ name, rows }) => {
    const label = name.toLowerCase();
    if (!rows.length) throw new Error(name + " is empty or could not be read as CSV.");
    const headers = Object.keys(rows[0] || {});
    const has = (keys) => keys.some((key) => headers.some((header) => header.toLowerCase().replace(/[^a-z0-9]/g, "") === key.toLowerCase().replace(/[^a-z0-9]/g, "")));
    if (label.includes("profile")) {
      if (!has(["First Name", "Last Name", "Headline", "Summary"])) throw new Error(name + " does not look like a LinkedIn Profile export.");
      const profile = rows.find((row) => getValue(row, ["First Name", "Last Name", "Headline", "Summary"])) || rows[0];
      const first = getValue(profile, ["First Name"]);
      const last = getValue(profile, ["Last Name"]);
      const linkedInWebsites = getValue(profile, ["Websites", "Website"]);
      const importedGithub = extractGithubProfileUrl(linkedInWebsites);
      const portfolioWebsite = String(linkedInWebsites || "").split(/[\s,;]+/).find((value) => value && !/github\.com/i.test(value)) || "";
      result.profile = {
        ...result.profile,
        fullName: [first, last].filter(Boolean).join(" ") || result.profile.fullName,
        headline: getValue(profile, ["Headline"]) || result.profile.headline,
        summary: getValue(profile, ["Summary"]) || result.profile.summary,
        location: getValue(profile, ["Geo Location", "Location"]) || result.profile.location,
        website: portfolioWebsite || result.profile.website,
        github: importedGithub || result.profile.github,
      };
      importedParts.push("Profile");
    } else if (label.includes("email")) {
      if (!has(["Email Address", "Email"])) throw new Error(name + " does not contain a recognized LinkedIn email column.");
      const emailRow = rows.find((row) => getValue(row, ["Email Address", "Email"]));
      result.profile.email = getValue(emailRow, ["Email Address", "Email"]) || result.profile.email;
      importedParts.push("Email address");
    } else if (label.includes("phone")) {
      if (!has(["Number", "Phone Number", "Phone"])) throw new Error(name + " does not contain a recognized LinkedIn phone column.");
      const phoneRow = rows.find((row) => getValue(row, ["Number", "Phone Number", "Phone"]));
      result.profile.phone = getValue(phoneRow, ["Number", "Phone Number", "Phone"]) || result.profile.phone;
      importedParts.push("Phone number");
    } else if (label.includes("position") || label.includes("experience")) {
      if (!has(["Title", "Company Name"])) throw new Error(name + " is missing LinkedIn position columns.");
      rows.forEach((item) => {
        const role = getValue(item, ["Title", "Position"]);
        const company = getValue(item, ["Company Name", "Company"]);
        if (role || company) experience.push({
          role, company,
          location: getValue(item, ["Location"]),
          start: getValue(item, ["Started On", "Start Date"]),
          end: getValue(item, ["Finished On", "End Date"]) || "",
          details: getValue(item, ["Description"]),
        });
      });
      importedParts.push("Positions");
    } else if (label.includes("education")) {
      if (!has(["School Name", "Degree Name", "Field Of Study"])) throw new Error(name + " is missing LinkedIn education columns.");
      rows.forEach((item) => {
        const degree = getValue(item, ["Degree Name", "Degree"]);
        const school = getValue(item, ["School Name", "School"]);
        if (degree || school) education.push({
          degree: [degree, getValue(item, ["Field Of Study"])].filter(Boolean).join(" — "),
          school,
          location: "",
          start: getValue(item, ["Start Date", "Started On"]),
          end: getValue(item, ["End Date", "Finished On"]),
          details: getValue(item, ["Notes", "Activities"]),
        });
      });
      importedParts.push("Education");
    } else if (label.includes("skill")) {
      if (!has(["Name", "Skill"])) throw new Error(name + " is missing LinkedIn skill columns.");
      rows.forEach((item) => {
        const skill = getValue(item, ["Name", "Skill"]);
        if (skill && !skills.some((current) => current.toLowerCase() === skill.toLowerCase())) skills.push(skill);
      });
      importedParts.push("Skills");
    } else if (label.includes("certification")) {
      if (!has(["Name", "Authority", "Company"])) throw new Error(name + " does not look like a LinkedIn certification export.");
      rows.forEach((item) => {
        const certificate = getValue(item, ["Name"]);
        if (certificate) certificates.push({
          name: certificate,
          issuer: getValue(item, ["Authority", "Company"]),
          date: getValue(item, ["Started On", "Issue Date"]),
          link: getValue(item, ["Url", "URL"]),
        });
      });
      importedParts.push("Certifications");
    } else {
      throw new Error(name + " is not a recognized LinkedIn export. Select Profile, Positions, Education, Skills, Email Addresses or Certifications CSV files.");
    }
  });
  result.experience = experience;
  result.education = education;
  result.skills = skills;
  result.certificates = certificates;
  const meaningful = [
    result.profile.fullName, result.profile.headline, result.profile.summary,
    experience.length, education.length, skills.length, certificates.length,
  ].filter(Boolean).length;
  if (meaningful < 2) throw new Error("LinkedIn CSV files were read, but too little profile information was found. Include Profile and at least one other export such as Positions, Education or Skills.");
  return {
    resume: result,
    report: {
      source: "LinkedIn CSV export",
      importedParts,
      detected: {
        name: Boolean(result.profile.fullName),
        email: Boolean(result.profile.email),
        phone: Boolean(result.profile.phone),
        github: Boolean(result.profile.github),
        summary: Boolean(result.profile.summary),
        experience: experience.length,
        education: education.length,
        projects: 0,
        skills: skills.length,
        certificates: certificates.length,
        languages: 0,
      },
      warnings: [
        "LinkedIn data exports do not include every profile field. Review contact details, dates and descriptions before using this resume.",
        ...(experience.length ? [] : ["No positions were detected in the selected files."]),
        ...(education.length ? [] : ["No education entries were detected in the selected files."]),
      ],
      valid: true,
      characters: 0,
    },
  };
}

export function validateResumeJson(payload, base) {
  const candidate = payload?.resume || payload?.data?.resume || payload;
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
    throw new Error("This JSON file does not contain a resume object.");
  }
  const hasResumeFields = ["profile", "experience", "education", "projects", "skills", "languages", "certificates", "interests"].some((key) => Object.prototype.hasOwnProperty.call(candidate, key));
  if (!hasResumeFields) throw new Error("This JSON file is not a NovexaHub resume backup.");
  const resume = safeResume({
    ...candidate,
    id: base.id,
    profile: candidate.profile || base.profile,
    experience: Array.isArray(candidate.experience) ? candidate.experience : [],
    education: Array.isArray(candidate.education) ? candidate.education : [],
    projects: Array.isArray(candidate.projects) ? candidate.projects : [],
    skills: Array.isArray(candidate.skills) ? candidate.skills : [],
    languages: Array.isArray(candidate.languages) ? candidate.languages : [],
    certificates: Array.isArray(candidate.certificates) ? candidate.certificates : [],
    interests: Array.isArray(candidate.interests) ? candidate.interests : [],
  });
  const detected = {
    name: Boolean(resume.profile.fullName),
    email: Boolean(resume.profile.email),
    phone: Boolean(resume.profile.phone),
    github: Boolean(resume.profile.github),
    summary: Boolean(resume.profile.summary),
    experience: resume.experience.length,
    education: resume.education.length,
    projects: resume.projects.length,
    skills: resume.skills.length,
    certificates: resume.certificates.length,
    languages: resume.languages.length,
  };
  const meaningful = Object.values(detected).filter(Boolean).length;
  if (meaningful < 2) throw new Error("The resume backup is valid JSON but contains too little resume information.");
  return {
    resume: { ...base, ...resume, id: base.id },
    report: {
      source: "NovexaHub JSON backup",
      importedParts: ["Resume data"],
      detected,
      warnings: ["Review all sections and links after restoring this backup."],
      valid: true,
      characters: 0,
    },
  };
}

/**
 * Reconstruct ordered text lines from a PDF.js textContent item list.
 * `items` are raw PDF.js TextItem objects ({str, transform, width, ...}).
 * `annotations` are raw PDF.js link annotations (optional — used to keep
 * hyperlink destinations next to their visible labels).
 * Returns { lines, columnDetected } where lines are ready for
 * normalizeResumeLines / splitResumeSections.
 */
export function pdfPageToLines(contentItems, annotations, viewportWidth) {
  const positioned = (contentItems || [])
    .filter((item) => typeof item.str === "string" && item.str.trim())
    .map((item) => ({
      text: item.str.trim(),
      x: Number(item.transform?.[4] || 0),
      y: Number(item.transform?.[5] || 0),
      width: Number(item.width || 0),
      height: Math.abs(Number(item.transform?.[3] || item.transform?.[0] || 10)),
    }));

  // PDF.js text extraction does not include hyperlink destinations. Read
  // link annotations and attach each URL to the visible linked label so
  // project, GitHub, portfolio and app-store links survive PDF import.
  (annotations || [])
    .filter((annotation) => annotation.subtype === "Link" && (annotation.url || annotation.unsafeUrl))
    .forEach((annotation) => {
      const url = String(annotation.url || annotation.unsafeUrl || "").trim();
      const rect = annotation.rect || [];
      if ((!url.startsWith("http://") && !url.startsWith("https://")) || rect.length !== 4) return;
      const left = Math.min(rect[0], rect[2]);
      const right = Math.max(rect[0], rect[2]);
      const bottom = Math.min(rect[1], rect[3]);
      const top = Math.max(rect[1], rect[3]);
      const match = positioned
        .filter((item) => item.x <= right + 3 && item.x + item.width >= left - 3 && item.y >= bottom - 4 && item.y <= top + 4)
        .sort((a, b) => Math.abs(a.y - (bottom + top) / 2) - Math.abs(b.y - (bottom + top) / 2))[0];
      if (match) {
        if (!match.text.includes(url)) match.text += " " + url;
      } else {
        positioned.push({ text: url, x: left, y: bottom, width: Math.max(1, right - left), height: Math.max(1, top - bottom) });
      }
    });

  return positionedToLines(positioned, viewportWidth);
}

/**
 * Convert OCR word boxes into pdf.js-style positioned items so the shared
 * line/column builder treats both text sources identically.
 * `words` items need { text, bbox: {x0, y0, x1, y1}, confidence? } in pixel
 * space of the rendered canvas; `scale` maps pixels back to PDF units and
 * `pageHeight` flips the y axis into PDF's bottom-up user space. The y value
 * approximates the glyph baseline so row clustering matches pdf.js items.
 */
export function ocrWordsToPositioned(words, pageHeight, scale) {
  const s = Number(scale) || 1;
  const height = Number(pageHeight) || 0;
  return (words || [])
    .filter((word) => word && String(word.text || "").trim())
    .map((word) => {
      const box = word.bbox || word;
      const x0 = Number(box.x0 ?? box.x ?? 0) / s;
      const y0 = Number(box.y0 ?? box.y ?? 0) / s;
      const x1 = Number(box.x1 ?? box.x0 ?? 0) / s;
      const y1 = Number(box.y1 ?? box.y0 ?? 0) / s;
      return {
        text: String(word.text).trim(),
        x: x0,
        y: Math.max(0, height - Math.max(y0, y1)),
        width: Math.max(1, x1 - x0),
        height: Math.max(1, y1 - y0),
        conf: Number.isFinite(word.confidence) ? word.confidence : undefined,
      };
    });
}

/**
 * Reconstruct ordered text lines from positioned text items
 * ({text, x, y, width, height}) regardless of source — PDF.js text runs,
 * OCR word boxes, or unit-test fixtures. `y` follows PDF convention
 * (bottom-up, near the glyph baseline). Returns { lines, columnDetected }.
 */
export function positionedToLines(positioned, viewportWidth, debug) {
  positioned.sort((a, b) => (b.y - a.y) || (a.x - b.x));
  const rows = [];
  positioned.forEach((item) => {
    // Row membership by vertical-span overlap: pdf.js items on a line share a
    // baseline, but OCR word boxes for one visual row vary in height (mixed
    // fonts, icon glyphs), so baseline distance alone fragments headers into
    // separate rows. Two items belong together when their spans overlap by at
    // least half of the smaller span, with a baseline-proximity fallback.
    const itemHeight = Math.max(1, item.height || 0);
    const row = rows.find((candidate) => {
      const rowHeight = Math.max(1, candidate.height || 0);
      const overlap = Math.min(candidate.y + rowHeight, item.y + itemHeight) - Math.max(candidate.y, item.y);
      if (overlap >= Math.min(rowHeight, itemHeight) * 0.5) return true;
      return Math.abs(candidate.y - item.y) <= Math.max(2.2, Math.min(itemHeight, 14) * 0.22);
    });
    if (!row) {
      rows.push({ y: item.y, height: itemHeight, items: [item] });
    } else {
      const top = Math.max(row.y + row.height, item.y + itemHeight);
      row.y = Math.min(row.y, item.y);
      row.height = Math.max(1, top - row.y);
      row.items.push(item);
    }
  });
  rows.sort((a, b) => (b.y + b.height) - (a.y + a.height));

  // Un-weave rows where two text flows were clustered into one: a small-
  // font line nested inside a taller row's vertical span (or bridged by
  // an oversize box) shares the row and scrambles word order. Items on
  // one visual line share a baseline — a baseline gap > ~55% of the
  // median height splits the row. Tall "bridge" items (logos, drop caps,
  // merged glyph boxes) join the cluster nearest their centre.
  const medianHeight = (list) => {
    const hs = list.map((item) => Math.max(1, item.height || 0)).sort((a, b) => a - b);
    return hs[Math.floor(hs.length / 2)] || 1;
  };
  const toSubRow = (list) => {
    let top = -Infinity;
    let bottom = Infinity;
    list.forEach((item) => {
      top = Math.max(top, item.y + (item.height || 0));
      bottom = Math.min(bottom, item.y);
    });
    return { y: bottom, height: Math.max(1, top - bottom), items: list };
  };
  const splitRowByBaseline = (row) => {
    const items = row.items;
    if (items.length < 4) return [row];
    const med = medianHeight(items);
    const sorted = [...items].sort((a, b) => a.y - b.y);
    const groups = [[sorted[0]]];
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i].y - sorted[i - 1].y > med * 0.55) groups.push([]);
      groups[groups.length - 1].push(sorted[i]);
    }
    if (groups.length < 2 || groups.some((g) => g.length < 2)) return [row];
    // Reassign bridge items: a box much taller than the median straddles
    // clusters — it belongs with the baseline nearest its centre.
    const bridges = groups.flat().filter((item) => Math.max(1, item.height || 0) > med * 1.8);
    bridges.forEach((item) => {
      const means = groups.map((g) => g.filter((other) => !bridges.includes(other)))
        .map((g) => (g.length ? g.reduce((s, other) => s + other.y, 0) / g.length : -Infinity));
      const centre = item.y + (item.height || 0) / 2;
      let best = 0;
      let bestDist = Infinity;
      means.forEach((mean, gi) => {
        const dist = Math.abs(mean - centre);
        if (dist < bestDist) { bestDist = dist; best = gi; }
      });
      groups.forEach((g, gi) => {
        const at = g.indexOf(item);
        if (gi === best && at < 0) g.push(item);
        if (gi !== best && at >= 0) g.splice(at, 1);
      });
    });
    return groups.map(toSubRow);
  };
  const wovenRows = rows.splice(0);
  wovenRows.forEach((row) => rows.push(...splitRowByBaseline(row)));
  rows.sort((a, b) => (b.y + b.height) - (a.y + a.height));

  const makeLine = (items) => {
    const sorted = [...items].sort((a, b) => a.x - b.x);
    let line = "";
    let previousRight = null;
    sorted.forEach((item) => {
      if (previousRight !== null && item.x - previousRight > 20) line += " | ";
      else if (line && !/\s$/.test(line)) line += " ";
      line += item.text;
      previousRight = item.x + item.width;
    });
    return line.trim();
  };

  // Column geometry: columns are vertical x-bands separated by gutters —
  // x-ranges almost no text item spans. Detected from the occupancy
  // histogram of item intervals, so it works for variable column widths,
  // narrow sidebars and sparse rails without a start-count minimum.
  const detectGutters = (bandRows) => {
    let minX = Infinity;
    let maxX = -Infinity;
    bandRows.forEach((row) => row.items.forEach((item) => {
      minX = Math.min(minX, item.x);
      maxX = Math.max(maxX, item.x + item.width);
    }));
    const span = maxX - minX;
    if (!Number.isFinite(span) || span < 130) return [];
    const step = 3;
    const bins = new Array(Math.ceil(span / step) + 1).fill(0);
    bandRows.forEach((row) => row.items.forEach((item) => {
      const i0 = Math.max(0, Math.floor((item.x - minX) / step));
      const i1 = Math.min(bins.length - 1, Math.ceil((item.x + item.width - minX) / step));
      for (let i = i0; i <= i1; i += 1) bins[i] += 1;
    }));
    const peak = Math.max(...bins);
    if (!peak) return [];
    const thresh = Math.max(1, Math.ceil(peak * 0.05));
    const gutters = [];
    let run = -1;
    for (let i = 0; i <= bins.length; i += 1) {
      if (i < bins.length && bins[i] <= thresh) {
        if (run < 0) run = i;
      } else if (run >= 0) {
        const width = (i - run) * step;
        const cx = minX + (run + (i - run) / 2) * step;
        // Interior only — a column cut must leave real content on both
        // sides, so require ≥2 rows entirely left and entirely right of
        // the void.
        const leftRows = bandRows.filter((row) => row.items.some((item) => item.x + item.width <= minX + run * step)).length;
        const rightRows = bandRows.filter((row) => row.items.some((item) => item.x >= minX + i * step)).length;
        if (width >= 14 && leftRows >= 2 && rightRows >= 2 && cx > minX + span * 0.1 && cx < maxX - span * 0.1) {
          gutters.push({ x: cx, width });
        }
        run = -1;
      }
    }
    // Strongest first; at most two gutters (three columns). Deeper nesting
    // is rare in resumes and over-splitting is worse than merging.
    return gutters.sort((a, b) => b.width - a.width).slice(0, 2).map((g) => g.x).sort((a, b) => a - b);
  };

  // A row is "spanning" when one of its items crosses a gutter — a
  // full-width heading or paragraph, not a multi-column row.
  const rowSpansGutter = (row, gutters) =>
    gutters.some((g) => row.items.some((item) => item.x < g - 4 && item.x + item.width > g + 4));

  // Which column band an item belongs to (by its center when it straddles).
  const colOf = (item, gutters) => {
    const cx = item.x + item.width / 2;
    let column = 0;
    gutters.forEach((g) => { if (cx >= g) column += 1; });
    return column;
  };

  // A "rail" is a field strip riding alongside the main column — aligned
  // dates, places, links, phones — not an independent column. Its cells
  // merge back into the row they annotate (as a "|" cell) instead of
  // forming a separate emitted column.
  const isRailColumn = (colRows, otherYs) => {
    if (colRows.length < 1) return false;
    const texts = colRows.map((entry) => entry.text);
    const headingish = texts.filter((t) => SECTION_PATTERNS.some(([, pattern]) => pattern.test(normalizeSectionHeading(t)))).length;
    if (headingish) return false;
    const meta = texts.filter((t) =>
      extractDateRange(t) ||
      LONE_DATE_POINT_RE.test(t) ||
      isPurePlaceLine(t) ||
      /@|https?:|www\.|linkedin|github/i.test(t) ||
      /^[+()\-\s.\d]{7,}$/.test(t)
    ).length;
    const aligned = colRows.filter((entry) => otherYs.some((y) => Math.abs(y - entry.y) <= 4)).length;
    return meta / colRows.length >= 0.5 || (aligned / colRows.length >= 0.85 && meta / colRows.length >= 0.3);
  };

  // Entry-title-shaped lines are where rail cells belong — a rail date
  // vertically centered on a job block attaches to the record's title row.
  const isTitleishRow = (text) => {
    const t = String(text || "").trim();
    if (!t || t.length > 62 || ACTION_START_RE.test(t) || THIRD_PERSON_START_RE.test(t)) return false;
    return ROLE_WORD_RE.test(t) || isDegreeLine(t) || INSTITUTION_RE.test(t) || ORG_WORD_RE.test(t)
      || /^[A-Z][\w'.&-]*(?:\s+[A-Z][\w'.&-]*){0,3}$/.test(t);
  };

  // Segment the page into bands at full-width rows. A page can carry a
  // column layout in one band and flow text in another — each band gets
  // its own gutter decision instead of one page-wide guess.
  const provisionalGutters = detectGutters(rows);
  const bands = [];
  let band = [];
  rows.forEach((row) => {
    if (provisionalGutters.length && rowSpansGutter(row, provisionalGutters)) {
      if (band.length) bands.push(band);
      bands.push([row]);
      band = [];
    } else band.push(row);
  });
  if (band.length) bands.push(band);
  if (!bands.length) bands.push(rows.filter(Boolean));

  let columnDetected = false;
  const preamble = [];
  const preambleSeen = new Set();
  const bodyLines = [];
  // Hoist each column's pre-heading preamble (name, headline, contact rows)
  // into the document header. Without this, a name placed at the top of the
  // main column lands inside the rail's last section and is never detected.
  const hoistPreamble = (column) => {
    const texts = column.map((entry) => entry.text);
    const { sections } = splitResumeSections(texts);
    const head = (sections.header || []).slice(0, 4);
    head.forEach((line) => {
      const key = line.toLowerCase();
      if (!preambleSeen.has(key)) {
        preambleSeen.add(key);
        preamble.push(line);
      }
    });
    // Slice only what was actually hoisted — a heading-less column would
    // otherwise have its whole body classified as header and dropped.
    return texts.slice(head.length);
  };

  bands.forEach((bandRows, bandIndex) => {
    const gutters = bandRows.length === 1 ? [] : detectGutters(bandRows);
    if (!gutters.length) {
      bandRows.forEach((row) => {
        const line = makeLine(row.items);
        if (line) bodyLines.push(line);
      });
      return;
    }
    const numCols = gutters.length + 1;

    // Partition every row's items into column cells; keep the row↔cell
    // mapping so rail cells can re-attach to a neighbouring content row.
    const rowCells = [];
    const columns = Array.from({ length: numCols }, () => []);
    bandRows.forEach((row, rowIndex) => {
      const cells = Array.from({ length: numCols }, () => []);
      row.items.forEach((item) => cells[colOf(item, gutters)].push(item));
      rowCells.push({ row, cells });
      cells.forEach((items, ci) => {
        if (items.length) columns[ci].push({ y: row.y, rowIndex, items, text: makeLine(items) });
      });
    });

    // Classify each column. A strip with a single cell or dominated by
    // meta fields (dates, places, links) is a rail — its cells merge back
    // into the row they annotate. Columns with ≥2 substantive entries are
    // real content columns.
    const otherYsOf = (ci) => columns.flatMap((col, cj) => (cj === ci ? [] : col.map((entry) => entry.y)));
    const headingishCell = (text) => SECTION_PATTERNS.some(([, pattern]) => pattern.test(normalizeSectionHeading(text)));
    const rails = columns.map((col, ci) => col.length < 2 || isRailColumn(col, otherYsOf(ci)));
    // A column dominated by section headings is a heading rail — its cells
    // belong spliced into the main column at the y each heading tops, not
    // emitted as a column of bare headings after all content.
    const headingRails = columns.map((col, ci) =>
      !rails[ci] && col.length >= 2 && col.filter((entry) => headingishCell(entry.text)).length / col.length >= 0.5);
    const contentIndexes = columns.map((_, ci) => ci).filter((ci) => !rails[ci] && !headingRails[ci]);
    if (!contentIndexes.length) contentIndexes.push(0);
    // The main column owns rail attachments — the content column with the
    // most rows is where dated/meta records live.
    const mainIndex = contentIndexes.reduce((best, ci) => (columns[ci].length > columns[best].length ? ci : best), contentIndexes[0]);

    // Attach each rail cell to the nearest title-shaped row in the main
    // column (rail cells are vertically centred on their record, so the
    // closest title row — not the y-overlapping row — is the anchor). Rail
    // items keep their x, so `makeLine` re-emits them as a "|" cell.
    columns.forEach((col, ci) => {
      if (ci === mainIndex || (!rails[ci] && !headingRails[ci])) return;
      col.forEach((entry) => {
        if (headingRails[ci] && headingishCell(entry.text)) return;
        // Only dateish cells roam to a title row — a rail date centred on
        // a record block anchors to its title. Other cells attach to the
        // row they share a baseline with.
        const roam = Boolean(extractDateRange(entry.text) || LONE_DATE_POINT_RE.test(entry.text));
        let target = null;
        let bestDist = Infinity;
        let targetTitleish = false;
        columns[mainIndex].forEach((candidate) => {
          const dist = Math.abs(candidate.y - entry.y);
          const titleish = roam && dist <= 40 && isTitleishRow(candidate.text);
          if ((titleish && (!targetTitleish || dist < bestDist)) || (!targetTitleish && dist < bestDist)) {
            target = candidate;
            bestDist = dist;
            targetTitleish = titleish;
          }
        });
        if (target) {
          rowCells[target.rowIndex].cells[mainIndex].push(...entry.items);
          rowCells[entry.rowIndex].cells[ci] = [];
        }
      });
    });

    // Splice heading-rail cells into the main column's emission list at
    // the y each heading tops. Consecutive heading cells (a heading
    // wrapping two rail lines) join into one line.
    const extraLines = new Map();
    columns.forEach((col, ci) => {
      if (!headingRails[ci]) return;
      const med = medianHeight(col.flatMap((entry) => entry.items));
      const headings = [];
      [...col].sort((a, b) => b.y - a.y).forEach((entry) => {
        const last = headings[headings.length - 1];
        if (last && headingishCell(last.text) && headingishCell(entry.text) && last.y - entry.y <= med * 2.2) {
          last.text += " " + entry.text;
        } else {
          headings.push({ y: entry.y, text: entry.text });
        }
      });
      extraLines.set(mainIndex, (extraLines.get(mainIndex) || []).concat(headings));
    });

    // A genuine multi-column layout — not just a lone-cell strip folded
    // back into its row — is what the flag reports.
    if (contentIndexes.length >= 2) columnDetected = true;
    const canHoist = bandIndex === 0;
    // A column carrying its own section headings is a real semantic
    // column — emit it column-major. Heading-less cells sharing baselines
    // stay piped for the sectionizer's lazy "|" routing.
    const columnIsSectioned = (ci) => columns[ci].some((entry) =>
      SECTION_PATTERNS.some(([, pattern]) => pattern.test(normalizeSectionHeading(entry.text))));
    const hasSectioned = contentIndexes.some(columnIsSectioned);
    const shared = rowCells.filter(({ cells }) => contentIndexes.filter((ci) => cells[ci].length).length >= 2).length;
    if (contentIndexes.length >= 2 && !hasSectioned && shared / rowCells.length >= 0.6) {
      const column = rowCells.map(({ row, cells }) => ({
        y: row.y,
        text: makeLine(cells.flat()),
      })).filter((entry) => entry.text);
      bodyLines.push(...(canHoist ? hoistPreamble(column) : column.map((entry) => entry.text)));
      return;
    }
    // Reading order: the content column that starts highest first (a rail
    // layout's name/title usually sits at the top of the main column),
    // then left-to-right for the rest.
    const ordered = contentIndexes
      .map((ci) => ({ ci, firstY: columns[ci].length ? columns[ci][0].y : -Infinity }))
      .sort((a, b) => (b.firstY - a.firstY) || (a.ci - b.ci));
    ordered.forEach(({ ci }, order) => {
      const column = columns[ci]
        .map((entry) => ({ y: entry.y, text: makeLine(rowCells[entry.rowIndex].cells[ci]) }))
        .concat(extraLines.get(ci) || [])
        .filter((entry) => entry.text)
        .sort((a, b) => b.y - a.y);
      if (!column.length) return;
      if (order > 0) bodyLines.push("");
      bodyLines.push(...(canHoist ? hoistPreamble(column) : column.map((entry) => entry.text)));
    });
  });

  const pageLines = [...preamble, ...bodyLines].filter((line, index, all) => line || (index > 0 && index < all.length - 1));
  const result = { lines: pageLines, columnDetected };
  if (debug) {
    result.bands = bands.map((bandRows) => ({
      rows: bandRows.map((row) => ({ y: row.y, line: makeLine(row.items), xs: row.items.map((item) => Math.round(item.x)) })),
    }));
    result.preamble = preamble;
  }
  return result;
}

/** Filename-safe document title used when printing/exporting the resume. */
export function resumePrintTitle(fullName) {
  return String(fullName || "Resume").replace(/[^a-z0-9 -]/gi, "").trim().replace(/\s+/g, "_") + "_Resume";
}
