// Resume Studio — JD keyword extraction and ATS matching engine.
// Pure JS with no DOM/React dependencies so it runs in the browser, the API
// route and Node unit tests.
//
// Pipeline: section-aware JD parsing → lexicon + pattern phrase extraction →
// categorisation (technical / competency / soft) → priority inference from
// required vs nice-to-have context → boundary-safe resume matching with
// synonym and singular/plural normalisation.

// ── Shared noise vocabulary ─────────────────────────────────────────────────
// Whole-word matches only — these are blocked as standalone keywords but still
// allowed inside multi-word phrases ("api development", "backend services").

export const STOP_WORDS = new Set(("about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours job role team company work years experience skills required preferred candidate responsibilities requirements ability strong excellent knowledge including using across support build develop "
  + "applications application complex technical technologies technology different various ownership collaborate collaborates collaborating collaboration services scalable scalability layers familiarity familiar performance computing architecture streaming need needs needed plus project projects senior junior developer development engineer engineering client clients customer customers environment environments pipeline pipelines opportunity opportunities position positions hiring employer workplace benefits salary bonus remote onsite hybrid ensure ensuring maintain maintains maintaining deliver delivers delivered deliverables building create creates creating related relevant similar equivalent understanding working hands level solid deep broad range variety multiple several etc end new use uses used day daily week weekly month fast paced member members staff people person user users business businesses product products solution solutions system systems class best top high quality great good outstanding amazing ideal perfect proven demonstrated track record history background field area areas domain domains industry industries sector sectors market markets growth scale impact impactful mission vision values dynamic innovative innovation cutting edge state art modern latest advanced advance expert experts mastery proficiency proficient fluent fluency motivated passionate driven detail oriented focused focus must shall may might"
).split(" "));

// Extra single-word noise — generic JD vocabulary that is never a keyword on
// its own. STOP_WORDS stays import-compatible; this set is engine-internal.
const GENERIC_NOISE = new Set((
  "contribute contributes contributing contribution contributions provide provides providing provided offers offering offer helps helping help join joining looking seek seeking shape shaping drive drives driving leverage leveraging utilize utilizes utilizing deliver delivering delivered world class leading leader global diverse inclusive equity belong belonging perks compensation visa sponsorship relocation willingness eager excited excitement curiosity curious craft crafts craftsmanship write writes writing code coding ship ships shipping shipped learn learning growth grow mentor? individuals individual someone anyone everyone people person team teams teamwork cross functional stakeholders stakeholder partner partners internal external improved built developed created designed managed led increased reduced implemented launched achieved performed assisted analyzed analysed automated deployed integrated optimized optimised organized organised streamlined spearheaded collaborated worked supported coordinated maintained documented engineered oversaw drove enabled transformed accelerated championed executed facilitated partnered programmed coded reliable "
  + "production productions platform platforms feature features functionality capabilities capability components component elements element aspect aspects part parts core key important essential critical relevant real truly really high low big small large entire overall general specific various certain particular unique common shared best right long short term terms area areas ways way type types kind kinds set sets thing things others either neither within without throughout onto upon per via vs etc including include includes such like well also"
  // Resume furniture + web tokens — section headings, contact words, roles and
  // app-store/url vocabulary are never standalone keywords.
  + " education school university college degree diploma gpa cgpa score grade bachelors bachelor masters phd doctorate experience profile summary objective projects references certification certifications certificates achievement achievements interests hobbies awards publications contact phone email mail address website link links url urls portfolio resume cv curriculum vitae location languages role roles user users admin admins administrator seller sellers buyer buyers owner owners guest guests moderator moderators member members app apps store stores shop shops detail details https http www com org net io fyp goal goals estate full stack next node"
  // Employment status, proficiency levels and stray verbs — "Present",
  // "Intermediate", "live", "publish" are never standalone skills.
  + " present current ongoing live publish publishes publishing published intermediate matric matriculation fsc beginner fluent native proficient proficiency elementary conversational advanced expert professional based hybrid onsite on-site remote millions thousands billions trillion"
).split(" "));

// ── Keyword lexicon ─────────────────────────────────────────────────────────
// [canonical term, category, aliases]. Categories: technical | competency | soft.
// A canonical marked with "!" is ambiguous as a plain word (e.g. "go") — it
// only counts when found through one of its aliases.

const T = "technical", C = "competency", S = "soft", R = "role";

