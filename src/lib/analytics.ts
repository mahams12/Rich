// Shared analytics types + lightweight UA/bot parsing (no dependencies).
export interface AnalyticsEvent {
  kind: "pageview" | "heartbeat" | "conversion";
  vid: string;
  sid: string;
  path: string;
  title?: string;
  referrer?: string;
  source?: string;
  medium?: string;
  campaign?: string;
  term?: string;
  content?: string;
  fbclid?: boolean;
  gclid?: boolean;
  cType?: string;
  seconds?: number;
  device?: string;
  os?: string;
  browser?: string;
  country?: string;
  city?: string;
  asn?: number;
  dataCenter?: boolean;
  ipHash?: string;
  createdAt: string;
}

const BOT_UA =
  /bot|crawler|spider|scraper|crawling|headless|puppeteer|playwright|selenium|phantom|slurp|baidu|yandex|curl|wget|python-requests|httpclient|libwww|lighthouse|pagespeed|gtmetrix|pingdom|uptime|semrush|ahrefs|mj12|dotbot|petalbot|bytespider|gptbot|claudebot|ccbot|facebookexternalhit|whatsapp|telegrambot|linkedinbot|discordbot/i;

export function isBot(ua: string) {
  return !ua || BOT_UA.test(ua);
}

const DC_ASNS = new Set([14061, 16509, 15169, 8075, 13335, 14618, 16276, 24940, 51167, 20473, 63949, 9009, 36352, 32934]);

export function parseUa(ua: string) {
  const mobile = /Mobi|Android|iPhone|iPad|iPod|BlackBerry|Opera Mini|IEMobile/i.test(ua);
  const tablet = /iPad|Tablet|Android(?!.*Mobi)/i.test(ua);
  const device = tablet ? "tablet" : mobile ? "mobile" : "desktop";
  const os = /Windows NT/i.test(ua) ? "Windows"
    : /Mac OS X|Macintosh/i.test(ua) ? "macOS"
    : /Android/i.test(ua) ? "Android"
    : /iPhone|iPad|iPod/i.test(ua) ? "iOS"
    : /CrOS/i.test(ua) ? "ChromeOS"
    : /Linux/i.test(ua) ? "Linux" : "Other";
  const browser = /Instagram/i.test(ua) ? "Instagram app"
    : /FBAN|FBAV|Facebook/i.test(ua) ? "Facebook app"
    : /TikTok|musical_ly/i.test(ua) ? "TikTok app"
    : /EdgiOS|Edg\//i.test(ua) ? "Edge"
    : /CriOS/i.test(ua) ? "Chrome"
    : /FxiOS/i.test(ua) ? "Firefox"
    : /OPR\/|Opera/i.test(ua) ? "Opera"
    : /Firefox\//i.test(ua) ? "Firefox"
    : /SamsungBrowser/i.test(ua) ? "Samsung Internet"
    : /Chrome\//i.test(ua) ? "Chrome"
    : /Safari\//i.test(ua) ? "Safari" : "Other";
  return { device, os, browser };
}

export function isDataCenterAsn(asn: number | undefined) {
  return !!asn && DC_ASNS.has(asn);
}

// Salted, truncated IP hash — correlates a visitor across events without
// storing a raw address. Used for dedupe and the "exclude my visits" filter.
export async function hashIp(ip: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + ":nx-a"));
  return Array.from(new Uint8Array(buf)).slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function requestIp(req: Request) {
  return req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
}

// Dev/internal hostnames — dev-server pageviews must never reach production
// analytics (the track endpoint falls back to the live Firestore project).
const INTERNAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[?::1\]?|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|.*\.localhost|.*\.local)$/i;

export function isInternalHost(hostname: string | undefined | null) {
  return !!hostname && INTERNAL_HOST.test(hostname);
}

// True when an event came from a dev/internal origin — its referrer or
// utm_source points at a local hostname.
export function isInternalEvent(e: Pick<AnalyticsEvent, "referrer" | "source">) {
  for (const raw of [e.source, e.referrer]) {
    if (!raw) continue;
    try {
      if (isInternalHost(new URL(raw.includes("://") ? raw : `https://${raw}`).hostname)) return true;
    } catch {
      if (isInternalHost(raw)) return true;
    }
  }
  return false;
}
