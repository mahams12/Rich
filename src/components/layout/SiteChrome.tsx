"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { site } from "@/data/site";
import { isStudioAdmin } from "@/lib/admin";
import { openMailClient } from "@/lib/contact";
import { trackMetaContact } from "@/lib/meta-pixel";
import { cn } from "@/lib/cn";

const nav = [
  { href: "/portfolio", label: "Portfolio" },
  { href: "/blogs", label: "Blog" },
  { href: "/resume-builder", label: "Resume Builder" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

// Linked from the header dropdown, mobile menu and footer — every core
// service page one click from everywhere.
export const serviceNavLinks = [
  { href: "/web-development", label: "Web development" },
  { href: "/nextjs-development", label: "Next.js development" },
  { href: "/software-projects", label: "Software projects" },
  { href: "/saas-development", label: "SaaS development" },
  { href: "/mobile-app-development", label: "Mobile app development" },
  { href: "/ecommerce-development", label: "Ecommerce development" },
  { href: "/custom-software-development", label: "Custom software" },
  { href: "/ai-automation", label: "AI automation" },
  { href: "/ai-chatbot-development", label: "AI chatbot development" },
  { href: "/ui-ux-design", label: "UI/UX design" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, favourites, logout } = useApp();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  function search(e: FormEvent) {
    e.preventDefault();
    router.push(q.trim() ? `/explore?q=${encodeURIComponent(q.trim())}` : "/portfolio");
    setOpen(false);
  }

  return (
    <header className="sticky top-0 z-50 max-w-[100vw] overflow-x-clip">
        <div className="bg-paper/85 px-2 pt-2 pb-2 backdrop-blur-xl sm:px-4">
        <div className="glass flex min-w-0 items-center gap-1.5 rounded-full px-2 py-1.5 sm:gap-3 sm:px-3 sm:py-2">
          <Link href="/" className="min-w-0 shrink-0 lg:px-1" aria-label="NovexaHub home">
            <span className="lg:hidden">
              <Logo compact />
            </span>
            <span className="hidden lg:block">
              <Logo />
            </span>
          </Link>
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
            {nav.slice(0, 3).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm text-ink/70 transition hover:bg-black/[0.04] hover:text-ink",
                  pathname.startsWith(item.href) && "bg-black/[0.06] text-ink",
                )}
              >
                {item.label}
              </Link>
            ))}
            <div className="group relative">
              <Link
                href="/services"
                className={cn(
                  "flex items-center gap-1 rounded-full px-3 py-1.5 text-sm text-ink/70 transition hover:bg-black/[0.04] hover:text-ink",
                  serviceNavLinks.some((item) => pathname.startsWith(item.href)) && "bg-black/[0.06] text-ink",
                )}
              >
                Services
                <Icon name="chevron-down" className="h-3 w-3 opacity-60 transition group-hover:rotate-180" />
              </Link>
              <div className="invisible absolute left-1/2 top-full z-50 -translate-x-1/2 pt-2 opacity-0 transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                <div className="grid w-[26rem] grid-cols-2 gap-1 rounded-2xl border border-black/10 bg-paper/95 p-2 shadow-[0_18px_40px_rgba(22,17,14,0.14)] backdrop-blur-xl">
                  {serviceNavLinks.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="rounded-xl px-3 py-2 text-sm text-ink/80 transition hover:bg-black/[0.05] hover:text-ink"
                    >
                      {item.label}
                    </Link>
                  ))}
                  <Link href="/services" className="col-span-2 mt-1 rounded-xl bg-[#16110e] px-3 py-2 text-center text-sm font-semibold !text-white">
                    All services →
                  </Link>
                </div>
              </div>
            </div>
            {nav.slice(3).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm text-ink/70 transition hover:bg-black/[0.04] hover:text-ink",
                  pathname.startsWith(item.href) && "bg-black/[0.06] text-ink",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <form onSubmit={search} className="relative min-w-0 flex-1 md:ml-auto lg:max-w-[220px]">
            <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink/40 md:left-3 md:h-4 md:w-4" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search"
              className="w-full rounded-full border border-black/10 bg-white py-1.5 pl-8 pr-2 text-xs outline-none md:py-2 md:pl-9 md:pr-3 md:text-sm"
              aria-label="Search projects"
            />
          </form>
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <NotificationBell />
          <Link
            href="/favourites"
            className="relative hidden h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-black/[0.04] lg:grid lg:h-10 lg:w-10"
            aria-label="Favourites"
          >
            <Icon name="heart" />
            {favourites.length ? <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#c45c3a]" /> : null}
          </Link>
          {user ? (
            <div className="hidden items-center gap-2 lg:flex">
              <span className="max-w-[9rem] truncate text-sm text-ink/80">
                Welcome, {user.name.split(" ")[0]}
              </span>
              {isStudioAdmin(user) ? (
                <Button href="/admin" variant="ghost" className="px-3 py-2 text-xs">
                  Admin
                </Button>
              ) : null}
              <button
                type="button"
                onClick={logout}
                className="rounded-full border border-black/10 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-black/[0.04]"
              >
                Logout
              </button>
            </div>
          ) : (
            <span className="hidden lg:contents">
              <Button href="/login" variant="ghost" className="px-3 py-2">
                Login
              </Button>
            </span>
          )}
          <span className="hidden lg:contents">
            <Button href="/contact" className="px-4 py-2">
              Talk to studio
            </Button>
          </span>
          <button type="button" className="grid h-9 w-9 shrink-0 place-items-center rounded-full lg:hidden" aria-label="Open menu" onClick={() => setOpen((v) => !v)}>
            <Icon name={open ? "close" : "menu"} />
          </button>
          </div>
        </div>
        {open ? (
          <div className="glass mt-2 max-h-[min(70svh,520px)] space-y-1 overflow-y-auto rounded-3xl p-3 lg:hidden">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className="block rounded-2xl px-3 py-2.5 text-sm">
                {item.label}
              </Link>
            ))}
            <p className="px-3 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#6d655d]">Services</p>
            <div className="grid grid-cols-2 gap-0.5">
              {serviceNavLinks.map((item) => (
                <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className="block rounded-2xl px-3 py-2 text-sm text-ink/80">
                  {item.label}
                </Link>
              ))}
            </div>
            <Link href="/services" onClick={() => setOpen(false)} className="block rounded-2xl px-3 py-2.5 text-sm font-semibold">
              All services →
            </Link>
            <Link href="/contact" onClick={() => setOpen(false)} className="block rounded-2xl bg-[#16110e] px-3 py-2.5 text-center text-sm font-semibold !text-white">
              Talk to studio
            </Link>
            <Link href="/favourites" onClick={() => setOpen(false)} className="block rounded-2xl px-3 py-2.5 text-sm">Favourites</Link>
            <Link href="/notifications" onClick={() => setOpen(false)} className="block rounded-2xl px-3 py-2.5 text-sm">Notifications</Link>
            {user ? (
              <>
                <p className="rounded-2xl px-3 py-2 text-sm text-ink/80">Welcome, {user.name.split(" ")[0]}</p>
                {isStudioAdmin(user) ? (
                  <Link href="/admin" onClick={() => setOpen(false)} className="block rounded-2xl px-3 py-2 text-sm font-semibold">
                    Admin panel
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setOpen(false);
                  }}
                  className="block w-full rounded-2xl px-3 py-2 text-left text-sm"
                >
                  Logout
                </button>
              </>
            ) : (
              <Link href="/login" onClick={() => setOpen(false)} className="block rounded-2xl px-3 py-2.5 text-sm">Login</Link>
            )}
          </div>
        ) : null}
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-8 border-t border-black/10 bg-[#ebe6de]">
      <div className="mx-auto grid max-w-7xl gap-x-8 gap-y-10 px-4 py-12 sm:grid-cols-3 sm:px-6 lg:grid-cols-6 lg:px-8">
        <div className="space-y-3">
          <Logo />
          <p className="text-sm text-[#6d655d]">{site.tagline} A digital studio. Enquire on WhatsApp or email — nothing is purchased on the site.</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6d655d]">Studio</p>
          <div className="mt-3 space-y-2 text-sm">
            <Link href="/portfolio" className="block hover:text-[#a14b30]">Portfolio</Link>
            <Link href="/blogs" className="block hover:text-[#a14b30]">Blog</Link>
            <Link href="/services" className="block hover:text-[#a14b30]">Services</Link>
            <Link href="/features" className="block hover:text-[#a14b30]">Feature modules</Link>
            <Link href="/contact" className="block hover:text-[#a14b30]">WhatsApp & email</Link>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6d655d]">Core services</p>
          <div className="mt-3 space-y-2 text-sm">
            <Link href="/web-development" className="block hover:text-[#a14b30]">Web Development</Link>
            <Link href="/nextjs-development" className="block hover:text-[#a14b30]">Next.js Development</Link>
            <Link href="/software-projects" className="block hover:text-[#a14b30]">Software Projects</Link>
            <Link href="/saas-development" className="block hover:text-[#a14b30]">SaaS Development</Link>
            <Link href="/mobile-app-development" className="block hover:text-[#a14b30]">Mobile App Development</Link>
            <Link href="/ecommerce-development" className="block hover:text-[#a14b30]">Ecommerce Development</Link>
            <Link href="/custom-software-development" className="block hover:text-[#a14b30]">Custom Software</Link>
            <Link href="/ai-automation" className="block hover:text-[#a14b30]">AI Automation</Link>
            <Link href="/ai-chatbot-development" className="block hover:text-[#a14b30]">AI Chatbot Development</Link>
            <Link href="/services" className="mt-1 inline-flex items-center gap-1 font-semibold text-[#a14b30] underline-offset-4 hover:underline">
              View All Services
              <Icon name="arrow-ne" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Company</p>
          <div className="mt-3 space-y-2 text-sm">
            <Link href="/about" className="block hover:text-[#a14b30]">About</Link>
            <Link href="/our-team" className="block hover:text-[#a14b30]">Our Team</Link>
            <Link href="/reviews" className="block hover:text-[#a14b30]">Reviews</Link>
            <Link href="/contact" className="block hover:text-[#a14b30]">Contact</Link>
            <Link href="/login" className="block hover:text-[#a14b30]">Client login</Link>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6d655d]">Talk to us</p>
          <div className="mt-3 space-y-2 text-sm">
            <a
              href={`#`}
              onClick={(e) => {
                e.preventDefault();
                openMailClient();
              }}
              className="block hover:text-[#a14b30]"
            >
              Email
            </a>
            <a
              href={`https://wa.me/${site.whatsapp}`}
              onClick={trackMetaContact}
              target="_blank"
              rel="noopener noreferrer"
              className="block hover:text-[#a14b30]"
            >
              WhatsApp
            </a>
            <Link href="/contact" className="block hover:text-[#a14b30]">Contact form</Link>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6d655d]">Legal</p>
          <div className="mt-3 space-y-2 text-sm">
            <Link href="/privacy-policy" className="block hover:text-[#a14b30]">Privacy Policy</Link>
            <Link href="/terms" className="block hover:text-[#a14b30]">Terms &amp; Conditions</Link>
            <Link href="/refund-policy" className="block hover:text-[#a14b30]">Refund Policy</Link>
            <Link href="/delivery-policy" className="block hover:text-[#a14b30]">Delivery Policy</Link>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-center justify-center gap-2 border-t border-black/10 py-4 text-xs text-muted sm:flex-row sm:gap-4">
        <p>© 2026 {site.domain}</p>
        <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1" aria-label="Legal">
          <Link href="/privacy-policy" className="hover:text-[#a14b30]">Privacy</Link>
          <Link href="/terms" className="hover:text-[#a14b30]">Terms</Link>
          <Link href="/refund-policy" className="hover:text-[#a14b30]">Refunds</Link>
          <Link href="/delivery-policy" className="hover:text-[#a14b30]">Delivery</Link>
        </nav>
      </div>
    </footer>
  );
}

export function WhatsAppFab() {
  const href = `https://wa.me/${site.whatsapp}?text=${encodeURIComponent("Hi NovexaHub, I want to talk about a digital product.")}`;
  return (
    <a
      href={href}
      onClick={trackMetaContact}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-4 right-4 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full sm:bottom-5 sm:right-5 sm:h-auto sm:w-auto sm:gap-2 sm:px-4 sm:py-3 sm:text-sm sm:font-semibold"
      style={{ background: "#25D366", color: "#052e16" }}
      aria-label="Chat on WhatsApp"
    >
      <Icon name="whatsapp" className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