const LEXICON = [
  // Programming languages
  ["javascript", T, ["js", "ecmascript", "es6", "es2015", "es2020"]],
  ["typescript", T, ["ts"]],
  ["python", T, ["python3"]],
  ["ruby", T],
  ["java", T],
  ["kotlin", T],
  ["swift", T],
  ["go", T, ["golang"], { noPlain: true }],
  ["rust", T],
  ["c++", T, ["cpp", "c plus plus"]],
  ["c#", T, ["csharp", "c sharp"]],
  ["php", T],
  ["perl", T],
  ["scala", T],
  ["r", T, ["r language", "r programming"], { noPlain: true }],
  ["matlab", T],
  // "dart" is an English word — the plain form only counts next to mobile/app
  // context words or on a tech-dense line (a Skills list). Lexicon aliases
  // ("dart language") always count.
  ["dart", T, ["dart language", "dart programming", "flutter dart", "dart flutter"], { noPlain: true, context: ["flutter", "mobile", "android", "ios", "kotlin", "swift", "swiftui", "app", "apps", "widget", "widgets"] }],
  ["elixir", T],
  ["erlang", T],
  ["haskell", T],
  ["lua", T],
  ["bash", T, ["bash scripting", "shell scripting"]],
  ["powershell", T],
  ["sql", T, ["structured query language"]],
  ["html", T, ["html5"]],
  ["css", T, ["css3"]],
  ["sass", T, ["scss"]],
  ["objective-c", T, ["objective c", "objc"]],
  ["vba", T],
  ["groovy", T],
  ["clojure", T],
  ["solidity", T],
  ["webassembly", T, ["wasm"]],

  // Frameworks & libraries
  ["react", T, ["react.js", "reactjs"]],
  ["react native", T],
  ["angular", T, ["angular.js", "angularjs"]],
  ["vue", T, ["vue.js", "vuejs"]],
  ["svelte", T],
  ["next.js", T, ["nextjs", "next js"]],
  ["nuxt", T, ["nuxt.js", "nuxtjs"]],
  ["node.js", T, ["node", "nodejs", "node js"]],
  ["express", T, ["express.js", "expressjs"]],
  ["nest.js", T, ["nestjs", "nest js"]],
  ["django", T],
  ["flask", T],
  ["fastapi", T, ["fast api"]],
  ["rails", T, ["ruby on rails", "ror"]],
  ["spring", T, ["spring framework"]],
  ["spring boot", T, ["springboot"]],
  [".net", T, ["dotnet", "dot net"]],
  ["asp.net", T, ["asp net"]],
  ["laravel", T],
  ["symfony", T],
  ["jquery", T, ["j query"]],
  ["redux", T],
  ["tailwind", T, ["tailwindcss", "tailwind css"]],
  ["bootstrap", T],
  ["graphql", T, ["graph ql", "gql"]],
  ["prisma", T],
  ["sequelize", T],
  ["sqlalchemy", T, ["sql alchemy"]],
  ["hibernate", T],
  ["pytorch", T, ["py torch"]],
  ["tensorflow", T, ["tensor flow"]],
  ["keras", T],
  ["scikit-learn", T, ["sklearn", "scikit learn"]],
  ["pandas", T],
  ["numpy", T],
  ["langchain", T, ["lang chain"]],
  ["flutter", T],
  ["electron", T],
  ["d3.js", T, ["d3"]],
  ["three.js", T, ["threejs"]],
  ["webpack", T],
  ["vite", T],
  ["babel", T],
  ["eslint", T],
  ["jest", T],
  ["cypress", T],
  ["playwright", T],
  ["selenium", T],
  ["vitest", T],
  ["pytest", T],
  ["mocha", T],
  ["junit", T],
  ["openai", T, ["open ai", "chatgpt api", "gpt-4", "gpt-3.5"]],
  ["openai api", T, ["openai api key", "openai apis", "openai integration"]],
  ["hugging face", T, ["huggingface"]],
  ["storybook", T],

  // Platforms, cloud & infrastructure
  ["aws", T, ["amazon web services"]],
  ["gcp", T, ["google cloud", "google cloud platform"]],
  ["azure", T, ["microsoft azure"]],
  ["digitalocean", T],
  ["heroku", T],
  ["vercel", T],
  ["netlify", T],
  ["firebase", T],
  ["cloudflare", T],
  ["linux", T],
  ["unix", T],
  ["docker", T],
  ["docker compose", T],
  ["kubernetes", T, ["k8s"]],
  ["helm", T],
  ["terraform", T],
  ["ansible", T],
  ["jenkins", T],
  ["github actions", T],
  ["gitlab ci", T],
  ["circleci", T, ["circle ci"]],
  ["argo", T, ["argocd", "argo cd"]],
  ["nginx", T],
  ["apache", T],
  ["lambda", T, ["aws lambda"]],
  ["ec2", T],
  ["s3", T, ["aws s3", "amazon s3"]],
  ["ecs", T],
  ["eks", T],
  ["gke", T, ["google kubernetes engine"]],
  ["aks", T],
  ["serverless", T],
  ["vmware", T],
  ["vagrant", T],
  ["cloudfront", T],
  ["cloudwatch", T],

  // Data stores & messaging
  ["postgresql", T, ["postgres", "psql"]],
  ["mysql", T, ["my sql"]],
  ["sqlite", T, ["sqlite3"]],
  ["mongodb", T, ["mongo", "mongo db"]],
  ["redis", T],
  ["elasticsearch", T, ["elastic search", "opensearch"]],
  ["cassandra", T],
  ["dynamodb", T, ["dynamo db"]],
  ["oracle", T, ["oracle db"]],
  ["mariadb", T, ["maria db"]],
  ["neo4j", T],
  ["kafka", T, ["apache kafka"]],
  ["rabbitmq", T, ["rabbit mq"]],
  ["sqs", T, ["aws sqs", "amazon sqs"]],
  ["pub/sub", T, ["pubsub", "google pubsub", "gcp pubsub"]],
  ["grpc", T, ["g rpc"]],
  ["rest", T, ["rest api", "rest apis", "restful", "restful api", "restful apis"]],
  ["soap", T],
  ["websocket", T, ["websockets", "web socket", "web sockets"]],
  ["webrtc", T, ["web rtc"]],
  ["opentelemetry", T, ["otel", "open telemetry"]],
  ["prometheus", T],
  ["grafana", T],
  ["datadog", T, ["data dog"]],
  ["splunk", T],
  ["hadoop", T],
  ["spark", T, ["apache spark"]],
  ["airflow", T, ["apache airflow"]],
  ["snowflake", T],
  ["bigquery", T, ["big query"]],
  ["redshift", T],
  ["dbt", T],
  ["etl", T, ["etl pipelines", "etl pipeline"]],
  ["hive", T],
  ["presto", T],

  // Practices, methods & standards
  ["ci/cd", T, ["ci cd", "cicd", "continuous integration and continuous delivery", "continuous integration", "continuous delivery", "continuous deployment", "ci/cd pipelines", "ci cd pipelines"]],
  ["devops", T, ["dev ops"]],
  ["agile", T, ["agile methodology", "agile methodologies", "agile development"]],
  ["scrum", T],
  ["kanban", T],
  ["tdd", T, ["test driven development", "test-driven development"]],
  ["bdd", T, ["behavior driven development", "behaviour driven development"]],
  ["pair programming", T],
  ["code review", T, ["code reviews"]],
  ["unit testing", T, ["unit tests", "unit test"]],
  ["integration testing", T],
  ["end-to-end testing", T, ["e2e testing", "e2e tests"]],
  ["microservices", T, ["microservices architecture", "micro services"]],
  ["oauth", T, ["open authorization"]],
  ["oauth 2.0", T, ["oauth 2", "oauth2", "oauth2.0"]],
  ["jwt", T, ["json web tokens", "json web token"]],
  ["saml", T],
  ["sso", T, ["single sign on", "single sign-on"]],
  ["rbac", T, ["role based access control", "role-based access control"]],
  ["git", T],
  ["github", T],
  ["gitlab", T],
  ["app store", T, ["appstore", "apple app store", "ios app store"]],
  ["app store connect", T, ["appstore connect"]],
  ["google play", T, ["play store", "google play store"]],
  ["google play console", T, ["play console", "play developer console"]],
  ["bitbucket", T],
  ["jira", T],
  ["confluence", T],
  ["figma", T],
  ["openapi", T, ["open api", "swagger"]],
  ["graphql federation", T],
  ["mlops", T, ["ml ops"]],
  ["llm", T, ["llms", "large language models", "large language model"]],
  ["ai", T, ["artificial intelligence"]],
  // Bare "UI" is a fragment, not a skill — only explicit forms count.
  ["ui", T, ["user interface", "ui ux", "ui/ux"], { noPlain: true }],
  ["machine learning", T, ["ml"]],
  ["tensorflow lite", T, ["tflite", "tf lite"]],
  ["deep learning", T],
  ["nlp", T, ["natural language processing"]],
  ["computer vision", T],
  ["generative ai", T, ["genai", "gen ai"]],
  ["rag", T, ["retrieval augmented generation"]],
  ["owasp", T],
  ["penetration testing", T, ["pen testing", "pentesting"]],
  ["ssl", T, ["tls", "ssl/tls"]],
  ["api", T, ["apis", "restful services"]],
  ["api development", C],
  ["api design", C],
  ["sdk", T, ["sdks", "software development kit"]],
  ["gpu", T, ["gpus"]],
  ["iot", T, ["internet of things"]],
  ["embedded systems", T, ["embedded"]],
  ["firmware", T],
  ["blockchain", T],
  ["web3", T],
  ["sip", T],
  ["rtp", T],
  ["hls", T],
  ["websockets streaming", T],

  // Engineering competencies (multi-word)
  ["software architecture", C, ["software architectures", "application architecture"]],
  ["system design", C, ["systems design", "distributed system design"]],
  ["distributed systems", C, ["distributed system"]],
  ["backend services", C, ["back end services", "backend service"]],
  ["backend development", C, ["back end development", "backend engineering"]],
  ["frontend development", C, ["front end development", "frontend engineering", "front-end development"]],
  ["full stack", C, ["fullstack", "full-stack"]],
  ["full stack development", C, ["fullstack development", "full-stack development"]],
  // Professional roles are extracted for coverage but kept distinct from
  // skills — "software engineer" is a title, "full stack" is a competency.
  ["software engineer", R, ["software engineering", "software developer"]],
  ["frontend developer", R, ["front end developer", "front-end developer", "frontend engineer", "front end engineer"]],
  ["backend developer", R, ["back end developer", "back-end developer", "backend engineer", "back end engineer"]],
  ["full stack developer", R, ["fullstack developer", "full-stack developer", "full stack engineer"]],
  ["mobile developer", R, ["mobile engineer", "app developer"]],
  ["web developer", R, ["web engineer"]],
  ["devops engineer", R],
  ["qa engineer", R, ["quality assurance engineer", "test engineer"]],
  ["data engineer", R],
  ["data scientist", R],
  ["ml engineer", R, ["machine learning engineer"]],
  ["product manager", R],
  ["engineering manager", R],
  ["site reliability engineer", R, ["sre engineer"]],
  ["tech lead", R, ["technical lead", "team lead", "lead engineer"]],
  ["software architect", R, ["solutions architect"]],
  ["web development", C],
  ["mobile development", C, ["mobile app development", "mobile application development"]],
  ["production web services", C],
  ["real-time streaming", C, ["real time streaming", "realtime streaming", "real-time data streaming"]],
  ["real-time processing", C, ["real time processing", "realtime processing"]],
  ["live streaming", C, ["live video streaming", "livestream"]],
  ["hybrid cloud", C],
  ["session orchestration", C],
  ["session management", C],
  ["machine lifecycle management", C, ["machine lifecycle"]],
  ["lifecycle management", C],
  ["performance optimization", C, ["performance optimisation", "performance improvements"]],
  ["latency optimization", C],
  ["scalability", C],
  ["high availability", C, ["ha"]],
  ["fault tolerance", C],
  ["load balancing", C],
  ["caching", C],
  ["cloud computing", C],
  ["cloud infrastructure", C],
  ["infrastructure as code", C, ["iac"]],
  ["site reliability engineering", C, ["sre"]],
  ["observability", C],
  ["monitoring", C],
  ["alerting", C],
  ["incident response", C],
  ["disaster recovery", C],
  ["database design", C, ["database schema design", "schema design"]],
  ["data modeling", C, ["data modelling"]],
  ["data structures", C],
  ["algorithms", C, ["algorithms and data structures"]],
  ["object oriented design", C, ["object-oriented design", "ood"]],
  ["object oriented programming", C, ["oop", "object-oriented programming"]],
  ["design patterns", C],
  ["domain driven design", C, ["domain-driven design", "ddd"]],
  ["event driven architecture", C, ["event-driven architecture", "event driven systems"]],
  ["message queues", C, ["message queue", "message queuing"]],
  ["stream processing", C],
  ["batch processing", C],
  ["data pipelines", C, ["data pipeline"]],
  ["release management", C],
  ["deployment automation", C],
  ["test automation", C],
  ["quality assurance", C, ["qa"]],
  ["version control", C, ["source control"]],
  ["system administration", C, ["systems administration", "sysadmin"]],
  ["network security", C],
  ["application security", C, ["appsec"]],
  ["information security", C, ["infosec"]],
  ["threat modeling", C, ["threat modelling"]],
  ["capacity planning", C],
  ["performance tuning", C],
  ["memory management", C],
  ["concurrency", C],
  ["multithreading", C, ["multi threading", "multi-threading"]],
  ["parallel computing", C],
  ["gpu computing", C],
  ["gpu-based applications", C, ["gpu based applications", "gpu applications"]],
  ["video processing", C],
  ["media streaming", C],
  ["audio processing", C],
  ["machine provisioning", C],
  ["container orchestration", C],
  ["service mesh", C],
  ["edge computing", C],
  ["software development lifecycle", C, ["sdlc", "software development life cycle"]],
  ["requirements analysis", C],
  ["technical documentation", C],
  ["code quality", C],
  ["refactoring", C],
  ["debugging", C],
  ["troubleshooting", C],
  ["root cause analysis", C],
  ["responsive design", C],
  ["accessibility", C, ["a11y", "wcag"]],
  ["internationalization", C, ["i18n"]],
  ["seo", C, ["search engine optimization"]],
  ["user experience", S, ["ux", "user experience design"]],
  ["developer experience", C, ["dx", "devex"]],
  ["technical leadership", C],
  ["architecture design", C, ["architectural design"]],
  ["systems engineering", C],
  ["embedded software", C],
  ["operating systems", C, ["os internals"]],
  ["network protocols", C, ["networking protocols"]],
  ["api integration", C, ["api integrations", "third party api integration", "third-party integrations"]],
  ["payment systems", C, ["payments", "payment processing"]],
  ["search systems", C],
  ["video streaming", C],
  ["machine infrastructure", C],
  ["ai infrastructure", C],
  ["data infrastructure", C],
  ["event streaming", C],

  // Professional / soft skills
  ["communication", S, ["communication skills", "verbal communication", "written communication"]],
  ["collaboration", S, ["cross functional collaboration", "cross-functional collaboration", "team collaboration"]],
  ["leadership", S],
  ["mentoring", S, ["mentorship", "coaching", "mentoring engineers", "mentor engineers"]],
  ["problem solving", S, ["problem-solving", "problem solving skills"]],
  ["critical thinking", S],
  ["time management", S],
  ["adaptability", S],
  ["attention to detail", S, ["detail oriented", "detail-oriented", "strong attention to detail"]],
  ["stakeholder management", S],
  ["conflict resolution", S],
  ["decision making", S, ["decision-making"]],
  ["prioritization", S, ["prioritisation"]],
  ["project management", S],
  ["product sense", S, ["product thinking"]],
  ["analytical thinking", S, ["analytical skills"]],
  ["presentation skills", S],
  ["negotiation", S],
  ["teamwork", S, ["team player"]],
  ["self motivated", S, ["self-motivated", "self starter", "self-starter"]],
  ["interpersonal skills", S],
  ["fast learner", S, ["quick learner"]],
];

