"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import { useApp } from "@/components/providers/AppProvider";
import { isStudioAdmin } from "@/lib/admin";
import { AdminGate, AdminNav } from "../AdminBits";
import { Section } from "@/components/ui/Button";
import { isInternalEvent, type AnalyticsEvent } from "@/lib/analytics";

const DAY = 86400000;

function Card({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-3xl border border-black/10 bg-card p-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className="display mt-1 text-2xl">{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-muted">{sub}</p> : null}
    </div>
  );
}
function Table({ title, rows, extra }: { title: string; rows: [string, number][]; extra?: (k: string) => number | undefined }) {
  return (
    <div className="rounded-3xl border border-black/10 bg-card p-5">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">{title}</p>
      <div className="mt-3 space-y-1.5 text-sm">
        {rows.map(([k, n]) => (
          <div key={k} className="flex items-center justify-between gap-3">
            <span className="truncate">{k}</span>
            <span className="shrink-0 text-xs font-semibold text-[#a14b30]">
              {n}{extra?.(k) ? ` · ${extra(k)} conv` : ""}
            </span>
          </div>
        ))}
        {!rows.length ? <p className="text-xs text-muted">No data yet.</p> : null}
      </div>
    </div>
  );
}

export function AnalyticsView() {
  const { user, ready } = useApp();
  const [rawEvents, setRawEvents] = useState<AnalyticsEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(0);
  const [myHash, setMyHash] = useState<string | null>(null);
  const [optedOut, setOptedOut] = useState(false);

  // The owner's hashed IP — events from it are hidden from every aggregate,
  // including historical data.
  useEffect(() => {
    const t = setTimeout(() => setOptedOut(document.cookie.includes("nx_no_track=1")), 0);
    fetch("/api/track/me")
      .then((r) => r.json())
      .then((d) => setMyHash(d?.ipHash || null))
      .catch(() => undefined);
    return () => clearTimeout(t);
  }, []);

  const toggleOptOut = async () => {
    const off = !document.cookie.includes("nx_no_track=1");
    try {
      await fetch("/api/track/opt-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ off }),
      });
    } catch { /* still update locally */ }
    setOptedOut(off);
  };

  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => { clearInterval(t); clearTimeout(first); };
  }, []);

  // Bounded one-time reads instead of an open listener: this collection gets a
  // write on every visitor pageview/heartbeat, so a live query re-delivered the
  // whole window (up to 3000 docs) to every open admin tab on each event.
  // Refetched every 60s — "active now"/live feed stay near-realtime.
  const allowed = ready && isStudioAdmin(user);
  useEffect(() => {
    if (!allowed) return;
    const db = getFirebaseDb();
    if (!db) return;
    let cancelled = false;
    const load = async () => {
      try {
        const since = new Date(Date.now() - 30 * DAY).toISOString();
        const snap = await getDocs(
          query(collection(db, "analyticsEvents"), where("createdAt", ">=", since), orderBy("createdAt", "desc"), limit(1000)),
        );
        if (cancelled) return;
        setRawEvents(snap.docs.map((d) => d.data() as AnalyticsEvent));
        setLoaded(true);
      } catch {
        if (!cancelled) setLoaded(true);
      }
    };
    void load();
    const t = setInterval(load, 60000);
    return () => { cancelled = true; clearInterval(t); };
  }, [allowed]);

  const stats = useMemo(() => {
    // Filter internal/dev traffic and the owner's own sessions before any
    // aggregation — localhost referrers and the admin's current IP.
    const events = rawEvents.filter((e) => !isInternalEvent(e) && (!myHash || e.ipHash !== myHash));
    const at = (e: AnalyticsEvent) => new Date(e.createdAt).getTime();
    const pvs = events.filter((e) => e.kind === "pageview");
    const conv = events.filter((e) => e.kind === "conversion");
    const uniq = (key: (e: AnalyticsEvent) => string) => new Set(events.map(key).filter(Boolean));
    const active = new Set(events.filter((e) => now - at(e) < 5 * 60000).map((e) => e.sid)).size;
    const today = new Set(events.filter((e) => now - at(e) < DAY).map((e) => e.vid)).size;

    const count = (items: AnalyticsEvent[], key: (e: AnalyticsEvent) => string | undefined) => {
      const m = new Map<string, number>();
      items.forEach((e) => { const k = key(e) || "(direct)"; m.set(k, (m.get(k) || 0) + 1); });
      return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    };
    const sourceOf = (e: AnalyticsEvent) =>
      e.source || (e.fbclid ? "facebook" : e.gclid ? "google" : e.referrer ? new URL(e.referrer).hostname.replace(/^www\./, "") : undefined);
    const convBySource = new Map<string, number>();
    events.forEach((e) => {
      if (e.kind !== "conversion") return;
      const pv = pvs.find((v) => v.sid === e.sid);
      const s = pv ? sourceOf(pv) || "(direct)" : "(unknown)";
      convBySource.set(s, (convBySource.get(s) || 0) + 1);
    });

    const sessionsByVid = new Map<string, Set<string>>();
    const vidPv = new Map<string, number>();
    pvs.forEach((e) => {
      sessionsByVid.set(e.vid, (sessionsByVid.get(e.vid) || new Set()).add(e.sid));
      vidPv.set(e.vid, (vidPv.get(e.vid) || 0) + 1);
    });
    const convVids = new Set(conv.map((e) => e.vid));
    const returning = [...sessionsByVid.entries()]
      .map(([v, s]) => ({ vid: v, sessions: s.size, pageviews: vidPv.get(v) || 0, converted: convVids.has(v) }))
      .filter((r) => r.sessions > 1 || r.pageviews >= 3 || r.converted)
      .sort((a, b) => b.sessions - a.sessions || b.pageviews - a.pageviews)
      .slice(0, 25);

    // Resume Studio (/resume-builder) dedicated funnel.
    const rb = events.filter((e) => e.path === "/resume-builder");
    const rbPvs = rb.filter((e) => e.kind === "pageview");
    const rbConv = rb.filter((e) => e.kind === "conversion");
    const rbBeatSecs = new Map<string, number>();
    rb.forEach((e) => {
      if (e.kind === "heartbeat" && e.seconds) rbBeatSecs.set(e.sid, Math.max(rbBeatSecs.get(e.sid) || 0, e.seconds));
    });
    const rbAvgSecs = rbBeatSecs.size ? Math.round([...rbBeatSecs.values()].reduce((a, b) => a + b, 0) / rbBeatSecs.size) : 0;
    const resume = {
      visitors: new Set(rb.map((e) => e.vid)).size,
      active: new Set(rb.filter((e) => now - at(e) < 5 * 60000).map((e) => e.sid)).size,
      today: new Set(rb.filter((e) => now - at(e) < DAY).map((e) => e.vid)).size,
      pvs: rbPvs.length,
      avgSecs: rbAvgSecs,
      conv: rbConv.length,
      convTypes: count(rbConv, (e) => e.cType),
      sources: count(rbPvs, sourceOf),
      devices: count(rb, (e) => e.device),
      locations: count(rb, (e) => (e.city ? `${e.city}, ${e.country || ""}` : e.country)),
    };

    return {
      active, today, totalVis: uniq((e) => e.vid).size, pvs: pvs.length,
      conv: conv.length, rate: pvs.length ? ((conv.length / pvs.length) * 100).toFixed(1) : "0",
      sources: count(pvs, sourceOf), convBySource,
      campaigns: count(pvs, (e) => e.campaign), devices: count(events, (e) => e.device),
      os: count(events, (e) => e.os), browsers: count(events, (e) => e.browser),
      pages: count(pvs, (e) => e.path), locations: count(events, (e) => (e.city ? `${e.city}, ${e.country || ""}` : e.country)),
      convTypes: count(conv, (e) => e.cType), returning, resume,
      live: events.slice(0, 15),
      dc: events.filter((e) => e.dataCenter).length,
    };
  }, [rawEvents, myHash, now]);

  return (
    <Section className="max-w-6xl">
      <AdminGate>
        <AdminNav />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="display text-3xl">Website analytics</h1>
            <p className="mt-1 text-sm text-muted">Visitor intelligence · bots filtered · your visits hidden · locations approximate · last 30 days</p>
          </div>
          <button
            type="button"
            onClick={toggleOptOut}
            title="Stops this browser sending analytics on every novexahub domain, and hides events from your current IP network-wide"
            className={"rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition " + (optedOut ? "border-emerald-600/40 bg-emerald-50 text-emerald-800" : "border-black/15 bg-white text-muted hover:text-ink")}
          >
            {optedOut ? "My visits: excluded ✓" : "Exclude my visits"}
          </button>
        </div>

        {!loaded ? (
          <div className="mt-16 flex justify-center"><div className="h-10 w-10 animate-spin rounded-full border-2 border-black/10 border-t-[#a14b30]" /></div>
        ) : (
          <>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Card label="Active now" value={stats.active} sub="last 5 min" />
              <Card label="Visitors today" value={stats.today} />
              <Card label="Total visitors" value={stats.totalVis} />
              <Card label="Pageviews" value={stats.pvs} sub={`${stats.dc} datacenter`} />
              <Card label="Conversions" value={stats.conv} sub={`${stats.rate}% of views`} />
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <Table title="Traffic sources" rows={stats.sources} extra={(k) => stats.convBySource.get(k)} />
              <Table title="Campaigns" rows={stats.campaigns} />
              <Table title="Top pages" rows={stats.pages} />
              <Table title="Devices" rows={stats.devices} />
              <Table title="Operating systems" rows={stats.os} />
              <Table title="Browsers" rows={stats.browsers} />
              <Table title="Locations (approx)" rows={stats.locations} />
              <Table title="Conversions" rows={stats.convTypes} />
            </div>

            <div className="mt-6 rounded-3xl border border-black/10 bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Resume Studio · /resume-builder</p>
                <span className="rounded-full bg-[#c45c3a]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-[#a14b30]">
                  {stats.resume.active} active now
                </span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <p className="display text-2xl">{stats.resume.visitors}</p>
                  <p className="text-[11px] font-semibold text-muted">Unique visitors</p>
                </div>
                <div>
                  <p className="display text-2xl">{stats.resume.today}</p>
                  <p className="text-[11px] font-semibold text-muted">Visitors today</p>
                </div>
                <div>
                  <p className="display text-2xl">{stats.resume.pvs}</p>
                  <p className="text-[11px] font-semibold text-muted">Pageviews</p>
                </div>
                <div>
                  <p className="display text-2xl">{stats.resume.avgSecs ? `${Math.floor(stats.resume.avgSecs / 60)}m ${stats.resume.avgSecs % 60}s` : "—"}</p>
                  <p className="text-[11px] font-semibold text-muted">Avg. session engagement</p>
                </div>
                <div>
                  <p className="display text-2xl">{stats.resume.conv}</p>
                  <p className="text-[11px] font-semibold text-muted">Actions (create / import / export)</p>
                </div>
              </div>
              <div className="mt-4 grid gap-4 border-t border-black/[0.07] pt-4 sm:grid-cols-2 lg:grid-cols-4">
                <Table title="Resume sources" rows={stats.resume.sources} />
                <Table title="Resume devices" rows={stats.resume.devices} />
                <Table title="Resume locations" rows={stats.resume.locations} />
                <Table title="Resume actions" rows={stats.resume.convTypes} />
              </div>
            </div>

            <div className="mt-6 rounded-3xl border border-black/10 bg-card p-5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Returning visitors / potential leads</p>
              <div className="mt-3 space-y-1.5 text-sm">
                {stats.returning.map((r) => (
                  <div key={r.vid} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs">{r.vid.slice(0, 8)}…</span>
                    <span className="text-xs text-muted">{r.sessions} sessions · {r.pageviews} views{r.converted ? " · converted" : ""}</span>
                  </div>
                ))}
                {!stats.returning.length ? <p className="text-xs text-muted">No repeat visitors yet.</p> : null}
              </div>
            </div>

            <div className="mt-6 rounded-3xl border border-black/10 bg-card p-5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted">Live feed</p>
              <div className="mt-3 space-y-1.5 text-sm">
                {stats.live.map((e, i) => (
                  <div key={i} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="truncate">
                      <span className={`mr-2 font-semibold ${e.kind === "conversion" ? "text-emerald-700" : "text-[#a14b30]"}`}>{e.kind}</span>
                      {e.path}
                    </span>
                    <span className="shrink-0 text-muted">
                      {[e.device, e.os, e.city || e.country].filter(Boolean).join(" · ")}
                      {" · "}{new Date(e.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
                {!stats.live.length ? <p className="text-xs text-muted">No events yet.</p> : null}
              </div>
            </div>
          </>
        )}
      </AdminGate>
    </Section>
  );
}
