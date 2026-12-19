"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CoverFrame } from "@/components/blog/CoverFrame";
import { useApp } from "@/components/providers/AppProvider";
import { Section } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { blogCoverSources, sizedCover } from "@/lib/blogCovers";
import { isPublicBlogSlug } from "@/lib/blogIndexing";
import { rememberBlogNavigation } from "@/lib/blogNav";
import type { BlogPost } from "@/types";
import "./blog-showcase.css";

export type BlogTeaser = Pick<
  BlogPost,
  "id" | "slug" | "title" | "excerpt" | "cover" | "tags" | "featured" | "publishedAt" | "createdAt"
>;

type TopicId = "web" | "saas" | "erp" | "ecommerce" | "growth";
type Mode = "all" | "featured" | TopicId;

const TOPICS: { id: TopicId; label: string; match: RegExp }[] = [
  { id: "web", label: "Web Development", match: /\bweb\b|website|web app|frontend|landing page|accessib|redesign|localiz/ },
  { id: "saas", label: "SaaS", match: /saas|subscription|multi-tenant|service level/ },
  { id: "erp", label: "ERP", match: /\berp\b|\bcrm\b|business software|business systems|process automation|customer portal|dashboard/ },
  { id: "ecommerce", label: "Ecommerce", match: /e-?commerce|shopify|marketplace|online store|payment|checkout|product page/ },
  { id: "growth", label: "Business Growth", match: /growth|buyer|procurement|cost|budget|partner|strategy|governance|startup|checklist/ },
];

const ROTATE_MS = 5200;
const BOOK_POOL_MAX = 6;

const topicText = (post: BlogTeaser) => `${post.title} ${(post.tags || []).join(" ")}`.toLowerCase();
const topicOf = (post: BlogTeaser) => TOPICS.find((topic) => topic.match.test(topicText(post)))?.id;

function formatDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  // Fixed zone so the server and the browser render the same string.
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