// term → { term, category, aliases, noPlain, context }
const LEX_MAP = new Map();
const VARIANT_INDEX = []; // [{variant, term}] for scanning, longest first
const CONTEXT_TERMS = []; // [{variant, term, context}] — noPlain terms allowed with context
for (const [term, category, aliases = [], opts = {}] of LEXICON) {
  const entry = { term, category, noPlain: !!opts.noPlain, context: opts.context || null };
  LEX_MAP.set(term, entry);
  const variants = new Set(aliases);
  if (!entry.noPlain) variants.add(term);
  else if (entry.context) CONTEXT_TERMS.push({ variant: normalizeScan(term), term, context: new Set(entry.context) });
  for (const v of variants) VARIANT_INDEX.push({ variant: normalizeScan(v), term });
}
VARIANT_INDEX.sort((a, b) => b.variant.length - a.variant.length);
const VARIANT_LOOKUP = new Map(VARIANT_INDEX.map(({ variant, term }) => [variant, term]));

// ── Text normalisation ──────────────────────────────────────────────────────

// Lowercases, unifies dashes/quotes, splits hyphenated words so "real-time"
// and "real time" match identically, and collapses whitespace.
function normalizeScan(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[‐‑‒–—−]/g, "-")
    .replace(/[''ʼ`]/g, "'")
    .replace(/[""«»]/g, '"')
    .replace(/([a-z0-9])-([a-z0-9])/g, "$1 $2") // real-time → real time
    .replace(/[,;:!?()\[\]{}"“”]/g, " ")
    .replace(/\.(?=\s|$)/g, " ") // sentence-end "." — "node.js" keeps its dot
    .replace(/\s+/g, " ")
    .trim();
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Resumes and JDs are full of URLs, emails and package ids — tokens like
// "github.com/user/repo", "//postflow.app/", "id=com.ark.pkg" must never reach
// the extractors, where they leak through as fake "keywords". Dotted tech
// names ("react.js", "node.js") survive: their TLD list excludes js/ts/py.
const WEB_TLD = new Set((
  "com net org io dev app live store me gg xyz co in pk edu gov info site tech cloud so sh fyi link digital today world one pro blog page online work codes host website space top vip run us uk ca de fr jp cn au br ai"
).split(" "));

function stripWebNoise(line) {
  return line.split(/\s+/).filter((tok) => {
    if (!tok || tok.includes("//") || tok.includes("@") || tok.includes("=")) return false;
    if (/^https?$/i.test(tok) || /^www\.?/i.test(tok) || tok.startsWith("/")) return false;
    const core = tok.replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, "");
    // Keep pure-punctuation tokens: normalizeScan blanks them anyway, but the
    // leading "-" of a bulleted line must survive for heading detection.
    if (!core) return true;
    const segs = core.split(/[./]/).filter(Boolean).map((s) => s.toLowerCase());
    // any interior segment that is a public TLD → domain/path token
    if (segs.length > 1 && segs.slice(1).some((s) => WEB_TLD.has(s))) return false;
    // reverse-domain package id: com.foo.bar
    if (segs.length >= 3 && WEB_TLD.has(segs[0])) return false;
    return true;
  }).join(" ");
}

// Lines carrying emails, links, domains or phone numbers are contact/header
// furniture — "Lahore, Pakistan" next to an email must never yield a "skill".
// These lines are excluded from every extraction channel.
const CONTACTISH = /\S+@\S+|https?:\/\/|www\.|\S*\.(com|net|org|io|dev|app|live|store|me|gg|xyz|co|in|pk|edu|gov|info|site|tech|cloud|so|sh|fyi|link|digital|today|world|one|pro|blog|page|online|work|codes|host|website|space|top|vip|run|us|uk|ca|de|fr|jp|cn|au|br)\b/i;
const PHONEISH = /\+?\d[\d()\s.-]{6,}\d/;
function isContactLine(raw) {
  if (CONTACTISH.test(raw)) return true;
  const phone = raw.match(PHONEISH);
  return !!phone && (phone[0].match(/\d/g) || []).length >= 9; // ≥9 digits = phone, not a date range
}

// Boundary-safe search: a variant must not be glued to other word characters.
// Dots are allowed after (so "react" matches "react.js"); +#./ are not allowed
// inside a match boundary (so "aws" never matches "awsome" or "c" inside "c++").
function boundaryRegex(variant) {
  return new RegExp(`(?<![a-z0-9+#.])${escapeRe(variant)}(?![a-z0-9+#])`, "g");
}

export function findVariantHits(variant, normText) {
  const hits = [];
  const re = boundaryRegex(variant);
  let m;
  while ((m = re.exec(normText)) !== null) hits.push(m.index);
  return hits;
}

// ── Phrase pattern extraction ───────────────────────────────────────────────
// Competency phrases end in one of these heads: "session orchestration",
// "machine lifecycle management", "gpu-based applications"...

const PHRASE_TAILS = new Set((
  "design architecture development engineering management orchestration streaming optimization optimisation integration deployment automation monitoring analytics security infrastructure computing systems services pipelines modeling modelling testing processing administration operations delivery provisioning scalability reliability availability observability performance applications programming lifecycle maintenance governance documentation debugging virtualization virtualisation administration configuration instrumentation interoperability portability usability modularity concurrency parallelism resiliency durability extensibility maintainability testability efficiency effectiveness integrity isolation replication sharding partitioning federation migration modernization modernisation transformation"
).split(" "));

// A non-tail word that keeps a phrase meaningful. Fully-generic windows like
// "technical development" or "complex applications" are rejected.
function isDistinctiveWord(word) {
  return word.length > 2 && !STOP_WORDS.has(word) && !GENERIC_NOISE.has(word) && !PHRASE_TAILS.has(word);
}

// A phrase window that opens on an imperative verb or gerund is a job-duty
// fragment ("Enjoy building scalable applications", "Improve cloud based
// services", "Run demanding applications"), never a competency name.
const VERB_LEAD = new Set((
  "access achieve architect apply advance accelerate bring build builds building built challenge challenging collaborate contribute craft create creating define deliver delivering demand demanding deploy design designing develop developing drive driving enable engage enjoy ensure establish experience experienced gain get grow guide handle help implement implementing improve improves improvements join keep launch lead leading learn leverage love maintain make manage managing master mentor move operate optimize optimizing own participate perform power powered provide push run running scale scaling serve serving set shape ship solve solving stay step support tackle take transform use using utilize work working write writing"
).split(" "));

// Small display polish: re-hyphenate pairs that conventionally carry a hyphen.
const DISPLAY_HYPHENS = new Map(Object.entries({
  "real time": "real-time", "event driven": "event-driven", "domain driven": "domain-driven",
  "object oriented": "object-oriented", "test driven": "test-driven", "behavior driven": "behavior-driven",
  "behaviour driven": "behaviour-driven", "server side": "server-side", "client side": "client-side",
  "full stack": "full-stack", "end to end": "end-to-end", "cross functional": "cross-functional",
  "gpu based": "gpu-based", "multi tenant": "multi-tenant", "single tenant": "single-tenant",
  "soa based": "soa-based", "rule based": "rule-based", "cloud native": "cloud-native",
  "data driven": "data-driven", "ai powered": "ai-powered", "memory safe": "memory-safe",
}));

function prettyPhrase(norm) {
  for (const [pair, hyph] of DISPLAY_HYPHENS) {
    if (norm.startsWith(pair + " ")) return hyph + norm.slice(pair.length);
    if (norm.endsWith(" " + pair)) return norm.slice(0, -pair.length) + hyph;
  }
  return norm;
}

// ── Priority inference ──────────────────────────────────────────────────────

export const PRIORITIES = ["critical", "high", "medium", "nice"];
const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, nice: 3 };
export const CATEGORY_LABELS = { technical: "Technical skills", competency: "Engineering competencies", soft: "Professional skills", role: "Professional roles" };

// ── Fine-grained display categories ─────────────────────────────────────────
// The coarse letter categories (T/C/S/R) drive matching logic; these subs are
// how the resume panel groups what it extracted — a term lands in exactly one.
export const SUBCATEGORY_ORDER = ["languages", "web", "runtimes", "frameworks", "databases", "infrastructure", "platforms", "tools", "apis", "security", "engineering", "professional", "roles"];
export const SUBCATEGORY_LABELS = {
  languages: "Programming Languages",
  web: "Web Technologies",
  runtimes: "Runtime Environments",
  frameworks: "Frameworks & Libraries",
  databases: "Databases",
  infrastructure: "Cloud & Infrastructure",
  platforms: "Platforms & Distribution",
  tools: "Developer Tools",
  apis: "APIs & Integrations",
  security: "Security & Authentication",
  engineering: "Engineering Competencies",
  professional: "Professional Competencies",
  roles: "Professional Roles",
};

const SUBCATEGORY_OF = new Map();
for (const [sub, terms] of Object.entries({
  languages: ["javascript", "typescript", "python", "ruby", "java", "kotlin", "swift", "go", "rust", "c++", "c#", "php", "perl", "scala", "r", "matlab", "dart", "elixir", "erlang", "haskell", "lua", "bash", "powershell", "sql", "objective-c", "vba", "groovy", "clojure", "solidity"],
  web: ["html", "css", "sass", "webassembly"],
  runtimes: ["node.js"],
  frameworks: ["react", "react native", "angular", "vue", "svelte", "next.js", "nuxt", "express", "nest.js", "django", "flask", "fastapi", "rails", "spring", "spring boot", ".net", "asp.net", "laravel", "symfony", "jquery", "redux", "tailwind", "bootstrap", "prisma", "sequelize", "sqlalchemy", "hibernate", "pytorch", "tensorflow", "tensorflow lite", "keras", "scikit-learn", "pandas", "numpy", "langchain", "flutter", "electron", "d3.js", "three.js", "hugging face"],
  databases: ["postgresql", "mysql", "sqlite", "mongodb", "redis", "elasticsearch", "cassandra", "dynamodb", "oracle", "mariadb", "neo4j"],
  infrastructure: ["aws", "gcp", "azure", "digitalocean", "cloudflare", "linux", "unix", "docker", "docker compose", "kubernetes", "helm", "terraform", "ansible", "jenkins", "github actions", "gitlab ci", "circleci", "argo", "nginx", "apache", "lambda", "ec2", "s3", "ecs", "eks", "gke", "aks", "serverless", "vmware", "vagrant", "cloudfront", "cloudwatch", "kafka", "rabbitmq", "sqs", "pub/sub", "hadoop", "spark", "airflow", "snowflake", "bigquery", "redshift", "dbt", "etl", "hive", "presto", "opentelemetry", "prometheus", "grafana", "datadog", "splunk", "ci/cd", "devops", "mlops"],
  platforms: ["vercel", "netlify", "heroku", "firebase", "google play", "google play console", "app store", "app store connect"],
  tools: ["webpack", "vite", "babel", "eslint", "jest", "cypress", "playwright", "selenium", "vitest", "pytest", "mocha", "junit", "storybook", "git", "github", "gitlab", "bitbucket", "jira", "confluence", "figma"],
  apis: ["graphql", "graphql federation", "rest", "soap", "websocket", "webrtc", "websockets streaming", "grpc", "openapi", "api", "api development", "api design", "sdk", "openai", "openai api", "sip", "rtp", "hls"],
  security: ["jwt", "oauth", "oauth 2.0", "saml", "sso", "rbac", "ssl", "owasp", "penetration testing"],
  engineering: ["ai", "llm", "machine learning", "deep learning", "nlp", "computer vision", "generative ai", "rag", "gpu", "iot", "embedded systems", "firmware", "blockchain", "web3", "agile", "scrum", "kanban", "tdd", "bdd"],
  professional: ["ui"],
})) for (const t of terms) SUBCATEGORY_OF.set(t, sub);

const SUBCATEGORY_DEFAULT = { technical: "tools", competency: "engineering", soft: "professional", role: "roles" };

export function keywordSub(term) {
  const canonical = canonicalTerm(term);
  if (SUBCATEGORY_OF.has(canonical)) return SUBCATEGORY_OF.get(canonical);
  const cat = LEX_MAP.get(canonical)?.category;
  return SUBCATEGORY_DEFAULT[cat] || "professional";
}
export const PRIORITY_LABELS = { critical: "Mandatory", high: "High priority", medium: "Consider", nice: "Nice to have" };

const SECTION_NICE = /nice[- ]?to[- ]?have|good[- ]?to[- ]?have|preferred( skills?| qualifications?)?|bonus( points?)?|big plus|a plus|plus skills|desired|advantage|optional|extras?|brownie|would be (great|nice|an asset)|assets?/i;
const SECTION_REQ = /requirements?|qualifications?|must[- ]?haves?|required|what (you('ll| will)|we) (need|bring|expect|offer|are looking|look for)|who (you are|we('re| are) (looking|need))|what we('re| are) (looking|need|seek)|skills? (and|&) experience|minimum|basic qualifications|key skills|must haves|responsibilities|what you('ll| will) (do|be doing)|the role|your role|your impact|duties|about the (role|job|position)|day to day/i;

// Strong "optional" signals always mark a term nice-to-have; weak signals
// (familiarity/exposure) downgrade but less severely inside a requirements
// section, where the skill is still expected.
const INLINE_NICE_STRONG = /nice[- ]?to[- ]?have|good[- ]?to[- ]?have|is a plus|a big plus|a plus|bonus|is preferred|would be (nice|great|an asset)|appreciated/i;
const INLINE_NICE_WEAK = /familiarity with|familiar with|exposure to|preferably|ideally|desirable|advantage/i;
const INLINE_REQ = /\bmust[- ]?haves?\b|\brequired\b|\bmandatory\b|proficien\w+ (in|with)|expert(?:ise)? (in|with)|strong (command|knowledge|experience|understanding|grasp|background|skills?) (of|in|with)|deep (knowledge|experience|understanding) (of|in)|proven (experience|track record|ability)|at least \d+ years|\d+\+? years of (experience|exp)|essential|hands[- ]?on experience (with|in)|experience (with|in|of) \S/i;

function isHeadingLine(line) {
  const t = line.trim();
  if (!t || /^[-*•●▪◦‣·]/.test(t) || /[.!?]$/.test(t) || t.length >= 80) return false;
  return t.endsWith(":") || t.split(/\s+/).length <= 8;
}

// ── Extraction ──────────────────────────────────────────────────────────────

function linePriority(line, section) {
  // A nice-to-have section caps everything at "nice" — optional stays optional
  // even when the line says "experience with".
  if (section === "nice") return "nice";
  if (INLINE_NICE_STRONG.test(line)) return "nice";
  if (INLINE_NICE_WEAK.test(line)) return section === "req" ? "medium" : "nice";
  if (INLINE_REQ.test(line)) return "critical";
  if (section === "req") return "high";
  return "medium";
}

function bump(current, candidate) {
  return PRIORITY_RANK[candidate] < PRIORITY_RANK[current] ? candidate : current;
}

const ACRONYM_RE = /\b[A-Z][A-Z0-9]{1,9}(?:\/[A-Z0-9]{1,9})?\b/g; // AWS, GPU, CI/CD…
const SECTION_BODY = /benefits?|perks?|about (us|the company|you)|compensation|why (us|join)|what we offer|equal (opportunity|employment)|diversity|our (story|mission|team)|locations?|interview process|how to apply/i;

export function analyzeJobDescription(jdText, opts = {}) {
  const raw = String(jdText || "");
  const rawLines = raw.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const found = new Map(); // term → { term, category, priority, count, area, evidence }

  // Every term keeps the line it came from and the section it appeared under —
  // nothing is emitted without textual evidence.
  const note = (term, category, priority, area, evidence) => {
    const existing = found.get(term);
    if (existing) {
      existing.count += 1;
      existing.priority = bump(existing.priority, priority);
    } else {
      found.set(term, { term, category, sub: keywordSub(term), priority, count: 1, area: area || "", evidence: (evidence || "").slice(0, 120) });
    }
  };

  let section = "body";
  let area = "top";
  const consumedWords = new Set(); // normalized surface text claimed by lexicon/phrase hits
  const normLines = [];
  for (const original of rawLines) {
    const contact = isContactLine(original);
    const line = stripWebNoise(original);
    if (isHeadingLine(line)) {
      if (SECTION_NICE.test(line)) section = "nice";
      else if (SECTION_REQ.test(line)) section = "req";
      else if (SECTION_BODY.test(line)) section = "body";
      // Only label-shaped lines update the section area — a 2-word skill list
      // ("React, Docker") is not a heading just because it is short, and an
      // all-caps line made of lexicon terms ("REST APIS") is content.
      const labelShape = /^[A-Z][A-Z0-9 &/()'.-]{2,}$/.test(line.trim()) || line.trim().endsWith(":");
      const normHead = normalizeScan(line);
      const contentLine = VARIANT_INDEX.some(({ variant }) => boundaryRegex(variant).test(normHead));
      if ((labelShape && !contentLine) || SECTION_NICE.test(line) || SECTION_REQ.test(line) || SECTION_BODY.test(line)) {
        area = line.replace(/[:|].*$/, "").trim().toLowerCase() || area;
      }
    }
    const norm = normalizeScan(line);
    normLines.push({ raw: line, norm, section, contact, area });
  }

  // Skill-enumeration lines — where unknown tool names legitimately live —
  // require ≥2 lexicon hits AND ≥40% of tokens covered by lexicon terms, so a
  // prose line that merely mentions tech ("Built PostFlow using Redis") does
  // not turn "PostFlow" into a skill. Requirement lines count too.
  const enumWords = new Set();
  normLines.forEach((ln) => {
    const { norm, raw, contact } = ln;
    if (contact || !norm) return;
    const tokens = norm.split(" ").filter((w) => w.length > 1);
    if (!tokens.length) return;
    const hits = VARIANT_INDEX.filter(({ variant }) => boundaryRegex(variant).test(norm));
    const covered = tokens.filter((t) => hits.some(({ variant }) => variant === t || variant.split(" ").includes(t)));
    // A prose line that merely names tech ("Built PostFlow using Redis") is
    // not an enumeration — real skill lists carry almost no stopwords/verbs.
    const stops = tokens.filter((t) => STOP_WORDS.has(t) || GENERIC_NOISE.has(t));
    const proseLike = stops.length / tokens.length >= 0.3;
    ln.enum = ((hits.length >= 2 && covered.length / tokens.length >= 0.4) || SECTION_REQ.test(raw)) && !proseLike;
    if (ln.enum) {
      tokens.forEach((w) => enumWords.add(w.replace(/^[.-]+|[.-]+$/g, "")));
    }
  });

  // A pasted JD often arrives as one long line containing several sections
  // ("...Required: X. Nice to have: Y"). Split each normalized line at
  // embedded section markers so every term gets the priority of the segment
  // it actually appears in, not the whole line's.
  const SEGMENT_RE = /\b(nice\s*to\s*have|good\s*to\s*have|requirements?|qualifications?|responsibilities|must[- ]?haves?|preferred( qualifications| skills)?|bonus( points)?|desired|advantages?|key skills|what you'?ll (need|do)|what you will (need|do)|what we('re| are) (looking|seek)|the role|your role|duties|benefits?|perks?|about (us|the company|you)|why (us|join)|what we offer)\b/gi;
  const markerClass = (marker) => {
    if (SECTION_NICE.test(marker)) return "nice";
    if (SECTION_REQ.test(marker)) return "req";
    if (SECTION_BODY.test(marker)) return "body";
    return null;
  };
  // A marker preceded by a verb ("terraform is nice to have") is a trailing
  // cue for the term before it, not a section opener — the inline-cue pass
  // handles it. Openers come after clause boundaries ("Required: X",
  // "Kubernetes. Nice to have: Y").
  const TRAILING_VERB = /(is|are|was|were|would|be|being|also|just)\s*$/i;
  const segmentPriority = (norm, idx, baseSection) => {
    let start = 0, end = norm.length, cls = baseSection;
    for (const m of norm.matchAll(SEGMENT_RE)) {
      const mc = markerClass(m[1]);
      if (mc === null) continue;
      if (TRAILING_VERB.test(norm.slice(Math.max(0, m.index - 24), m.index))) continue;
      if (m.index <= idx) { start = m.index; cls = mc; } else { end = m.index; break; }
    }
    return linePriority(norm.slice(start, end), cls);
  };

  // 1) Lexicon scan per line — longest variants first so "google cloud
  //    platform" is consumed before "cloud" could ever be considered.
  for (const ln of normLines) {
    const { raw, norm, section, contact, area } = ln;
    if (!norm || contact) continue;
    const consumed = [];
    for (const { variant, term } of VARIANT_INDEX) {
      const hits = findVariantHits(variant, norm).filter(
        (idx) => !consumed.some(([s, e]) => idx < e && idx + variant.length > s),
      );
      for (const idx of hits) {
        consumed.push([idx, idx + variant.length]);
        norm.slice(idx, idx + variant.length).split(" ").forEach((w) => consumedWords.add(w));
        note(term, LEX_MAP.get(term).category, segmentPriority(norm, idx, section), area, raw);
      }
    }
    consumed.sort((a, b) => a[0] - b[0]);
    const tokens = norm.split(" ");
    const offsets = [];
    let cursor = 0;
    for (const tok of tokens) { offsets.push(cursor); cursor += tok.length + 1; }
    const tokenConsumed = (i) => consumed.some(([s, e]) => offsets[i] < e && offsets[i] + tokens[i].length > s);

    // Context-gated plain forms of ambiguous terms — "Dart" counts on a
    // tech-dense line (skills list), beside context words (Flutter, mobile…)
    // or anywhere when the caller marks the text as an explicit skills list.
    if (CONTEXT_TERMS.length) {
      const wordCount = tokens.filter((tok) => tok.length > 1).length;
      let coveredCount = tokens.filter((tok, i) => tok.length > 1 && tokenConsumed(i)).length;
      for (const { variant, term, context } of CONTEXT_TERMS) {
        for (const idx of findVariantHits(variant, norm)) {
          if (consumed.some(([s, e]) => idx < e && idx + variant.length > s)) continue;
          const dense = consumed.length >= 2 && wordCount > 0 && (coveredCount + 1) / wordCount >= 0.4;
          const hasContext = tokens.some((tok) => context.has(tok));
          if (opts.allowPlain || dense || hasContext) {
            consumed.push([idx, idx + variant.length]);
            norm.slice(idx, idx + variant.length).split(" ").forEach((w) => consumedWords.add(w));
            note(term, LEX_MAP.get(term).category, segmentPriority(norm, idx, section), area, raw);
            coveredCount += 1;
          }
        }
      }
    }

    // 2) Pattern phrases: windows of 2–4 content words ending in a
    //    competency tail, skipping spans already claimed by a lexicon hit.
    //    In enumPhrases mode (resume extraction) phrases only form on
    //    enumeration lines — prose phrases like "worker orchestration" are
    //    sentence fragments, not skills.
    for (let n = 4; n >= 2 && !(opts.enumPhrases && !ln.enum); n -= 1) {
      for (let i = 0; i + n <= tokens.length; i += 1) {
        const window = tokens.slice(i, i + n);
        if (!PHRASE_TAILS.has(window[n - 1])) continue;
        // Non-tail words may be generic ("web", "production") as long as at
        // least one is distinctive — the tail itself is often a stopword by
        // design ("development", "architecture", "services"). A leading
        // stopword means we caught a sentence fragment, not a skill phrase
        // ("and improved page performance", "products reliable web...").
        if (!/^[a-z0-9]/.test(window[0]) || STOP_WORDS.has(window[0]) || GENERIC_NOISE.has(window[0])) continue;
        // A window containing a standalone punctuation token ("confidential
        // military - operations"), a 1-char residue ("client s
        // engineering") or a possessive ("client's engineering") is a
        // sentence fragment, never a skill.
        if (window.some((w) => !/[a-z0-9]/.test(w) || w.length < 2 || w.includes("'"))) continue;
        // Interior function words mean we caught a prose fragment
        // ("processes and production systems", "step in your engineering",
        // "challenging products where performance") — genuine skill names
        // never carry connectors mid-phrase.
        if (window.slice(1, n - 1).some((w) => STOP_WORDS.has(w) || GENERIC_NOISE.has(w))) continue;
        // Verb-led windows are job duties, not skills ("enjoy building
        // scalable applications", "improve system performance reliability").
        if (VERB_LEAD.has(window[0])) continue;
        if (!window.slice(0, n - 1).some(isDistinctiveWord)) continue;
        if (window.some((_, j) => tokenConsumed(i + j))) continue;
        // Reject if this window is a sub-span of a longer recorded phrase.
        const phrase = prettyPhrase(window.join(" "));
        const isSub = [...found.keys()].some((t) => t.includes(phrase) && t !== phrase);
        if (isSub) continue;
        // Drop already-found shorter phrases this new phrase contains.
        for (const t of [...found.keys()]) {
          if (phrase.includes(t) && t !== phrase && !LEX_MAP.has(t)) found.delete(t);
        }
        note(phrase, C, segmentPriority(norm, offsets[i], section), area, raw);
        window.forEach((w, j) => { consumed.push([offsets[i + j], offsets[i + j] + w.length]); consumedWords.add(w); });
      }
    }

    // 3) Acronyms — 3+ chars, or 2-char only when it's a known lexicon term
    //    (filters state abbreviations like TX). An acronym must be a lexicon
    //    term or live on a skill-enumeration/requirements line — otherwise
    //    ALL-CAPS names, employers and headings ("MAHAM", "PGE", "EDUCATION")
    //    leak in.
    for (const match of raw.matchAll(ACRONYM_RE)) {
      const acronym = match[0].toLowerCase();
      if (STOP_WORDS.has(acronym) || GENERIC_NOISE.has(acronym)) continue;
      const canonical = VARIANT_LOOKUP.get(acronym) || acronym;
      const lexEntry = LEX_MAP.get(canonical);
      const known = !!lexEntry;
      // A plain acronym must never resolve to an ambiguity-guarded term —
      // "UI"/"GO"/"DART" still need their context or alias forms.
      if (lexEntry?.noPlain) continue;
      if (acronym.length < 3 && !known) continue;
      if (!known && !enumWords.has(acronym)) continue;
      const insidePhrase = [...found.keys()].some(
        (t) => t !== canonical && new RegExp(`(^|[ /])${escapeRe(acronym)}( |[/-]|$)`).test(t),
      );
      if (!insidePhrase) note(canonical, T, segmentPriority(norm, norm.indexOf(acronym), section), area, raw);
    }
  }

  // 4) Unigram fallback — only tokens that look technical or live on a
  //    skill-enumeration line; plain words in prose are never promoted.
  const phraseComponentWords = new Set();
  for (const t of found.keys()) {
    if (t.includes(" ") || t.includes("/") || t.includes("-")) {
      t.split(/[ /-]+/).forEach((w) => phraseComponentWords.add(w));
    }
  }
  const unigramStats = new Map(); // word → { count, line, area }
  for (const { raw, norm, contact, area } of normLines) {
    if (contact || !norm) continue;
    for (const word of norm.split(" ")) {
      const clean = word.replace(/^[.-]+|[.-]+$/g, "");
      // Keyword-shaped tokens only: letter-led, no /=@: separators left over
      // from URLs, and no id/phone digit runs ("id6772250439", "03094457115").
      if (!/^[a-z][a-z0-9+#.-]*$/.test(clean) || /\d{4,}/.test(clean)) continue;
      if (clean.length < 3 || STOP_WORDS.has(clean) || GENERIC_NOISE.has(clean)) continue;
      if (phraseComponentWords.has(clean) || consumedWords.has(clean)) continue; // already covered
      const stat = unigramStats.get(clean);
      if (stat) stat.count += 1;
      else unigramStats.set(clean, { count: 1, line: raw, area });
    }
  }
  const TECHY_TOKEN = /(?:[0-9+#./]|js$|sql$|db$|cli$|sdk$|api$|dev$|ops$|ui$|ux$)/;
  for (const [word, stat] of unigramStats) {
    if (found.has(word)) continue;
    const techy = TECHY_TOKEN.test(word);
    const inSkillContext = enumWords.has(word);
    if (techy && (inSkillContext || stat.count >= 2)) note(word, T, "medium", stat.area, stat.line);
    else if (inSkillContext && stat.count >= 2 && word.length >= 4 && !/ly$|ing$|ed$|tion$|ness$/.test(word)) note(word, T, "medium", stat.area, stat.line);
  }

  // Order: priority → category → count → alpha.
  const catRank = { technical: 0, competency: 1, soft: 2, role: 3 };
  return [...found.values()]
    .sort((a, b) =>
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
      || catRank[a.category] - catRank[b.category]
      || b.count - a.count
      || a.term.localeCompare(b.term));
}

// ── Matching ────────────────────────────────────────────────────────────────

// All normalized forms a keyword may legitimately match under: its canonical
// form, aliases, and a singular/plural toggle on the last word. Exported for
// UI-side chip highlighting.
export function termVariants(term) {
  const entry = LEX_MAP.get(term);
  const forms = new Set();
  if (entry) {
    for (const { variant, term: t } of VARIANT_INDEX) if (t === term) forms.add(variant);
    if (!entry.noPlain) forms.add(normalizeScan(term));
  } else {
    forms.add(normalizeScan(term));
  }
  const out = new Set();
  for (const f of forms) {
    out.add(f);
    const lastSpace = f.lastIndexOf(" ");
    const head = lastSpace === -1 ? f : f.slice(lastSpace + 1);
    const stem = lastSpace === -1 ? "" : f.slice(0, lastSpace + 1);
    if (head.length > 3 && /s$/.test(head) && !/(ss|us|is)$/.test(head)) out.add(stem + head.slice(0, -1));
    else if (!/s$/.test(head)) {
      out.add(stem + head + "s");
      if (/y$/.test(head)) out.add(stem + head.slice(0, -1) + "ies");
    }
  }
  return [...out].filter((v) => v.length > 1);
}

export function matchKeywordsToResume(entries, resumeText) {
  const norm = ` ${normalizeScan(resumeText)} `;
  const matched = [];
  const missing = [];
  for (const entry of entries) {
    const variants = termVariants(entry.term);
    const hit = variants.find((v) => findVariantHits(v, norm).length > 0);
    if (hit) matched.push({ ...entry, matchedOn: hit });
    else missing.push(entry);
  }
  return { matched, missing };
}

// Lowercase, separator-normalized form of a term — same normalization the
// matcher applies to document text.
export function normalizeTermText(text) {
  return normalizeScan(text);
}

// Engine terms are lowercase canonical ("ci/cd", "rest apis", "webrtc") —
// displayTerm renders them for the resume Skills list ("CI/CD", "REST APIs",
// "WebRTC", "Real-Time Streaming").
const ALWAYS_UPPER = new Set((
  "api apis rest sql nosql rpc http https tls ssl tcp udp dns ssh ftp json xml yaml html css sass scss js ts jsx tsx php aws gcp gke eks aks ec2 s3 rds iam vpc cdn ci cd cli sdk jwt oauth oauth2 oidc saml sso mfa rbac acl iac sre sla slo kpi okr crm erp cms pos saas paas iaas faas soa mvc mvvm mvp spa ssr ssg pwa seo sem ui ux dx ai ml dl nlp cv ocr ar vr xr iot gpu cpu tpu qa uat e2e tdd bdd ddd oop fp etl elt bi dw mq mqtt ws wss waf ddos siem soc gdpr hipaa pci iso ieee rfc utf ascii aes rsa pgp ca kvm qemu xen oci lxc nfs smb ldap ad nist cve cwe owasp edr xdr vpn bgp vlan nat dhcp arp snmp ntp qos lte wifi ble nfc rfid gps gis llvm jit wasm abi npm yarn pnpm b2b b2c c2c d2c p2p k8s xss csrf ssrf sqli idor lfi rfi hls rtmp llm rag crud orm odm"
).split(" "));

const BRAND_DISPLAY = new Map(Object.entries({
  "javascript": "JavaScript", "typescript": "TypeScript", "node.js": "Node.js",
  "next.js": "Next.js", "nest.js": "NestJS", "nuxt": "Nuxt", "vue": "Vue", "vue.js": "Vue.js",
  "react": "React", "react native": "React Native", "angular": "Angular", "angular.js": "AngularJS",
  "svelte": "Svelte", "jquery": "jQuery", "mongodb": "MongoDB", "postgresql": "PostgreSQL",
  "mysql": "MySQL", "mariadb": "MariaDB", "sqlite": "SQLite", "graphql": "GraphQL",
  "firebase": "Firebase", "tensorflow": "TensorFlow", "pytorch": "PyTorch", "keras": "Keras",
  "scikit-learn": "scikit-learn", "openai": "OpenAI", "openai api": "OpenAI API",
  "google play console": "Google Play Console", "hugging face": "Hugging Face",
  "oauth": "OAuth", "oauth 2.0": "OAuth 2.0",
  "github": "GitHub", "gitlab": "GitLab", "bitbucket": "Bitbucket", "youtube": "YouTube",
  "linkedin": "LinkedIn", "powershell": "PowerShell", "webassembly": "WebAssembly",
  "elasticsearch": "Elasticsearch", "kibana": "Kibana", "grafana": "Grafana",
  "prometheus": "Prometheus", "datadog": "Datadog", "new relic": "New Relic", "splunk": "Splunk",
  "docker": "Docker", "kubernetes": "Kubernetes", "terraform": "Terraform", "ansible": "Ansible",
  "jenkins": "Jenkins", "github actions": "GitHub Actions", "gitlab ci": "GitLab CI",
  "circleci": "CircleCI", "travis ci": "Travis CI", "azure devops": "Azure DevOps",
  "google cloud": "Google Cloud", "google cloud platform": "GCP", "amazon web services": "AWS",
  "microsoft azure": "Azure", "digitalocean": "DigitalOcean", "cloudflare": "Cloudflare",
  "vercel": "Vercel", "netlify": "Netlify", "heroku": "Heroku", "supabase": "Supabase",
  "prisma": "Prisma", "sequelize": "Sequelize", "typeorm": "TypeORM", "mongoose": "Mongoose",
  "redis": "Redis", "kafka": "Kafka", "rabbitmq": "RabbitMQ", "nginx": "NGINX",
  "apache": "Apache", "linux": "Linux", "ubuntu": "Ubuntu", "debian": "Debian",
  "centos": "CentOS", "fedora": "Fedora", "macos": "macOS", "ios": "iOS", "android": "Android",
  "flutter": "Flutter", "dart": "Dart", "kotlin": "Kotlin", "swift": "Swift", "swiftui": "SwiftUI",
  "objective-c": "Objective-C", "c#": "C#", "c++": "C++", "f#": "F#", ".net": ".NET",
  "asp.net": "ASP.NET", "laravel": "Laravel", "django": "Django", "flask": "Flask",
  "fastapi": "FastAPI", "rails": "Rails", "ruby on rails": "Ruby on Rails",
  "spring boot": "Spring Boot", "express": "Express", "express.js": "Express",
  "tailwind": "Tailwind CSS", "tailwind css": "Tailwind CSS", "bootstrap": "Bootstrap",
  "material ui": "Material UI", "chakra ui": "Chakra UI", "redux": "Redux", "mobx": "MobX",
  "xstate": "XState", "webpack": "webpack", "vite": "Vite", "esbuild": "esbuild",
  "rollup": "Rollup", "babel": "Babel", "eslint": "ESLint", "prettier": "Prettier",
  "jest": "Jest", "vitest": "Vitest", "mocha": "Mocha", "chai": "Chai", "jasmine": "Jasmine",
  "cypress": "Cypress", "playwright": "Playwright", "selenium": "Selenium",
  "puppeteer": "Puppeteer", "storybook": "Storybook", "figma": "Figma", "blender": "Blender",
  "unity": "Unity", "unreal engine": "Unreal Engine", "godot": "Godot", "opencv": "OpenCV",
  "pandas": "pandas", "numpy": "NumPy", "scipy": "SciPy", "matplotlib": "Matplotlib",
  "plotly": "Plotly", "jupyter": "Jupyter", "vscode": "VS Code", "intellij": "IntelliJ",
  "pycharm": "PyCharm", "webstorm": "WebStorm", "goland": "GoLand", "xcode": "Xcode",
  "android studio": "Android Studio", "postman": "Postman", "jira": "Jira",
  "confluence": "Confluence", "notion": "Notion", "slack": "Slack", "trello": "Trello",
  "asana": "Asana", "linear": "Linear", "salesforce": "Salesforce", "hubspot": "HubSpot",
  "stripe": "Stripe", "twilio": "Twilio", "auth0": "Auth0", "okta": "Okta",
  "app store": "App Store", "app store connect": "App Store Connect", "google play": "Google Play",
  "apis": "APIs", "rest": "REST APIs", "rest apis": "REST APIs", "rest api": "REST API", "apis development": "APIs Development",
  "webrtc": "WebRTC", "websocket": "WebSocket", "websockets": "WebSockets",
  "protobuf": "Protocol Buffers", "solidity": "Solidity", "web3": "Web3",
  "opentelemetry": "OpenTelemetry", "jaeger": "Jaeger", "zipkin": "Zipkin", "istio": "Istio",
  "envoy": "Envoy", "consul": "Consul", "vault": "Vault", "zookeeper": "ZooKeeper",
  "airflow": "Airflow", "snowflake": "Snowflake", "bigquery": "BigQuery", "redshift": "Redshift",
  "databricks": "Databricks", "spark": "Spark", "hadoop": "Hadoop", "hive": "Hive",
  "presto": "Presto", "trino": "Trino", "clickhouse": "ClickHouse", "power bi": "Power BI",
  "tableau": "Tableau", "looker": "Looker", "metabase": "Metabase", "excel": "Excel",
  "wordpress": "WordPress", "shopify": "Shopify", "woocommerce": "WooCommerce",
  "drupal": "Drupal", "grpc": "gRPC", "ipfs": "IPFS",
  "devops": "DevOps", "mlops": "MLOps", "llmops": "LLMOps", "gitops": "GitOps",
  "secops": "SecOps", "netsec": "NetSec", "infosec": "InfoSec", "opsec": "OpSec",
  "appsec": "AppSec", "devsecops": "DevSecOps", "chatgpt": "ChatGPT", "copilot": "Copilot",
}));

// CamelCase words inside longer phrases ("graphql apis" → "GraphQL APIs").
const WORD_BRAND = new Map(Object.entries({
  "graphql": "GraphQL", "javascript": "JavaScript", "typescript": "TypeScript",
  "mongodb": "MongoDB", "postgresql": "PostgreSQL", "mysql": "MySQL",
  "firebase": "Firebase", "github": "GitHub", "gitlab": "GitLab", "fastapi": "FastAPI",
  "devops": "DevOps", "nodejs": "Node.js", "nextjs": "Next.js", "reactjs": "React",
  "vuejs": "Vue.js", "angularjs": "AngularJS", "pytorch": "PyTorch",
  "tensorflow": "TensorFlow", "openai": "OpenAI", "webrtc": "WebRTC", "oauth": "OAuth",
  "nosql": "NoSQL", "elasticsearch": "Elasticsearch", "rabbitmq": "RabbitMQ",
  "wordpress": "WordPress", "woocommerce": "WooCommerce", "shopify": "Shopify",
  "salesforce": "Salesforce", "mailchimp": "Mailchimp", "sendgrid": "SendGrid",
  "twilio": "Twilio", "auth0": "Auth0", "opencv": "OpenCV", "numpy": "NumPy",
  "apis": "APIs", "websocket": "WebSocket", "websockets": "WebSockets",
}));

export function displayTerm(term) {
  const t = String(term || "").trim();
  if (!t) return t;
  const brand = BRAND_DISPLAY.get(t.toLowerCase());
  if (brand) return brand;
  return t.split(/([ /-])/).map((part) => {
    if (part === " " || part === "/" || part === "-") return part;
    const low = part.toLowerCase();
    if (ALWAYS_UPPER.has(low)) return part.toUpperCase();
    if (WORD_BRAND.has(low)) return WORD_BRAND.get(low);
    return part.charAt(0).toUpperCase() + part.slice(1);
  }).join("");
}

// Resolve a possibly-different surface form ("google cloud platform",
// "ci/cd pipelines", "K8s") back to an extracted engine entry via its
// variant set — used to map AI-generated terms onto deterministic metadata.
export function resolveEngineTerm(query, entries) {
  const norm = normalizeScan(query);
  if (!norm) return null;
  for (const entry of entries) {
    if (normalizeScan(entry.term) === norm) return entry;
    if (termVariants(entry.term).includes(norm)) return entry;
  }
  return null;
}

export function keywordPriorityReason(priority) {
  return {
    critical: "required by the job description",
    high: "listed in the job requirements",
    medium: "mentioned in the job description",
    nice: "nice-to-have in the job description",
  }[priority] || "found in the job description";
}

// Full deterministic analysis — same result shape the API returns.
export function analyzeKeywords({ jobDescription, resumeText = "" }) {
  const entries = analyzeJobDescription(jobDescription).slice(0, 40);
  const { matched, missing } = matchKeywordsToResume(entries, resumeText);
  const resumeEntries = resumeText ? analyzeJobDescription(resumeText).slice(0, 30) : [];
  return {
    jdKeywords: entries.map((e) => e.term),
    keywordDetails: entries.map(({ term, category, priority, count }) => ({ term, category, priority, count })),
    resumeKeywords: resumeEntries.map((e) => e.term),
    matchedKeywords: matched.map((e) => e.term),
    missingKeywords: missing.map((e) => e.term),
    suggestions: missing.map((e) => ({
      term: e.term,
      action: "add",
      reason: keywordPriorityReason(e.priority),
      category: e.category,
      priority: e.priority,
    })),
  };
}

// Canonical lexicon form of any surface string — "REST APIs" → "rest",
// "NodeJS" → "node.js". Unknown text normalizes through unchanged.
export function canonicalTerm(text) {
  const norm = normalizeScan(text);
  if (!norm) return "";
  return VARIANT_LOOKUP.get(norm) || norm;
}

// True when text resolves to a lexicon term — distinguishes real technology
// fragments ("Git" inside "Git/GitHub") from arbitrary words.
export function isLexiconTerm(text) {
  const norm = normalizeScan(text);
  if (!norm) return false;
  return LEX_MAP.has(VARIANT_LOOKUP.get(norm) || norm);
}

// One canonical entry per technology — "REST APIs"/"REST API"/"rest apis"
// collapse, "Node.js"/"NodeJS" collapse, while genuinely different entries
// ("App Store", "App Store Connect") stay separate. Original order survives.
export function dedupeTerms(list) {
  const seen = new Set();
  return (list || []).map((s) => String(s || "").trim()).filter((s) => {
    if (!s) return false;
    const key = canonicalTerm(s);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ── Structured resume extraction ────────────────────────────────────────────
// Runs the engine on each resume section separately so every keyword carries
// the section it was found in ("summary", "experience", "skills"…) plus the
// original evidence line. Skills lines get allowPlain so ambiguous plain
// forms ("Dart") count — the section is an explicit enumeration.

export const RESUME_SECTION_AREAS = [
  "headline", "summary", "experience", "education", "projects",
  "certificates", "skills", "languages", "achievements", "interests",
];

// Skills-list labels ("AI: …", "DevOps & Security: …") are category names,
// not skills — strip a short "Label:" prefix so it can't be extracted.
export function stripSkillLabel(s) {
  const m = String(s || "").match(/^(.{1,32}?):\s+(.+)$/s);
  if (!m || m[1].split(/\s+/).length > 4) return String(s || "").trim();
  return m[2].trim();
}

export function extractResumeKeywords(resume = {}) {
  const p = resume.profile || {};
  const entryLines = (list, keys) =>
    (list || [])
      .map((item) => keys.map((k) => String(item?.[k] || "").trim()).filter(Boolean).join("\n"))
      .filter(Boolean)
      .flatMap((text) => text.split("\n"));
  const chunks = [
    ["headline", [p.headline], { enumPhrases: true }],
    ["summary", [p.summary], { enumPhrases: true }],
    ["experience", entryLines(resume.experience, ["role", "company", "details"]), { enumPhrases: true }],
    ["education", entryLines(resume.education, ["degree", "school", "details"]), { enumPhrases: true }],
    ["projects", entryLines(resume.projects, ["name", "role", "details"]), { enumPhrases: true }],
    ["certificates", entryLines(resume.certificates, ["name", "issuer"]), { enumPhrases: true }],
    // Split "Python / FastAPI" into two skills but leave "CI/CD",
    // "Git/GitHub" and "HTML5/CSS3" joined — spaced slashes separate list
    // items, tight ones belong to a single technology name.
    ["skills", (resume.skills || []).map(stripSkillLabel).filter(Boolean).map((s) => s.replace(/\s+\/\s+|\s*[·,]\s*/g, " · ")), { allowPlain: true, enumPhrases: true }],
    ["languages", resume.languages || [], { enumPhrases: true }],
    ["achievements", resume.achievements || [], { enumPhrases: true }],
    ["interests", resume.interests || [], { enumPhrases: true }],
  ];
  const merged = new Map(); // term → entry (+areas[])
  const byArea = {};
  const sectionTextParts = [];
  for (const [area, lines, opts] of chunks) {
    const text = lines.map((l) => String(l || "").trim()).filter(Boolean).join("\n");
    if (!text) continue;
    sectionTextParts.push(text);
    const found = analyzeJobDescription(text, opts);
    byArea[area] = found;
    for (const e of found) {
      // Bare "api"/"apis" is a plural noun in prose ("…TMDB APIs"), not a
      // claimed skill — specific families (rest, graphql, openapi…) and
      // competencies (api development/design) carry the signal instead.
      if (e.term === "api") continue;
      const existing = merged.get(e.term);
      if (existing) {
        existing.count += e.count;
        if (!existing.areas.includes(area)) existing.areas.push(area);
      } else {
        merged.set(e.term, { ...e, area, areas: [area] });
      }
    }
  }
  return {
    entries: [...merged.values()],
    byArea,
    sectionText: sectionTextParts.join("\n"),
  };
}
