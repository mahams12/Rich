export type ServicePageData = {
  /** Route under the site root, e.g. "web-development". */
  slug: string;
  badge: string;
  /** Metadata <title> — unique per page. */
  title: string;
  /** Visible H1 — unique per page. */
  h1: string;
  description: string;
  keywords: string[];
  /** Intro paragraphs rendered under the H1. */
  hero: string[];
  /** Who the service fits — concrete buyer situations, not marketing personas. */
  whoFor: { title: string; text: string }[];
  problems: { title: string; text: string }[];
  deliverables: string[];
  /** Published starting points from the catalog — honest ranges, not quotes. */
  pricing: { item: string; price: string; note?: string }[];
  /** Typical delivery windows — indicative, confirmed in scope. */
  timeline: { phase: string; duration: string }[];
  process: { title: string; text: string }[];
  /** Verified stack only — drawn from the studio's published tech list and project technologies. */
  capabilities: string[];
  /** Verified project slugs from src/data/projects.ts. */
  projects: { slug: string; title: string; note: string }[];
  /** Verified post slugs from src/data/posts.ts. */
  posts: { slug: string; title: string }[];
  /** Internal links to sibling service pages. */
  siblings: { href: string; label: string }[];
  faqs: { q: string; a: string }[];
};

export const servicePages: ServicePageData[] = [
  {
    slug: "web-development",
    badge: "Web development",
    title: "Web Development Company — Custom Websites & Web Apps",
    h1: "Web development for businesses that need more than a template.",
    description:
      "NovexaHub is a web development company building custom websites, portals and web applications with Next.js, React and TypeScript. Enquire on WhatsApp or email.",
    keywords: [
      "web development company",
      "custom website development",
      "website development services",
      "Next.js development",
      "business website",
      "NovexaHub",
    ],
    hero: [
      "We build websites that carry a business: marketing sites, portals, dashboards and content platforms — designed first, engineered second, and launched with the SEO basics already in place.",
      "You can start two ways. Pick a ready-made website from the portfolio and we brand it for you, or bring a blank page and we scope a custom build around your content, integrations and launch window.",
      "We work with clients worldwide — scope, reviews and handover run over WhatsApp and email with overlap hours agreed for calls, so a project in London, Dubai or Sydney moves at the same pace as one down the road.",
    ],
    whoFor: [
      { title: "A business whose site stopped converting", text: "Traffic arrives but enquiries do not. We rebuild the page structure around one job — getting a visitor to talk to you." },
      { title: "A founder who needs to look real fast", text: "A ready-made site, branded and rewritten, can be live inside a week while the custom build is scoped properly." },
      { title: "A team drowning in content upkeep", text: "Services, locations and policies go into a maintainable structure your own team can edit without a developer on retainer." },
      { title: "An agency that needs build capacity", text: "We take scoped builds white-label — you keep the client, we ship the engineering." },
    ],
    problems: [
      { title: "A site that exists but does nothing", text: "No enquiry flow, no clear offer, no reason to come back. We rebuild around one job: turning a visit into a conversation." },
      { title: "Slow templates that all look the same", text: "Page builders get you online fast and then cap you. Our builds are component-based, so the site can grow without a rewrite." },
      { title: "Content stuck in someone's inbox", text: "We structure your services, locations, team and policies into a maintainable content model instead of hard-coded paragraphs." },
      { title: "SEO left as an afterthought", text: "Titles, canonicals, sitemap, structured data and internal links are part of the build, not a plugin installed after launch." },
    ],
    deliverables: [
      "Design system and page layouts in a shared reviewable file",
      "Responsive, accessible Next.js/React build",
      "Metadata, canonicals, sitemap and structured data",
      "Contact and enquiry flows wired to your inbox or CRM",
      "Content handover notes so your team can edit safely",
      "Launch support window agreed in scope",
    ],
    pricing: [
      { item: "Landing page or campaign site", price: "from $280", note: "One focused page, launch-ready" },
      { item: "Business website", price: "from $490", note: "Services, contact flow, SEO basics" },
      { item: "Hospitality or booking site", price: "from $890", note: "Menus, galleries, enquiry flow" },
      { item: "Real-estate or listing portal", price: "from $1,180", note: "Listings, search and detail pages" },
      { item: "Custom web application", price: "scoped", note: "Quoted against a written scope" },
    ],
    timeline: [
      { phase: "Scope and quote", duration: "1–3 days" },
      { phase: "Design direction", duration: "3–7 days" },
      { phase: "Build and reviews", duration: "1–4 weeks" },
      { phase: "Launch and handover", duration: "2–5 days" },
    ],
    process: [
      { title: "Scope", text: "We map pages, content sources, integrations and the launch window before quoting." },
      { title: "Design", text: "Layout direction and key screens are approved before build starts." },
      { title: "Build", text: "Component build with staging previews you can click through, not screenshots." },
      { title: "Launch", text: "Redirects, analytics checks and a handover call. Then we stay reachable." },
    ],
    capabilities: ["Next.js", "React", "TypeScript", "Tailwind CSS", "Node.js", "PostgreSQL", "Supabase", "CMS-friendly content models"],
    projects: [
      { slug: "real-estate-property-listing-management-platform", title: "Real Estate Listing Platform", note: "Property listings and management for real-estate teams." },
      { slug: "luxestay-hotel-booking", title: "LuxeStay Hotel Booking", note: "Room galleries and a booking enquiry flow for hospitality." },
      { slug: "tableandthyme-restaurant", title: "Table & Thyme Restaurant Site", note: "Menus, reservations and a warm brand presence." },
    ],
    posts: [
      { slug: "business-website-checklist-2026", title: "Business Website Checklist for 2026" },
      { slug: "website-development-cost-2026", title: "Website Development Cost in 2026: A Global Pricing Guide" },
      { slug: "ready-made-websites-vs-custom-software-projects", title: "Ready-Made Websites vs Custom Software Projects" },
    ],
    siblings: [
      { href: "/ecommerce-development", label: "Ecommerce development" },
      { href: "/custom-software-development", label: "Custom software" },
      { href: "/ui-ux-design", label: "UI/UX design" },
    ],
    faqs: [
      {
        q: "How much does a custom website cost with NovexaHub?",
        a: "Our published starting points are public: landing pages from $280, business sites from $490, hospitality sites from $890 and real-estate portals from $1,180. A final quote is confirmed on WhatsApp or email after we understand your content and integrations.",
      },
      {
        q: "Ready-made site or fully custom build — which should I pick?",
        a: "If your content fits a proven structure, a ready-made site gets you live faster and cheaper. If you need unusual flows, integrations or a very specific brand system, custom is the right spend. We will tell you honestly which fits before you commit.",
      },
      {
        q: "Do you handle SEO during the build?",
        a: "Yes at the technical level: indexable pages, unique metadata, canonical URLs, sitemap, robots rules, structured data and internal links. Rankings depend on content quality and authority over time — we do not sell guaranteed positions.",
      },
      {
        q: "Can you rebuild or restyle an existing website?",
        a: "Yes. Share the current URL and what is not working. If the base is sound we restyle and extend it; if it is fighting you, we rebuild the parts that matter and keep what works.",
      },
    ],
  },
  {
    slug: "mobile-app-development",
    badge: "Mobile apps",
    title: "Mobile App Development Company — Flutter, iOS & Android",
    h1: "Mobile app development for iOS and Android — one codebase, one team.",
    description:
      "NovexaHub builds mobile apps with Flutter and Firebase: fitness, delivery, telehealth, logistics and custom concepts. Enquire on WhatsApp or email.",
    keywords: [
      "mobile app development company",
      "Flutter app development",
      "iOS app development",
      "Android app development",
      "mobile app MVP",
      "NovexaHub",
    ],
    hero: [
      "We design and build mobile products with Flutter so one codebase serves iOS and Android — with Firebase behind it for auth, data and notifications where that stack fits.",
      "Start from a ready-made app in the portfolio — fitness, delivery, telehealth, logistics — or bring a new concept and we scope it screen by screen before writing a line of code.",
      "Engagements run remotely with clients worldwide: builds are shared as installable releases on a schedule, not as screenshots at the end.",
    ],
    whoFor: [
      { title: "A startup that needs an MVP users can install", text: "A scoped first release — the core flow, a real build on real phones — instead of a slide-deck prototype." },
      { title: "A business replacing a paper or WhatsApp process", text: "Bookings, orders, tracking or staff workflows turned into an app your customers and team actually use." },
      { title: "A team with a web product going mobile", text: "The companion app that shares your backend and brand instead of a second product built by strangers." },
      { title: "A founder comparing Flutter against two native apps", text: "One codebase is the honest cost answer for most early products — we will tell you when it is not." },
    ],
    problems: [
      { title: "Two platforms, twice the bill", text: "Flutter keeps iOS and Android on one codebase, so features ship together instead of trailing each other." },
      { title: "A prototype nobody can install", text: "We build toward a real release path: signing, store assets and a checklist, not a demo that only lives on one laptop." },
      { title: "Backend surprises mid-build", text: "Auth, data, notifications and payments are scoped up front so the app architecture matches the product, not the other way round." },
      { title: "Screens that fight thumbs", text: "We design for safe areas, reach and interrupted sessions — the way phones are actually held." },
    ],
    deliverables: [
      "Screen flows and a tappable design before build",
      "Flutter app for iOS and Android",
      "Firebase-backed auth, data and notification setup where scoped",
      "Store-ready assets checklist and release notes",
      "Handover documentation and a launch support window",
    ],
    pricing: [
      { item: "Fitness or education app", price: "from $1,190–$1,290", note: "Plans, progress, memberships" },
      { item: "Delivery or logistics app", price: "from $1,490–$1,590", note: "Orders, tracking, rider flows" },
      { item: "Telehealth or booking app", price: "from $1,680", note: "Appointments, profiles, reminders" },
      { item: "Custom app concept", price: "scoped", note: "Priced against screens and integrations" },
    ],
    timeline: [
      { phase: "Scope and quote", duration: "2–4 days" },
      { phase: "Flow design", duration: "1–2 weeks" },
      { phase: "Build and staged releases", duration: "3–8 weeks" },
      { phase: "Store checklist and launch", duration: "1–2 weeks" },
    ],
    process: [
      { title: "Scope", text: "Core screens, roles, offline needs and platform targets agreed before quoting." },
      { title: "Design", text: "Flow-first screens reviewed on a real device frame, not a desktop mockup." },
      { title: "Build", text: "Flutter build with staged reviews — you install builds, not screenshots." },
      { title: "Release", text: "Store checklist, assets and submission support per the agreed scope." },
    ],
    capabilities: ["Flutter", "Dart", "Firebase", "WebRTC-ready calling", "Push-ready notification UI", "iOS & Android"],
    projects: [
      { slug: "pulsefit-fitness-app", title: "PulseFit Fitness App", note: "Workout plans, progress charts and memberships." },
      { slug: "biteroute-food-delivery", title: "BiteRoute Food Delivery", note: "Menus, cart, tracking and rider-ready screens." },
      { slug: "social-messaging-feeds-app", title: "Social Messaging & Feeds App", note: "Profiles, feeds and messaging-ready mobile screens." },
    ],
    posts: [
      { slug: "mobile-app-and-flutter-software-projects-for-startups", title: "Mobile App & Flutter Software Projects for Startups" },
      { slug: "mobile-app-development-partner-checklist-2026", title: "Mobile App Development Partner Checklist for 2026" },
    ],
    siblings: [
      { href: "/web-development", label: "Web development" },
      { href: "/saas-development", label: "SaaS development" },
      { href: "/ui-ux-design", label: "UI/UX design" },
    ],
    faqs: [
      {
        q: "Do you build for both iOS and Android?",
        a: "Yes. We build with Flutter so one codebase produces both apps. Platform-specific work — store assets, permissions, release tracks — is part of the scoped release stage.",
      },
      {
        q: "How much does an app cost?",
        a: "Published starting points: fitness and education apps from about $1,190–$1,290, delivery and logistics apps from about $1,490–$1,590, telehealth from $1,680. Custom concepts are quoted after scoping screens and integrations.",
      },
      {
        q: "Can you take over an existing app?",
        a: "Often, yes. Share the stack and access details and we will tell you honestly whether extending or rebuilding is the cheaper path.",
      },
      {
        q: "Do you publish to the App Store and Play Store?",
        a: "We prepare store-ready builds, listings assets and a release checklist, and support submission per the agreed scope. Developer accounts and store fees stay with you — we will walk you through creating them if needed.",
      },
    ],
  },
  {
    slug: "custom-software-development",
    badge: "Custom software",
    title: "Custom Software Development Company — Systems Built Around Work",
    h1: "Custom software development for the way your team actually works.",
    description:
      "NovexaHub builds custom software: internal tools, dashboards, portals, integrations and feature modules. Scoped on WhatsApp or email — no checkout maze.",
    keywords: [
      "custom software development company",
      "business software development",
      "internal tools",
      "dashboard development",
      "software integrations",
      "NovexaHub",
    ],
    hero: [
      "Custom software earns its cost when it removes a repeated cost: a spreadsheet that breaks weekly, a process that lives in one person's head, five tools that refuse to share data.",
      "We build the small, sharp version first — the workflow, the dashboard, the integration — and only grow it where the real usage points. Modules like authentication, chat, payments and notifications are already battle-tested in our catalog, so custom does not mean starting from zero.",
      "Everything is scoped remotely and delivered in staged review builds, so teams in any time zone see working software on a schedule — not a reveal at the end.",
    ],
    whoFor: [
      { title: "An operations team running on spreadsheets", text: "The recurring process — orders, approvals, tracking, handoffs — becomes one system with owners and an audit trail." },
      { title: "A founder with tools that refuse to connect", text: "CRMs, payment providers, sheets and inboxes wired together with webhooks and a documented data model." },
      { title: "A product team that needs one module, not a rebuild", text: "Auth, chat, payments, notifications or admin tables dropped into what you already run." },
      { title: "A manager who cannot see the numbers", text: "Dashboards and reporting built around the metrics your team checks every morning." },
    ],
    problems: [
      { title: "Work tracked across five spreadsheets", text: "We turn the process into one system with statuses, owners and an audit trail instead of version-named files." },
      { title: "Tools that do not talk", text: "Integrations are planned before development — data models, webhooks and failure cases — not bolted on after." },
      { title: "A rebuild every time a feature is needed", text: "Feature modules — auth, chat, payments, notifications, admin tables — drop into what you already have." },
      { title: "Nobody can see the numbers", text: "Dashboards and reporting views built around the metrics your team actually checks every morning." },
    ],
    deliverables: [
      "Workflow map and scoped requirements before build",
      "Working software in staged review builds",
      "Admin views, roles and audit-friendly logs where needed",
      "Integration and webhook documentation",
      "Handover notes and a support window",
    ],
    pricing: [
      { item: "Feature module (auth, chat, notifications)", price: "from $180–$260", note: "Drop-in, documented" },
      { item: "Dashboard or reporting view", price: "from $760", note: "KPI views, roles, exports" },
      { item: "Internal tool or portal", price: "from $1,200", note: "Workflow, roles, audit trail" },
      { item: "Larger systems", price: "scoped", note: "Quoted against a written scope" },
    ],
    timeline: [
      { phase: "Process map and quote", duration: "2–5 days" },
      { phase: "Scope sign-off", duration: "2–5 days" },
      { phase: "Staged builds", duration: "2–6 weeks" },
      { phase: "Rollout and handover", duration: "3–7 days" },
    ],
    process: [
      { title: "Map", text: "We document the current process and the cost it creates before proposing software." },
      { title: "Scope", text: "The smallest build that removes the cost is defined — screens, roles, integrations." },
      { title: "Build", text: "Staged builds reviewed against real tasks, not abstract acceptance criteria." },
      { title: "Adopt", text: "Rollout notes, handover and a support window so the system survives first contact." },
    ],
    capabilities: ["Next.js", "React", "TypeScript", "Node.js", "PostgreSQL", "Supabase", "Webhooks & integrations", "Role-based admin views"],
    projects: [
      { slug: "ai-intelligent-scheduling-assistant", title: "AI Scheduling Assistant", note: "An intelligent scheduling tool built for real workflows." },
      { slug: "ledgerly-finance-dashboard", title: "Ledgerly Finance Dashboard", note: "Invoices, cashflow and client reporting for money teams." },
      { slug: "authkit-identity-module", title: "AuthKit Identity Module", note: "Login, register and protected routes as a drop-in feature." },
    ],
    posts: [
      { slug: "how-to-plan-software-integrations-before-development", title: "How to Plan Software Integrations Before Development Starts" },
      { slug: "how-to-choose-a-software-project-partner-novexahub", title: "How to Choose a Software Project Partner" },
    ],
    siblings: [
      { href: "/saas-development", label: "SaaS development" },
      { href: "/ai-automation", label: "AI automation" },
      { href: "/web-development", label: "Web development" },
    ],
    faqs: [
      {
        q: "What counts as custom software here?",
        a: "Anything built around your process instead of a template: internal tools, dashboards, portals, integrations between systems, and individual feature modules like authentication, chat, payments or notifications.",
      },
      {
        q: "How is pricing handled?",
        a: "Everything is quoted after scoping — nothing is charged through this website. Individual feature modules have published starting points (for example authentication from $180, payments from $260); larger systems are quoted against a written scope.",
      },
      {
        q: "Do we own the code?",
        a: "Yes. Handover includes the source, the documentation and the credentials transfer agreed in scope. No lock-in to us for hosting or future work.",
      },
      {
        q: "Can you integrate with tools we already use?",
        a: "That is the usual case. We plan integrations — APIs, webhooks, data models, failure handling — before development starts, and we will flag early if an existing tool cannot do what you need.",
      },
    ],
  },
  {
    slug: "ai-automation",
    badge: "AI automation",
    title: "AI Automation Agency — Workflows & Business Process Automation",
    h1: "AI automation that removes repetitive work from your business.",
    description:
      "NovexaHub builds AI automation: support assistants, workflow routing, lead capture and social posting systems. Scoped on WhatsApp or email.",
    keywords: [
      "AI automation agency",
      "AI workflow automation",
      "business process automation",
      "AI support agent",
      "lead automation",
      "NovexaHub",
    ],
    hero: [
      "The useful version of AI automation is boring: a form goes in, the right person gets notified, the status board updates, the follow-up happens. No science project, no new dashboard nobody opens.",
      "We map the repetitive process first, then automate the steps that are actually repeatable — with AI where it helps (answering, drafting, routing) and plain deterministic logic where it is cheaper and more reliable.",
      "Engagements run remotely for clients worldwide — the process map, flow design and handover all happen over WhatsApp, email and shared review builds.",
    ],
    whoFor: [
      { title: "A team answering the same questions daily", text: "A branded assistant handles the repeat questions, captures the lead and hands off when a human should step in." },
      { title: "A business losing leads between inboxes", text: "Every intake lands on a status board with an owner and a notification — nothing lives only in a chat thread." },
      { title: "A brand whose posting depends on memory", text: "Calendar-driven posting keeps the feed moving without a daily scramble or a forgotten week." },
      { title: "An operator burned by silent automation", text: "Audit-friendly logs and alert points mean failures surface to you before customers notice." },
    ],
    problems: [
      { title: "The same question answered forty times a week", text: "A branded AI assistant handles the repeats, captures the lead and hands off to a human when it should." },
      { title: "Work falling between inboxes", text: "Intake forms feed a status board with owners and notifications, so nothing lives only in a chat thread." },
      { title: "Posting that depends on someone remembering", text: "Calendar-driven social posting systems keep a brand moving without a daily scramble." },
      { title: "Automation that breaks silently", text: "We design audit-friendly logs and alert points, so when something fails you find out before your customers do." },
    ],
    deliverables: [
      "Process map showing exactly what gets automated",
      "Branded AI assistant or workflow UI as scoped",
      "Prompt starter kit and handoff rules for AI flows",
      "Notification and status-board setup",
      "Audit-friendly logs and an operations handover",
    ],
    pricing: [
      { item: "Social posting automation", price: "from $640", note: "Calendar, drafts, publish flow" },
      { item: "Lead capture automation", price: "from $890", note: "Intake, routing, notifications" },
      { item: "Branded AI support agent", price: "from $990", note: "Bounded answers, human handoff" },
      { item: "Workflow automation", price: "from $1,120", note: "Form to board to notification" },
      { item: "Custom AI workflow", price: "scoped", note: "Quoted against the process map" },
    ],
    timeline: [
      { phase: "Process map", duration: "2–4 days" },
      { phase: "Flow design", duration: "3–6 days" },
      { phase: "Build and test", duration: "1–3 weeks" },
      { phase: "Handover and tuning", duration: "2–5 days" },
    ],
    process: [
      { title: "Map", text: "We document the repeated process and where it costs time or loses leads." },
      { title: "Design", text: "The flow is drawn — inputs, decisions, AI steps, human handoffs — before build." },
      { title: "Build", text: "Assistant, forms, boards and notifications assembled and tested against real cases." },
      { title: "Operate", text: "Handover with prompt notes and a support window; we stay reachable for tuning." },
    ],
    capabilities: ["OpenAI", "Claude", "Make/Zapier-ready", "Webhooks", "Branded chat widgets", "Email & WhatsApp notification slots"],
    projects: [
      { slug: "whisper-ai-support-agent", title: "Whisper AI Support Agent", note: "Branded chat that answers, routes and captures leads." },
      { slug: "streamline-workflow-automation", title: "Streamline Workflow Automation", note: "Form in, status board, notifications out." },
      { slug: "ai-workforce-intelligence-skill-gap-platform", title: "AI Workforce Intelligence Platform", note: "Skill-gap analysis and workforce intelligence tooling." },
    ],
    posts: [
      { slug: "ai-automation-software-projects-for-growing-businesses", title: "AI Automation Software Projects for Growing Businesses" },
    ],
    siblings: [
      { href: "/ai-chatbot-development", label: "AI chatbot development" },
      { href: "/custom-software-development", label: "Custom software" },
      { href: "/saas-development", label: "SaaS development" },
    ],
    faqs: [
      {
        q: "What can you actually automate?",
        a: "Support and FAQ answering, lead capture and routing, intake-to-status-board workflows, social posting calendars, and custom AI workflows for any repetitive process. We will tell you if a process is too irregular to automate reliably.",
      },
      {
        q: "How much does AI automation cost?",
        a: "Published starting points: social posting automation from $640, lead automation from $890, a branded AI support agent from $990 and workflow automation from $1,120. Custom workflows are quoted after we map the process.",
      },
      {
        q: "Do you provide the AI model accounts?",
        a: "The build is yours; model API keys and third-party automation subscriptions stay in your name so you control spend and data. We set up and document the wiring.",
      },
      {
        q: "What happens when the AI gets something wrong?",
        a: "Every flow has human handoff rules and an audit log. AI answers within a bounded knowledge scope and escalates outside it — it does not improvise on your customers.",
      },
    ],
  },
  {
    slug: "saas-development",
    badge: "SaaS development",
    title: "SaaS Development Company — MVP to Product",
    h1: "SaaS development from a scoped MVP to a working product.",
    description:
      "NovexaHub builds SaaS products and MVPs: marketing site, app shell, auth, billing-ready checkout and dashboards. Scoped on WhatsApp or email.",
    keywords: [
      "SaaS development company",
      "SaaS MVP development",
      "SaaS application development",
      "SaaS dashboard",
      "product development",
      "NovexaHub",
    ],
    hero: [
      "A SaaS MVP is not a smaller product — it is the smallest product that proves the core workflow. We scope that workflow first, then build the marketing site, the app shell and the one thing users actually pay for.",
      "Our catalog already carries SaaS-shaped pieces — analytics dashboards, marketing-plus-app shells, auth and billing-ready checkout modules — so an MVP starts from proven parts, not a blank repo.",
      "We build remotely with founders worldwide: scope, design reviews and staged builds run on a shared schedule, and your launch checklist is agreed before the first commit.",
    ],
    whoFor: [
      { title: "A non-technical founder with a validated idea", text: "The scoped MVP — marketing site, app shell, the one payable workflow — without hiring a whole team first." },
      { title: "A technical founder who needs velocity", text: "Proven auth, billing and dashboard modules underneath, so the budget goes to your differentiator." },
      { title: "A team whose MVP became a rewrite loop", text: "A written scope and staged builds stop the endless restart — ship the smallest product that proves the workflow." },
      { title: "A business turning internal tooling into a product", text: "The workflow you already run, packaged with auth, billing and a marketing site that can sell it." },
    ],
    problems: [
      { title: "An MVP with forty features", text: "We cut scope to the workflow a user would pay for, and park the rest on a real roadmap instead of deleting it quietly." },
      { title: "Marketing site and product built by strangers", text: "The signup story and the app shell are designed together, so the promise on the landing page is the thing inside the product." },
      { title: "Auth and billing rebuilt from scratch", text: "Drop-in modules for authentication, checkout and subscriptions mean budget goes to your differentiator, not plumbing." },
      { title: "No picture of what users do", text: "Dashboards, saved views and analytics-friendly structure are part of the build, so you can see usage instead of guessing." },
    ],
    deliverables: [
      "Scoped MVP definition — one core workflow, written down",
      "Marketing site plus app shell in one design system",
      "Auth, checkout and subscription-ready modules",
      "Dashboard and reporting views for the metrics that matter",
      "Deployment, handover docs and a support window",
    ],
    pricing: [
      { item: "SaaS marketing + app shell", price: "from $1,350", note: "Landing, auth, app frame" },
      { item: "Analytics dashboard", price: "from $760", note: "KPIs, charts, saved views" },
      { item: "Custom MVP", price: "scoped", note: "Quoted against the core workflow" },
    ],
    timeline: [
      { phase: "Scope definition", duration: "3–5 days" },
      { phase: "Design system", duration: "1–2 weeks" },
      { phase: "MVP build", duration: "4–8 weeks" },
      { phase: "Launch and roadmap", duration: "1–2 weeks" },
    ],
    process: [
      { title: "Scope", text: "Core user, core workflow and the smallest payable version defined before quoting." },
      { title: "Design", text: "Marketing story and product screens designed as one system." },
      { title: "Build", text: "MVP assembled from proven modules plus the custom piece that makes it yours." },
      { title: "Grow", text: "Launch, watch real usage, then expand the roadmap in order of evidence." },
    ],
    capabilities: ["Next.js", "React", "TypeScript", "PostgreSQL", "Supabase", "Stripe-ready checkout", "Auth & role modules", "Analytics-ready views"],
    projects: [
      { slug: "crypto-tracker-cryptocurrency-news-market-analytics-website", title: "Crypto Tracker Analytics", note: "A market-analytics and news product for crypto." },
      { slug: "ledgerly-finance-dashboard", title: "Ledgerly Finance Dashboard", note: "KPI, invoice and cashflow views for money teams." },
      { slug: "checkout-plus-payments", title: "Checkout+ Payments", note: "Payment states and order summary without raw card storage." },
    ],
    posts: [
      { slug: "how-to-scope-a-saas-mvp-before-development", title: "How to Scope a SaaS MVP Before You Hire a Development Team" },
    ],
    siblings: [
      { href: "/custom-software-development", label: "Custom software" },
      { href: "/web-development", label: "Web development" },
      { href: "/ai-automation", label: "AI automation" },
    ],
    faqs: [
      {
        q: "What does a SaaS MVP include here?",
        a: "Typically: the marketing site, the app shell, authentication, a billing-ready checkout path, and the single core workflow the product charges for. Everything else is sequenced on a roadmap after real usage data.",
      },
      {
        q: "How much does a SaaS MVP cost?",
        a: "Published starting points: SaaS marketing-plus-app shells from about $1,350 and dashboards from $760. Custom MVPs are quoted against the scoped workflow — we write the scope down before any number is agreed.",
      },
      {
        q: "Can you build billing and subscriptions?",
        a: "We build Stripe-ready checkout, payment states and subscription UI. The merchant account and commercial terms stay with you; we wire and document the technical side.",
      },
      {
        q: "What happens after the MVP ships?",
        a: "You get handover documentation and a support window. Most teams then expand in order of usage evidence — we can continue on a scoped basis or hand a clean codebase to your in-house team.",
      },
    ],
  },
  {
    slug: "ecommerce-development",
    badge: "Ecommerce",
    title: "Ecommerce Development Company — Stores & Marketplaces",
    h1: "Ecommerce development for stores that need more than a template.",
    description:
      "NovexaHub builds ecommerce websites: catalogs, carts, checkout, brand shops and multi-vendor ready stores. Scoped on WhatsApp or email.",
    keywords: [
      "ecommerce development company",
      "custom ecommerce development",
      "online store development",
      "multi-vendor marketplace",
      "checkout integration",
      "NovexaHub",
    ],
    hero: [
      "A store lives or dies on the boring parts: product pages that answer questions, a cart that never surprises, checkout that does not leak orders. We build those parts properly, then make it look like your brand.",
      "Start from a ready-made storefront — a complete store OS or a beauty-and-lifestyle shop — or scope a custom store with subscriptions, wholesale rules or multi-vendor logic.",
      "We build stores for clients worldwide: catalog structure, payment provider and shipping rules are scoped for the regions you actually sell into, then reviewed in staged storefront builds.",
    ],
    whoFor: [
      { title: "A brand moving off a marketplace", text: "Your own storefront with your own margins — catalog, checkout and order flow built to carry the brand, not a template." },
      { title: "A store owner bleeding orders at checkout", text: "Totals, payment states and a real success path — the boring parts that actually decide whether a sale completes." },
      { title: "A seller outgrowing a theme's limits", text: "Subscriptions, kits, wholesale pricing or multi-vendor logic — custom store structure without a plugin ceiling." },
      { title: "A wholesaler bringing B2B ordering online", text: "Customer pricing, approval flows and repeat ordering structured for buyers who reorder, not browse." },
    ],
    problems: [
      { title: "A catalog that reads like a spreadsheet", text: "Product pages structured around buying decisions: what it is, what it costs, what happens next — plus lookbooks where the product deserves them." },
      { title: "Checkout that leaks orders", text: "Clear totals, payment states and a success path that confirms the order instead of hoping. No raw card storage anywhere." },
      { title: "A theme that fights your brand", text: "Storefronts are designed around your product photography and voice, not a template with your logo pasted on." },
      { title: "Growth blocked by the platform", text: "Subscriptions, kits, wholesale pricing and multi-vendor structure are buildable here — custom stores are not locked to a plugin's limits." },
    ],
    deliverables: [
      "Catalog and collection structure for your products",
      "Cart, checkout and order-status flows",
      "Payment-ready integration (provider account stays with you)",
      "Promo, subscription or multi-vendor logic as scoped",
      "Launch support and a handover your team can run",
    ],
    pricing: [
      { item: "Cart or checkout module", price: "from $360", note: "Drops onto an existing site" },
      { item: "Beauty or lifestyle shop", price: "from $870", note: "Lookbooks, kits, product cards" },
      { item: "Full online store", price: "from $1,490", note: "Catalog, cart, checkout, orders" },
      { item: "Marketplace or wholesale logic", price: "scoped", note: "Quoted against vendor rules" },
    ],
    timeline: [
      { phase: "Scope and quote", duration: "2–4 days" },
      { phase: "Storefront design", duration: "1–2 weeks" },
      { phase: "Build and payment wiring", duration: "2–6 weeks" },
      { phase: "Test orders and launch", duration: "3–7 days" },
    ],
    process: [
      { title: "Scope", text: "Catalog size, currencies, shipping regions and any marketplace rules agreed first." },
      { title: "Design", text: "Product page and checkout flows approved before the build." },
      { title: "Build", text: "Storefront assembled, payment path wired, order states tested end to end." },
      { title: "Launch", text: "Test orders, handover and a support window for the first trading weeks." },
    ],
    capabilities: ["Next.js", "React", "Stripe-ready checkout", "PostgreSQL", "Subscription & kit logic", "Multi-vendor structure"],
    projects: [
      { slug: "ai-powered-multi-vendor-e-commerce-platform", title: "AI Multi-Vendor E-Commerce Platform", note: "A multi-vendor marketplace with AI-assisted tooling." },
      { slug: "glowbar-beauty-shop", title: "GlowBar Beauty Shop", note: "Lookbooks, kits and subscription-ready product cards." },
      { slug: "cartdrawer-shopping-cart", title: "CartDrawer Cart Module", note: "A cart drawer you can drop onto an existing site." },
    ],
    posts: [
      { slug: "ecommerce-product-page-design-practical-buying-guide", title: "Ecommerce Product Pages: A Practical Blueprint" },
      { slug: "shopify-expiring-offline-access-token-migration-2027", title: "Shopify Offline Access Token Migration: A 2027 Checklist" },
    ],
    siblings: [
      { href: "/web-development", label: "Web development" },
      { href: "/saas-development", label: "SaaS development" },
      { href: "/ui-ux-design", label: "UI/UX design" },
    ],
    faqs: [
      {
        q: "How much does an ecommerce site cost?",
        a: "Published starting points: a cart module from $360, a beauty or lifestyle shop from $870 and a full online store from $1,490. Subscriptions, wholesale and multi-vendor stores are quoted after scoping.",
      },
      {
        q: "Can you build a multi-vendor marketplace?",
        a: "Yes — vendor catalogs, split views and marketplace rules are part of our custom store work. The exact structure (commissions, payouts, moderation) is scoped before quoting because it drives the build significantly.",
      },
      {
        q: "Which payment providers do you support?",
        a: "Checkout is built payment-provider-ready — Stripe-style flows with webhook-friendly order states. The merchant account stays in your name; we never store raw card details.",
      },
      {
        q: "Can you move us off Shopify or WooCommerce?",
        a: "We can rebuild the storefront and migrate catalog structure. Whether migration or staying-put is right depends on what is actually painful — share the current store and we will give an honest answer.",
      },
    ],
  },
  {
    slug: "ui-ux-design",
    badge: "UI/UX design",
    title: "UI/UX Design — Product, Brand & Print-Ready Design",
    h1: "UI/UX design for websites, apps and brands that explain themselves.",
    description:
      "NovexaHub designs UI/UX for web and mobile, brand identity systems, posters, banners and product design. Scoped on WhatsApp or email.",
    keywords: [
      "UI UX design agency",
      "product design",
      "brand identity design",
      "web app design",
      "poster and banner design",
      "NovexaHub",
    ],
    hero: [
      "Good design work is invisible in the right way: screens that explain themselves, a brand system that survives contact with a real poster, product pages that answer before a customer asks.",
      "We design for web and mobile interfaces, brand identity, and the physical-adjacent work studios usually outsource — posters, banners, packaging direction and product shots — all in one visual language.",
      "Design reviews run in shared files with staged walkthroughs, so clients in any time zone see and comment on the work as it is made.",
    ],
    whoFor: [
      { title: "A product whose screens confuse users", text: "Flow-first redesign — users reach the goal without a tooltip tour, reviewed on real device frames." },
      { title: "A founder whose brand is just a logo", text: "The full identity system — palette, type, lockups, social kits — so the brand survives beyond the launch post." },
      { title: "A team whose channels look like different companies", text: "Posters, banners, product art and UI screens produced in one visual language." },
      { title: "A developer tired of designs that can't be built", text: "Tokens, named styles and export-ready assets — files made for engineers, not just for applause." },
    ],
    problems: [
      { title: "Screens that need a manual", text: "Flow-first design: users should reach the goal without a tooltip tour. We prototype and review on real frames before build." },
      { title: "A logo with no system behind it", text: "Identity work ships with usage rules — color, type, lockups, social kits — so the brand survives beyond the first launch." },
      { title: "Every channel looking like a different company", text: "Posters, banners, product art and UI screens share one visual language, so the campaign and the product match." },
      { title: "Design that dies at handoff", text: "Figma files with named styles and export-ready assets mean your developers actually build what was designed." },
    ],
    deliverables: [
      "Screen flows and prototypes for web or mobile",
      "Design tokens and a usable component style",
      "Brand identity: logo usage, palette, type, social kits",
      "Print-ready posters, banners and campaign sizes",
      "Handover files a developer can build from directly",
    ],
    pricing: [
      { item: "Web or app UI project", price: "from $540", note: "Flows, screens, design system" },
      { item: "Brand identity kit", price: "from $540", note: "Logo usage, palette, type, kits" },
      { item: "Poster or banner", price: "from $150–$180", note: "Print-ready with bleed" },
      { item: "Product design", price: "from $420", note: "Packaging and product visuals" },
    ],
    timeline: [
      { phase: "Brief", duration: "1–3 days" },
      { phase: "Visual direction", duration: "3–6 days" },
      { phase: "Design production", duration: "1–3 weeks" },
      { phase: "Handover", duration: "1–3 days" },
    ],
    process: [
      { title: "Listen", text: "Audience, competitors, words you love and words to avoid — before any pixels." },
      { title: "Direction", text: "A visual direction agreed first, so we refine one path instead of guessing ten." },
      { title: "Design", text: "Screens, system and collateral produced in reviewable stages." },
      { title: "Handover", text: "Organized source files, exports and usage notes — plus a revision round per scope." },
    ],
    capabilities: ["Figma", "Adobe", "Design tokens & systems", "Print-ready exports", "Web & mobile UI", "Brand identity systems"],
    projects: [
      { slug: "storygrid-content-platform", title: "StoryGrid Content Platform", note: "Editorial-first design for media and content brands." },
      { slug: "glowbar-beauty-shop", title: "GlowBar Beauty Shop", note: "Lookbook-led product design for a beauty brand." },
      { slug: "pageforge-frontend-pages", title: "PageForge Frontend Pages", note: "Interface and page design built to be built." },
    ],
    posts: [
      { slug: "ecommerce-product-page-design-practical-buying-guide", title: "Ecommerce Product Pages: A Practical Blueprint" },
    ],
    siblings: [
      { href: "/web-development", label: "Web development" },
      { href: "/mobile-app-development", label: "Mobile app development" },
      { href: "/ecommerce-development", label: "Ecommerce development" },
    ],
    faqs: [
      {
        q: "What does a UI/UX engagement include?",
        a: "Flows, screens, prototypes and a usable design system — typically starting from $540 for a web or app UI project. Posters start from $180, banners from $150 and full brand identity from $540 per our published catalog.",
      },
      {
        q: "Do you only design, or do you build too?",
        a: "Both. Design-only is fine — you get organized Figma files a developer can build from. But because we also engineer, our designs are made to be built, not admired.",
      },
      {
        q: "Can you restyle an existing product?",
        a: "Yes — a restyle keeps your working product and replaces the visual system. That is usually the fastest way to make a credible product look credible too.",
      },
      {
        q: "Do you do print work as well as screens?",
        a: "Yes: posters, banners, roll-ups, packaging direction and campaign sizes, exported print-ready with bleed. Print production itself stays with your printer.",
      },
    ],
  },
  {
    slug: "ai-chatbot-development",
    badge: "AI chatbots",
    title: "AI Chatbot Development — Branded Support & Lead Capture",
    h1: "AI chatbot development for support and lead capture that hands off cleanly.",
    description:
      "NovexaHub builds AI chatbots: branded support assistants, knowledge-grounded answers, lead capture and human handoff. Scoped on WhatsApp or email.",
    keywords: [
      "AI chatbot development",
      "custom chatbot",
      "AI support assistant",
      "lead capture chatbot",
      "chatbot for website",
      "NovexaHub",
    ],
    hero: [
      "A support chatbot fails two ways: it invents answers, or it traps users who need a human. Ours are built against a bounded knowledge scope with explicit handoff rules — answer what it knows, escalate what it does not.",
      "The widget is the visible part; the useful part is behind it: knowledge-ready prompts, lead capture, transcripts and admin notes your team can maintain.",
      "Built remotely for sites worldwide — we gather your real questions and policies, then test the bot against transcripts before it ever meets a customer.",
    ],
    whoFor: [
      { title: "A store or service with repeat questions", text: "Sizing, shipping, pricing, policies — answered instantly from your real documents, in your brand's voice." },
      { title: "A team losing after-hours leads", text: "The bot captures name, need and contact details while you sleep, then hands the transcript to your inbox." },
      { title: "A support inbox drowning in tickets", text: "Bounded answers for the known questions, clean escalation to a human for the rest — with context attached." },
      { title: "A founder burned by a hallucinating bot", text: "A bounded knowledge scope and refusal rules — it escalates instead of improvising on your customers." },
    ],
    problems: [
      { title: "A chatbot that hallucinates your pricing", text: "Answers are grounded in a defined knowledge scope — FAQs, policies, product facts — not the open internet." },
      { title: "Users trapped in a bot loop", text: "Explicit handoff rules route to a human with the transcript attached, before frustration turns into a lost lead." },
      { title: "Conversations that vanish", text: "Lead capture and transcript views mean every chat either resolves, becomes a lead or teaches you what to add next." },
      { title: "A widget that screams third-party", text: "The chat is branded to your site and tone of voice, so it reads like your team, not an embedded vendor." },
    ],
    deliverables: [
      "Branded chat widget for your site",
      "Knowledge-ready prompts from your real FAQs and policies",
      "Lead capture and routing to your inbox or CRM",
      "Human handoff flow with transcripts",
      "Admin prompt notes and an operations handover",
    ],
    pricing: [
      { item: "Chat feature module", price: "from $190", note: "Threads, tickets, chat UI" },
      { item: "Branded AI support agent", price: "from $990", note: "Grounded answers, lead capture" },
      { item: "Custom bot logic", price: "scoped", note: "Quoted against the knowledge scope" },
    ],
    timeline: [
      { phase: "Knowledge collection", duration: "2–4 days" },
      { phase: "Scope and rules", duration: "2–4 days" },
      { phase: "Build and transcript testing", duration: "1–3 weeks" },
      { phase: "Tuning handover", duration: "2–4 days" },
    ],
    process: [
      { title: "Collect", text: "We gather your real questions, policies and tone — the knowledge scope is the product." },
      { title: "Design", text: "Answer scope, refusal rules and handoff triggers agreed before build." },
      { title: "Build", text: "Widget, prompts, lead capture and transcripts assembled and tested." },
      { title: "Tune", text: "Real transcripts show what to add; we hand over the notes to keep tuning." },
    ],
    capabilities: ["OpenAI", "Claude", "Knowledge-grounded prompts", "Webhooks", "Lead capture forms", "Transcript & admin views"],
    projects: [
      { slug: "whisper-ai-support-agent", title: "Whisper AI Support Agent", note: "Answers, routes and captures leads with human handoff." },
      { slug: "pulsechat-live-chat", title: "PulseChat Live Chat", note: "Threads, tickets and a support-ready chat UI." },
    ],
    posts: [
      { slug: "ai-automation-software-projects-for-growing-businesses", title: "AI Automation Software Projects for Growing Businesses" },
    ],
    siblings: [
      { href: "/ai-automation", label: "AI automation" },
      { href: "/custom-software-development", label: "Custom software" },
      { href: "/web-development", label: "Web development" },
    ],
    faqs: [
      {
        q: "How much does a custom chatbot cost?",
        a: "A branded AI support agent starts from $990 in our published catalog, and a chat feature module from $190. Custom bot logic is quoted after we see the knowledge scope.",
      },
      {
        q: "Will the bot make things up?",
        a: "It answers within a bounded knowledge scope built from your real FAQs, policies and product facts, and escalates outside it. Grounding and handoff rules are part of the build, not an upgrade.",
      },
      {
        q: "Where do captured leads go?",
        a: "Wherever you work: email, WhatsApp or a webhook into your CRM. Routing is configured per the scope and documented at handover.",
      },
      {
        q: "Can it live on an existing website?",
        a: "Yes. The widget embeds on an existing site, and the prompt layer is independent of your CMS. Share the site and we will confirm fit before quoting.",
      },
    ],
  },
  {
    slug: "graphic-design",
    badge: "Graphic design",
    title: "Graphic Design Services — Posters, Banners & Branding",
    h1: "Graphic design for posters, banners, branding and product visuals.",
    description:
      "NovexaHub designs posters, banners, brand identity kits, product visuals and campaign creatives — print-ready and digital. Scoped on WhatsApp or email.",
    keywords: [
      "graphic design services",
      "poster design",
      "banner design",
      "brand identity design",
      "print design",
      "NovexaHub",
    ],
    hero: [
      "Print and digital design that comes from one visual language — posters, banners, roll-ups, social creatives, brand kits and product visuals that look like they came from the same company, because they did.",
      "Every piece ships with organized source files and export-ready formats, so what you approve is exactly what goes to the printer or the feed.",
      "Briefs and proofs move over email and shared files, so a poster run in one country and a brand kit in another move on the same schedule.",
    ],
    whoFor: [
      { title: "A business whose assets look unrelated", text: "Posters, banners, packaging and social work pulled into one design system — same type, palette and rules." },
      { title: "A team whose printer keeps rejecting files", text: "Correct bleed, sizes and PDF packaging — designed for production, not just for screens." },
      { title: "A founder with a logo but no brand", text: "Identity work ships with usage rules, color, type and social kits — not just a mark in a folder." },
      { title: "A campaign that needs everything at once", text: "Campaign kits bundle ads, posters, banners and creatives in one drop, on one schedule." },
    ],
    problems: [
      { title: "Every asset looking like a different brand", text: "Poster, banner, packaging and social work produced inside one design system — same type, same palette, same rules." },
      { title: "Printer rejects the files", text: "Print-ready exports with correct bleed, sizes and PDF packaging — designed for production, not just for screens." },
      { title: "A logo with no system around it", text: "Brand identity work includes usage rules, color, type and social kits — not just a mark in a folder." },
      { title: "Campaign assets assembled last-minute", text: "Campaign kits bundle ads, posters, banners and short video-ready creatives in one drop, on one schedule." },
    ],
    deliverables: [
      "Posters, banners and roll-ups in print and digital crops",
      "Brand identity: logo usage, palette, type and social kits",
      "Product visuals: packaging direction, labels and product-page art",
      "Editable source files plus PNG/PDF exports",
      "One revision round per scoped item",
    ],
    pricing: [
      { item: "Banners", price: "from $150", note: "Digital and print crops" },
      { item: "Posters", price: "from $180", note: "Print-ready with bleed" },
      { item: "Product design", price: "from $420", note: "Packaging and product visuals" },
      { item: "Brand identity or campaign kit", price: "from $540", note: "Full system or bundle" },
    ],
    timeline: [
      { phase: "Brief", duration: "1–2 days" },
      { phase: "Visual direction", duration: "2–5 days" },
      { phase: "Design and revisions", duration: "3–10 days" },
      { phase: "Export and delivery", duration: "1–2 days" },
    ],
    process: [
      { title: "Brief", text: "Sizes, copy, logos and the feeling — quiet luxury, loud launch, cafe or tech." },
      { title: "Direction", text: "One visual direction agreed before production starts." },
      { title: "Design", text: "Assets produced in reviewable stages across every size you need." },
      { title: "Export", text: "Print-ready and digital files delivered with source and usage notes." },
    ],
    capabilities: ["Figma", "Adobe", "Print-ready exports & bleed", "Brand systems", "Campaign kits", "Packaging direction"],
    projects: [
      { slug: "storygrid-content-platform", title: "StoryGrid Content Platform", note: "Editorial-first visual design for media brands." },
      { slug: "glowbar-beauty-shop", title: "GlowBar Beauty Shop", note: "Lookbook and product-story visuals for a beauty brand." },
      { slug: "adlume-campaign-ads", title: "AdLume Beautiful Ads", note: "Static and motion ad creatives for feeds and display." },
    ],
    posts: [],
    siblings: [
      { href: "/ui-ux-design", label: "UI/UX design" },
      { href: "/video-editing", label: "Video editing" },
      { href: "/web-development", label: "Web development" },
    ],
    faqs: [
      {
        q: "How much does graphic design cost?",
        a: "Published starting points: banners from $150, posters from $180, product design from $420, brand identity from $540 and a full campaign kit from $540. Multi-piece projects are quoted after a short brief.",
      },
      {
        q: "Do you deliver print-ready files?",
        a: "Yes — PDF with bleed and correct dimensions for print, plus optimized PNG/web crops for digital use. Printing itself stays with your print shop.",
      },
      {
        q: "Can you match our existing brand?",
        a: "Yes. Share the logo files, palette and any examples of what you like. If the brand system does not exist yet, identity design is a service on its own.",
      },
      {
        q: "How many revisions are included?",
        a: "One revision round is included per scoped item, defined before work starts. Larger changes are quoted openly rather than quietly absorbed.",
      },
    ],
  },
  {
    slug: "video-editing",
    badge: "Video editing",
    title: "Video Editing Services — Reels, Ads & Explainers",
    h1: "Video editing for reels, ads, explainers and showreels.",
    description:
      "NovexaHub edits videos for brands and creators: hook-led reels, short ads, explainers, YouTube cuts and showreels with captions and clean color.",
    keywords: [
      "video editing services",
      "reels editing",
      "ad video editing",
      "explainer video",
      "showreel editing",
      "NovexaHub",
    ],
    hero: [
      "Editing that is built for the feed it lives in: hook-first pacing, captions that survive muted autoplay, platform crops that do not chop your product in half.",
      "Send raw clips and a reference — get back masters plus 9:16, 1:1 and 16:9 exports with thumbnail stills, ready to post.",
      "Footage and feedback move over shared links — clients worldwide send clips and get review cuts back on an agreed schedule.",
    ],
    whoFor: [
      { title: "A brand with raw footage piling up", text: "Clips become finished reels and ads on a defined turnaround — captions and thumbnails included." },
      { title: "A creator posting on every platform", text: "Every edit exports in 9:16, 1:1 and 16:9 so the same story works on Reels, TikTok and YouTube." },
      { title: "A team whose message dies on mute", text: "Caption styles and pacing designed for sound-off viewing first — where most feeds are watched." },
      { title: "A business tired of templated edits", text: "Brand-matched color, type and pacing — the cut looks like your brand, not a CapCut default." },
    ],
    problems: [
      { title: "Footage that never gets posted", text: "Raw clips become finished reels and ads on a defined turnaround, with captions and thumbnails included." },
      { title: "One crop fits nothing", text: "Every edit exports in 9:16, 1:1 and 16:9, so the same story works on Reels, TikTok, YouTube and ads." },
      { title: "Muted autoplay kills the message", text: "Caption styles and visual pacing designed for sound-off viewing first." },
      { title: "Edits that look templated", text: "Brand-matched color, type and pacing — the cut looks like your brand, not a CapCut default." },
    ],
    deliverables: [
      "Hook-first edited masters for the agreed length and format",
      "Captions, sound-bed slots and thumbnail stills",
      "9:16, 1:1 and 16:9 platform crops",
      "Ads, explainers and showreels as scoped",
      "One revision round per scoped edit",
    ],
    pricing: [
      { item: "Social posting pack", price: "from $240", note: "Ready-to-post reels set" },
      { item: "Ad creatives", price: "from $260", note: "Feed-native ad edits" },
      { item: "Edited video pack", price: "from $320", note: "Masters plus platform crops" },
      { item: "Campaign bundle", price: "from $540", note: "Video plus creative assets" },
    ],
    timeline: [
      { phase: "Brief and footage", duration: "1–2 days" },
      { phase: "First cut", duration: "2–4 days" },
      { phase: "Polish pass", duration: "1–3 days" },
      { phase: "Export and delivery", duration: "1 day" },
    ],
    process: [
      { title: "Brief", text: "Raw clips, brand references, length, platform and the CTA the video needs." },
      { title: "Cut", text: "First cut for review — pacing, hook and structure agreed before polish." },
      { title: "Polish", text: "Color, captions, sound bed and brand finish applied." },
      { title: "Export", text: "Platform-ready masters and stills delivered per the scope." },
    ],
    capabilities: ["Premiere / CapCut-ready", "After Effects-ready", "Caption styles", "9:16, 1:1 & 16:9 exports", "Thumbnail stills", "Brand-matched color"],
    projects: [
      { slug: "cuthouse-video-edit-pack", title: "CutHouse Video Edit Pack", note: "Reels, ads, explainers and showreels cut to feel expensive." },
      { slug: "adlume-campaign-ads", title: "AdLume Beautiful Ads", note: "Static and motion ad creatives for Meta, TikTok and display." },
      { slug: "reels-engine", title: "Reels Engine Social Feature", note: "Vertical video feed, stories and profile grid module." },
    ],
    posts: [],
    siblings: [
      { href: "/graphic-design", label: "Graphic design" },
      { href: "/ui-ux-design", label: "UI/UX design" },
      { href: "/ecommerce-development", label: "Ecommerce development" },
    ],
    faqs: [
      {
        q: "How much does video editing cost?",
        a: "Published starting points: social posting packs from $240, ad creatives from $260 and edited video packs from $320 — campaign bundles that include video start from $540. Series and retainers are quoted per volume.",
      },
      {
        q: "What do you need from us to start?",
        a: "Raw clips (or a clear shot list), brand references, the target length, the platform and the call-to-action. The more specific the reference, the faster the first cut lands right.",
      },
      {
        q: "Do you shoot video as well?",
        a: "Editing is the service — we work from your raw footage or approved stock. Original film production and paid ad accounts stay on your side.",
      },
      {
        q: "Which formats do we get?",
        a: "Edited masters plus 9:16, 1:1 and 16:9 platform crops, captions and thumbnail stills — per the scoped pack.",
      },
    ],
  },
  {
    slug: "nextjs-development",
    badge: "Next.js development",
    title: "Next.js Development Company — React Apps, Sites & MVPs",
    h1: "Next.js development for fast sites, apps and products that need to rank and convert.",
    description:
      "NovexaHub is a Next.js development company: server-rendered sites, web apps, MVPs and storefronts with React, TypeScript and Tailwind. Enquire on WhatsApp or email.",
    keywords: [
      "Next.js development company",
      "Next.js developers",
      "React development company",
      "Next.js web app",
      "Next.js MVP development",
      "NovexaHub",
    ],
    hero: [
      "This site is a Next.js build — server-rendered pages, edge deployment on Cloudflare, real Core Web Vitals headroom. We build client products on the same stack we run in production ourselves.",
      "Next.js earns its complexity when the page has to do three jobs: load fast for a visitor, render for a crawler, and behave like an app. If your project is a marketing site, a content platform, a dashboard or an MVP that needs SEO plus app behaviour, this is the stack that does it without two codebases.",
      "We work with clients worldwide on scoped builds — design reviews and staging previews run on a shared link, not a handoff meeting.",
    ],
    whoFor: [
      { title: "A business that needs SEO and app behaviour", text: "Server rendering for crawlers, client interactivity for users — one codebase, no iframe hacks." },
      { title: "A founder building a SaaS or dashboard MVP", text: "Auth, data views and the app shell on a stack an investor demo and a real user can both survive." },
      { title: "A team migrating off a slow SPA", text: "Client-rendered apps that hit the LCP ceiling get rebuilt route-by-route with server rendering where it counts." },
      { title: "An owner whose WordPress site hit its ceiling", text: "Component-based pages that score on Core Web Vitals instead of fighting plugin weight." },
    ],
    problems: [
      { title: "A site Google reads as an empty shell", text: "Client-only rendering ships an empty <div> to crawlers. Server-rendered routes mean the HTML carries the content, the metadata and the links." },
      { title: "Page speed that plateaus", text: "Route-level code splitting, image optimization and edge caching are built into the framework — not bolted on." },
      { title: "Marketing site and app maintained twice", text: "One codebase serves the public pages and the signed-in product — shared design system, shared components." },
      { title: "A build nobody can take over", text: "Standard Next.js, typed code and handover docs mean your next developer starts from documentation, not archaeology." },
    ],
    deliverables: [
      "Server-rendered Next.js/React build with TypeScript",
      "Metadata, canonicals, sitemap and structured data per route",
      "Edge deployment setup (Cloudflare Workers or Vercel)",
      "Auth, data and third-party integrations as scoped",
      "Handover documentation and a launch support window",
    ],
    pricing: [
      { item: "Marketing site on Next.js", price: "from $490", note: "Pages, contact flow, SEO basics" },
      { item: "Web app or dashboard", price: "from $760", note: "Auth, data views, role access" },
      { item: "SaaS marketing + app shell", price: "from $1,350", note: "Public site plus product frame" },
      { item: "Custom build", price: "scoped", note: "Quoted against a written scope" },
    ],
    timeline: [
      { phase: "Scope and quote", duration: "1–3 days" },
      { phase: "Design direction", duration: "3–7 days" },
      { phase: "Build and staging reviews", duration: "1–4 weeks" },
      { phase: "Deploy and handover", duration: "2–5 days" },
    ],
    process: [
      { title: "Scope", text: "Routes, data sources, rendering strategy and the launch window agreed before quoting." },
      { title: "Design", text: "Page layouts and component direction approved before build." },
      { title: "Build", text: "Route-by-route build with staging previews you can click through." },
      { title: "Deploy", text: "Edge deployment, redirects, analytics checks and a handover call." },
    ],
    capabilities: ["Next.js", "React", "TypeScript", "Tailwind CSS", "Server components & SSR", "Cloudflare Workers / Vercel edge", "PostgreSQL", "Supabase"],
    projects: [
      { slug: "storygrid-content-platform", title: "StoryGrid Content Platform", note: "Editorial-first content platform architecture." },
      { slug: "crypto-tracker-cryptocurrency-news-market-analytics-website", title: "Crypto Tracker Analytics", note: "A data-heavy market-analytics web app." },
      { slug: "pageforge-frontend-pages", title: "PageForge Frontend Pages", note: "Interface and page design built to be built." },
    ],
    posts: [
      { slug: "core-web-vitals-single-page-apps-practical-audit-guide", title: "Core Web Vitals for Single-Page Apps: An Audit Guide" },
      { slug: "custom-web-application-development-guide", title: "Custom Web Application Development: A Buyer's Guide" },
    ],
    siblings: [
      { href: "/web-development", label: "Web development" },
      { href: "/saas-development", label: "SaaS development" },
      { href: "/custom-software-development", label: "Custom software" },
    ],
    faqs: [
      {
        q: "Why Next.js instead of plain React or WordPress?",
        a: "Plain React ships an empty page to crawlers and makes SEO an afterthought; WordPress adds plugin weight and a ceiling. Next.js server-renders the HTML a crawler and a slow connection both need, while keeping the app behaviour your users expect.",
      },
      {
        q: "How much does a Next.js build cost?",
        a: "Published starting points: marketing sites from $490, dashboards and web apps from $760, SaaS marketing-plus-app shells from $1,350. Custom builds are quoted against a written scope — no surprise invoices.",
      },
      {
        q: "Where do you deploy Next.js?",
        a: "Edge-first — this site runs on Cloudflare Workers, and we also deploy to Vercel where it fits. Either way you get global CDN delivery, fast cold starts and infrastructure you own.",
      },
      {
        q: "Can you take over an existing Next.js codebase?",
        a: "Yes. Share the repo and what is not working — we will tell you honestly whether extending or rebuilding is the cheaper path.",
      },
    ],
  },
  {
    slug: "software-projects",
    badge: "Software projects",
    title: "Ready-Made Software Projects — Websites, Apps & Source Code",
    h1: "Ready-made software projects you can buy, brand and launch — fast.",
    description:
      "Browse ready-made software projects: websites, mobile apps, dashboards, stores and final-year project bases — each one branded and customized for you. Enquire on WhatsApp or email.",
    keywords: [
      "ready-made software projects",
      "software project source code",
      "buy website source code",
      "final year project source code",
      "ready-made websites",
      "pre-built software",
      "NovexaHub",
    ],
    hero: [
      "Every project in our catalog is a working product — not a screenshot, not a template zip. You pick the one closest to what you need, we brand it, wire your content and integrations, and hand over a launchable product with source access.",
      "This is the fast lane: a ready-made base costs a fraction of a custom build and ships in days because the engineering is already done and tested. When your needs outgrow the base, the same codebase extends — you are not locked to the demo.",
      "Students: final-year project bases come with real, explainable code you can defend — see the ideas guide below for how to pick a topic that survives a viva.",
    ],
    whoFor: [
      { title: "A business that needs to be live this week", text: "A proven site or store, rebranded with your content — faster and cheaper than starting from zero." },
      { title: "A founder validating before a custom build", text: "Launch on a ready-made base, learn from real users, then invest in custom work where evidence points." },
      { title: "A student picking a final-year project", text: "A structured base with real code you can understand, extend and explain — mentorship available for the parts you must defend." },
      { title: "A team that needs a feature, not a product", text: "Individual modules — auth, chat, payments, dashboards — drop into an existing codebase." },
    ],
    problems: [
      { title: "A template that collapses on contact with reality", text: "Our projects are working products with real flows — auth, data, admin — not theme files that need a month of repair." },
      { title: "Source code you cannot run or explain", text: "Every project ships runnable with handover notes. For students, that means code you can actually defend in a viva." },
      { title: "A cheap base that becomes expensive", text: "Customization is scoped and priced up front — you know the total before anything starts." },
      { title: "Vendor lock-in after purchase", text: "The codebase is yours. Extend it yourself, hand it to another team, or keep us on — your choice." },
    ],
    deliverables: [
      "The complete working project, branded to your identity",
      "Your content, images and integrations wired in",
      "Source code access with handover documentation",
      "Deployment to your hosting or ours as scoped",
      "A support window after delivery",
    ],
    pricing: [
      { item: "Landing page or campaign site", price: "from $280", note: "Rebranded and launch-ready" },
      { item: "Business website", price: "from $490", note: "Multi-page, enquiry flow" },
      { item: "Ecommerce store", price: "from $870", note: "Catalog, cart, checkout" },
      { item: "Mobile app (Flutter)", price: "from $1,190", note: "iOS + Android from one codebase" },
      { item: "Final-year project base", price: "from $340", note: "Structured, explainable code" },
    ],
    timeline: [
      { phase: "Pick and scope", duration: "same day" },
      { phase: "Branding and content", duration: "1–3 days" },
      { phase: "Customization build", duration: "2–7 days" },
      { phase: "Handover", duration: "1–2 days" },
    ],
    process: [
      { title: "Pick", text: "Browse the portfolio and pick the project closest to your need — we will tell you honestly if it fits." },
      { title: "Scope", text: "Branding, content and any customization are written down and priced before work starts." },
      { title: "Customize", text: "Your identity, copy, images and integrations go in — you review a real build, not a mockup." },
      { title: "Hand over", text: "Source, docs and deployment — plus a support window while it settles." },
    ],
    capabilities: ["Ready-made codebases", "Rebranding & content wiring", "Next.js / React / Flutter", "Firebase & Supabase", "Source handover docs", "Deployment included"],
    projects: [
      { slug: "novacart-ecommerce-os", title: "NovaCart Ecommerce OS", note: "A complete store: catalog, cart, checkout, orders." },
      { slug: "luxestay-hotel-booking", title: "LuxeStay Hotel Booking", note: "Hospitality site with a booking enquiry flow." },
      { slug: "campuscraf-final-year-kit", title: "CampusCraft Final-Year Kit", note: "A structured, explainable final-year project base." },
    ],
    posts: [
      { slug: "ready-made-websites-vs-custom-software-projects", title: "Ready-Made Websites vs Custom Software Projects" },
      { slug: "final-year-software-project-ideas-and-studio-support", title: "Final-Year Software Project Ideas (and How to Defend One)" },
    ],
    siblings: [
      { href: "/web-development", label: "Web development" },
      { href: "/custom-software-development", label: "Custom software" },
      { href: "/portfolio", label: "Browse the portfolio" },
    ],
    faqs: [
      {
        q: "Do I get the source code?",
        a: "Yes — every project ships with source access and handover notes. You can extend it yourself, hand it to another developer, or keep us on for changes. No lock-in.",
      },
      {
        q: "How is a ready-made project different from a template?",
        a: "A template is a look; our projects are working products — real flows, real data, admin views — that we rebrand and customize to your content. The engineering is done before you pay, which is why it is faster and cheaper than a custom build.",
      },
      {
        q: "Can I use a project for my final-year submission?",
        a: "Our bases give you structured, explainable code to learn from and extend. Check your university's rules on external assistance — you should understand and be able to explain everything you submit. We offer mentorship for the parts you must defend.",
      },
      {
        q: "How fast can a ready-made project launch?",
        a: "A rebranded site with your content typically ships in days, not weeks — same-day scoping, then a short customization build. The timeline table above shows typical windows.",
      },
    ],
  },
];

export function getServicePage(slug: string) {
  return servicePages.find((page) => page.slug === slug);
}