function TopicGlyph({ id, className }: { id?: TopicId; className?: string }) {
  const common = { className, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (id) {
    case "web":
      return <svg {...common}><path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16" /></svg>;
    case "saas":
      return <svg {...common}><path d="m12 3 9 5-9 5-9-5 9-5ZM3 12.5l9 5 9-5M3 17l9 5 9-5" /></svg>;
    case "erp":
      return <svg {...common}><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></svg>;
    case "ecommerce":
      return <svg {...common}><path d="M3 4h2.5l2.2 11h10.6L20.5 7H6.4" /><circle cx="9.5" cy="19" r="1.4" /><circle cx="17" cy="19" r="1.4" /></svg>;
    case "growth":
      return <svg {...common}><path d="M4 20V11M10 20V6M16 20v-7M21 20H3M14 7l3-3 3 3" /></svg>;
    default:
      return <svg {...common}><path d="M6 3.5h9l4 4V20a.5.5 0 0 1-.5.5h-12A.5.5 0 0 1 6 20V3.5ZM9.5 12h6M9.5 16h6M9.5 8h2.5" /></svg>;
  }
}

function CalendarGlyph() {
  return (
    <svg className="h-3.5 w-3.5 text-[#f26b21]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  );
}

// Curated /blog-covers artwork keeps its illustration on the right-hand side.
// Zoom into it so the title baked into the SVG is not repeated next to the real one.
const coverFocusClass = (src?: string) => (src?.startsWith("/blog-cover") ? "bb-art" : "");

function BookPage({ post, interactive, className }: { post: BlogTeaser; interactive: boolean; className?: string }) {
  const { src, fallbackSrc } = blogCoverSources(post);
  const topic = topicOf(post);
  const label = TOPICS.find((item) => item.id === topic)?.label || post.tags?.[0] || "Insights";
  const href = `/blogs/${post.slug}`;
  // Curated SVG covers carry their own baked-in title — on the book they become
  // an ambient colour wash plus the illustration; photos fill the page.
  const isArtwork = Boolean(src?.startsWith("/blog-cover"));
  return (
    <div className={"bb-page " + (className || "")} aria-hidden={interactive ? undefined : true}>
      <CoverFrame
        src={sizedCover(src, 900)}
        fallbackSrc={sizedCover(fallbackSrc, 900)}
        alt=""
        className={"bb-cover-img" + (isArtwork ? " bb-ambient" : "")}
        imgClassName=""
      />
      <div className="bb-cover-fade" />
      {isArtwork ? (
        <div className="bb-plate"><CoverFrame src={src} alt="" className="absolute inset-0" imgClassName="bb-art" /></div>
      ) : null}
      <div className="absolute inset-x-0 bottom-0 z-[2] p-6 pb-7 pr-7 sm:p-7 sm:pb-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] font-semibold text-white/85">
          <span className="inline-flex max-w-[11rem] items-center gap-1.5 truncate rounded-full border border-[#f26b21]/70 bg-black/40 px-2.5 py-1 backdrop-blur">
            <TopicGlyph id={topic} className="h-3.5 w-3.5 shrink-0 text-[#ff8a3c]" /> <span className="truncate">{label}</span>
          </span>
          <span className="inline-flex items-center gap-1.5"><CalendarGlyph /> {formatDate(post.publishedAt || post.createdAt)}</span>
        </div>
        <h3 className="mt-3.5 line-clamp-4 text-[1.32rem] font-extrabold leading-[1.16] tracking-[-0.03em] sm:text-[1.5rem]">
          {interactive ? (
            <Link href={href} onClick={() => rememberBlogNavigation(post.slug)} className="hover:!text-[#ffb27a]">{post.title}</Link>
          ) : post.title}
        </h3>
        <p className="mt-2.5 line-clamp-2 max-w-[92%] text-[12.5px] leading-relaxed text-white/65">{post.excerpt}</p>
        {interactive ? (
          <Link
            href={href}
            onClick={() => rememberBlogNavigation(post.slug)}
            className="group/read mt-4 inline-flex items-center gap-2.5 text-sm font-bold !text-[#ff8a3c]"
          >
            Read Full Article
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#f26b21] text-white transition-transform group-hover/read:translate-x-1">
              <Icon name="arrow" className="h-3.5 w-3.5" />
            </span>
          </Link>
        ) : (
          <span className="mt-4 inline-flex items-center gap-2.5 text-sm font-bold text-[#ff8a3c]">Read Full Article</span>
        )}
      </div>
      <span aria-hidden className="pointer-events-none absolute bottom-5 right-[4.6rem] z-[1] text-3xl font-black text-white/[0.07]">N</span>
    </div>
  );
}

function SideCard({ post, active, order }: { post: BlogTeaser; active: boolean; order: number }) {
  const { src, fallbackSrc } = blogCoverSources(post);
  const topic = topicOf(post);
  const label = post.tags?.[0] || TOPICS.find((item) => item.id === topic)?.label || "Insights";
  const thumb = sizedCover(src, 320);
  return (
    <Link
      href={`/blogs/${post.slug}`}
      onClick={() => rememberBlogNavigation(post.slug)}
      className="bb-card group"
      data-active={active || undefined}
      style={{ animationDelay: `${order * 90}ms` }}
    >
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-xs font-bold capitalize text-[#1c1511]">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[#f26b21]/12 text-[#e2540f]"><TopicGlyph id={topic} className="h-3.5 w-3.5" /></span>
          <span className="truncate">{label}</span>
        </p>
        <h3 className="mt-2.5 line-clamp-3 text-[15px] font-extrabold leading-snug tracking-[-0.02em] text-[#1c1511] group-hover:text-[#c9480c]">{post.title}</h3>
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-[#6d655d]"><CalendarGlyph /> {formatDate(post.publishedAt || post.createdAt)}</p>
      </div>
      <div className="flex flex-col items-end gap-2.5">
        <div className="bb-thumb">
          <span className="absolute inset-0 grid place-items-center text-white/90"><TopicGlyph id={topic} className="h-8 w-8" /></span>
          <CoverFrame
            src={thumb}
            fallbackSrc={sizedCover(fallbackSrc, 320)}
            alt=""
            className="absolute inset-0"
            imgClassName={coverFocusClass(thumb)}
          />
        </div>
        <span className="grid h-7 w-7 place-items-center rounded-full bg-[#1a1410] text-white transition-transform group-hover:translate-x-1">
          <Icon name="arrow" className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}

function Mug() {
  return (
    <svg className="pointer-events-none absolute -left-6 bottom-[-34px] z-10 hidden w-[86px] drop-shadow-[0_14px_14px_rgba(60,25,8,0.35)] sm:block lg:-left-[4.5rem]" viewBox="0 0 120 150" aria-hidden>
      <g className="bb-steam" fill="none" stroke="#d9b9a0" strokeWidth="4" strokeLinecap="round">
        <path d="M44 44c-7-9 7-13 0-23" /><path d="M62 40c-7-9 7-13 0-23" />
      </g>
      <path d="M92 76h8a16 16 0 0 1 0 32h-8" fill="none" stroke="#1a1410" strokeWidth="9" />
      <path d="M18 60h76v54a22 22 0 0 1-22 22H40a22 22 0 0 1-22-22V60Z" fill="#1a1410" />
      <ellipse cx="56" cy="60" rx="38" ry="7" fill="#3a2a20" />
      <ellipse cx="56" cy="61" rx="31" ry="4.5" fill="#6b3a1c" />
      <path d="M45 111V86l22 25V86" fill="none" stroke="#fff" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="76" cy="84" r="3.6" fill="#f26b21" />
    </svg>
  );
}

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
function subscribeReducedMotion(onChange: () => void) {
  const media = window.matchMedia(reducedMotionQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function BlogShowcase({ initialPosts }: { initialPosts?: BlogTeaser[] }) {
  const { publishedPosts, catalogReady } = useApp();
  // Server-rendered teasers paint immediately; the live snapshot takes over
  // once the client listener delivers fresher data (same merge as BlogView).
  const posts: BlogTeaser[] = (catalogReady || !initialPosts?.length ? publishedPosts : initialPosts).filter((post) => isPublicBlogSlug(post.slug));

  const [mode, setMode] = useState<Mode>("all");
  const [turn, setTurn] = useState<{ index: number; prev: number | null; tick: number }>({ index: 0, prev: null, tick: 0 });
  const [hovering, setHovering] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const bookRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => false,
  );

  const featured = useMemo(() => posts.filter((post) => post.featured).slice(0, 3), [posts]);
  const topics = useMemo(
    () => TOPICS.filter((topic) => posts.some((post) => topic.match.test(topicText(post)))),
    [posts],
  );

  // What the book pages through for the current mode.
  const pool = useMemo(() => {
    if (mode === "all" || mode === "featured") return featured.length ? featured : posts.slice(0, 3);
    const topic = TOPICS.find((item) => item.id === mode);
    const matched = topic ? posts.filter((post) => topic.match.test(topicText(post))) : [];
    return (matched.length ? matched : posts).slice(0, BOOK_POOL_MAX);
  }, [mode, featured, posts]);

  const count = pool.length;
  const index = count ? turn.index % count : 0;
  const current = pool[index];
  const leaving = turn.prev !== null && count > 1 ? pool[turn.prev % count] : undefined;

  const sideCards = useMemo(() => {
    if (!current) return [];
    if (mode === "featured") return pool.slice(0, 3);
    const picked: BlogTeaser[] = [];
    const taken = new Set<string>([current.id]);
    const add = (post: BlogTeaser) => {
      if (picked.length < 3 && !taken.has(post.id)) { taken.add(post.id); picked.push(post); }
    };
    if (mode === "all") {
      // Featured articles live in the book — the cards carry the newest of the rest.
      pool.forEach((post) => taken.add(post.id));
    } else {
      for (let step = 1; step < count; step += 1) add(pool[(index + step) % count]);
    }
    posts.forEach(add);
    return picked;
  }, [mode, pool, posts, current, index, count]);

  const go = (target: number) => {
    if (!count) return;
    setTurn((state) => {
      const from = state.index % count;
      const to = ((target % count) + count) % count;
      return to === from ? state : { index: to, prev: from, tick: state.tick + 1 };
    });
  };
  const selectMode = (next: Mode) => {
    setMode((value) => (value === next ? "all" : next));
    setTurn((state) => ({ index: 0, prev: null, tick: state.tick + 1 }));
  };

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.25 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const playing = inView && !hovering && !userPaused && !reducedMotion && count > 1;
  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setTimeout(() => {
      if (document.hidden) { setTurn((state) => ({ ...state, tick: state.tick + 1 })); return; }
      setTurn((state) => ({ index: (state.index % count + 1) % count, prev: state.index % count, tick: state.tick + 1 }));
    }, ROTATE_MS);
    return () => window.clearTimeout(timer);
  }, [playing, count, turn.tick]);

  const tilt = (event: React.PointerEvent<HTMLDivElement>) => {
    const book = bookRef.current;
    if (!book || event.pointerType !== "mouse" || reducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    book.style.setProperty("--bb-ry", `${(x * 16).toFixed(2)}deg`);
    book.style.setProperty("--bb-rx", `${(-y * 10).toFixed(2)}deg`);
    book.style.setProperty("--bb-sheen", (x * 60).toFixed(1));
  };
  const resetTilt = () => {
    const book = bookRef.current;
    if (!book) return;
    book.style.removeProperty("--bb-ry");
    book.style.removeProperty("--bb-rx");
    book.style.removeProperty("--bb-sheen");
  };

  if (!current) return null;

  const articleCount = posts.length >= 10 ? `${Math.floor(posts.length / 10) * 10}+` : String(posts.length);
  const activeTopic = TOPICS.find((topic) => topic.id === mode);
  const tabLabel = mode === "featured" ? `Top ${pool.length} Featured` : current.featured ? "Featured Article" : "See Featured";
  const cardsHeading = mode === "featured" ? "Featured picks" : activeTopic ? `More in ${activeTopic.label}` : "Latest articles";

  return (
    <Section id="blog" className="max-w-[88rem]">
      <div ref={sectionRef} className="bb-panel px-5 pb-6 pt-10 sm:px-8 sm:pt-12 lg:px-12 lg:pt-14">
        <div className="grid items-center gap-y-14 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1fr)_minmax(0,1.04fr)] lg:gap-x-6">
          {/* ── Copy ── */}
          <div>
            <p className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.2em] text-[#1c1511]">
              <span aria-hidden className="text-base font-black italic tracking-[-0.2em] text-[#f26b21]">{"//"}</span>
              The NovexaHub Blog
              <span aria-hidden className="h-px w-12 bg-[#f26b21]/60" />
            </p>
            <h2 className="display mt-5 text-[2.3rem] leading-[1.08] sm:text-5xl lg:text-[2.3rem] xl:text-[2.75rem]">
              Insights, Guides &amp; <em className="whitespace-nowrap text-[#f26b21]">Real-World</em> Strategies
            </h2>
            <p className="mt-5 max-w-md text-[15px] leading-7 text-[#5e554d]">
              Practical articles on web development, SaaS, ERP, eCommerce and business growth for modern builders and businesses.
            </p>
            <dl className="mt-7 flex flex-wrap gap-x-7 gap-y-4">
              {[
                { value: articleCount, label: "Articles", glyph: <TopicGlyph className="h-4 w-4" /> },
                { value: String(topics.length), label: "Core topics", glyph: <TopicGlyph id="saas" className="h-4 w-4" /> },
                { value: "Weekly", label: "Insights", glyph: <Icon name="bolt" className="h-4 w-4" /> },
              ].map((stat) => (
                <div key={stat.label} className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#f26b21]/12 text-[#e2540f]">{stat.glyph}</span>
                  <div>
                    <dd className="text-base font-extrabold leading-none tracking-tight">{stat.value}</dd>
                    <dt className="mt-1 text-xs text-[#6d655d]">{stat.label}</dt>
                  </div>
                </div>
              ))}
            </dl>
            <Link
              href="/blogs"
              className="group mt-8 inline-flex items-center gap-3 rounded-full bg-[#1a1410] px-6 py-3.5 text-sm font-bold !text-white shadow-[0_16px_30px_-14px_rgba(26,20,16,0.8)] transition hover:-translate-y-0.5"
            >
              View All Blog Articles
              <Icon name="arrow" className="h-4 w-4 text-[#ff8a3c] transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          {/* ── 3D book ── */}
          <div
            role="group"
            aria-roledescription="carousel"
            aria-label="Featured blog articles"
            onMouseEnter={() => setHovering(true)}
            onMouseLeave={() => setHovering(false)}
            onFocus={() => setHovering(true)}
            onBlur={() => setHovering(false)}
          >
            <div className="bb-scene pb-10 pt-6" onPointerMove={tilt} onPointerLeave={resetTilt}>
              <div className="bb-float">
                <div className="bb-ground" aria-hidden />
                <div ref={bookRef} className="bb-book">
                  {[0, 1, 2, 3].map((leaf) => <span key={leaf} className="bb-leaf" aria-hidden />)}
                  <BookPage key={current.id} post={current} interactive className={leaving ? "bb-page-in" : ""} />
                  {leaving && leaving.id !== current.id ? (
                    <BookPage key={`flip-${turn.tick}`} post={leaving} interactive={false} className="bb-flip" />
                  ) : null}
                  <span className="bb-curl" aria-hidden />
                  <span className="bb-ribbon" aria-hidden />
                  {[18, 48, 78].map((top) => <span key={top} className="bb-ring" style={{ top: `${top}%` }} aria-hidden />)}
                  <button
                    type="button"
                    className="bb-tab"
                    aria-pressed={mode === "featured"}
                    onClick={() => selectMode("featured")}
                    title={mode === "featured" ? "Back to latest articles" : "Show the featured articles"}
                  >
                    <Icon name="star" className="h-4 w-4" /> {tabLabel}
                  </button>
                </div>
                <Mug />
              </div>
            </div>
            {count > 1 ? (
              <div className="mt-1 flex items-center justify-center gap-3">
                <button type="button" className="bb-ctrl" onClick={() => go(index - 1)} aria-label="Previous article"><Icon name="chevron-left" className="h-4 w-4" /></button>
                <div className="flex items-center gap-1.5">
                  {pool.map((post, i) => (
                    <button key={post.id} type="button" className="bb-dot" aria-current={i === index} aria-label={`Show article ${i + 1} of ${count}: ${post.title}`} onClick={() => go(i)} />
                  ))}
                </div>
                <button type="button" className="bb-ctrl" onClick={() => go(index + 1)} aria-label="Next article"><Icon name="chevron-right" className="h-4 w-4" /></button>
                {!reducedMotion ? (
                  <button type="button" className="bb-ctrl" onClick={() => setUserPaused((value) => !value)} aria-label={userPaused ? "Resume auto-rotation" : "Pause auto-rotation"} aria-pressed={userPaused}>
                    {userPaused ? <Icon name="play" className="h-3.5 w-3.5" /> : (
                      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
                    )}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* ── Article cards ── */}
          <div>
            <div className="mb-3 flex items-center justify-between gap-3 lg:pl-4">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a14b30]">{cardsHeading}</p>
              {mode !== "all" ? (
                <button type="button" onClick={() => selectMode(mode)} className="text-xs font-bold text-[#1c1511] underline-offset-4 hover:underline">Show latest</button>
              ) : null}
            </div>
            <div className="flex flex-col gap-4">
              {sideCards.map((post, order) => (
                <div key={`${mode}-${post.id}`} className={["lg:ml-8", "lg:ml-4 lg:mr-4", "lg:mr-8"][order]}>
                  <SideCard post={post} order={order} active={mode === "featured" && post.id === current.id} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Topics ── */}
        {topics.length ? (
          <div className="mt-12 flex flex-col gap-3 rounded-[1.6rem] border border-white/80 bg-white/55 p-3 shadow-[inset_0_1px_0_#fff,0_18px_30px_-22px_rgba(110,48,16,0.4)] backdrop-blur sm:flex-row sm:items-center sm:gap-5 sm:rounded-full sm:px-7">
            <p className="flex shrink-0 items-center gap-4 px-2 text-sm font-extrabold tracking-tight sm:px-0">
              Explore by Topic: <span aria-hidden className="hidden h-px w-8 bg-[#f26b21]/70 sm:block" />
            </p>
            <div className="bb-noscroll -mx-1 flex min-w-0 gap-2.5 overflow-x-auto px-1 py-1.5 sm:flex-1 sm:justify-between">
              {topics.map((topic) => (
                <button key={topic.id} type="button" className="bb-chip" aria-pressed={mode === topic.id} onClick={() => selectMode(topic.id)}>
                  <TopicGlyph id={topic.id} className="h-4 w-4" /> {topic.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </Section>
  );
}
