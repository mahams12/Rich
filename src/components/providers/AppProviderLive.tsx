"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { uid } from "@/lib/format";
import { projects as seedProjects, sortProjectsNewestFirst } from "@/data/projects";
import { posts as seedPosts, getBlogPostsWithFallback, sortPostsNewestFirst } from "@/data/posts";
import {
  SHARED_KEY,
  readSessionUser,
  readShared,
  writeSessionUser,
  writeShared,
  type SharedState,
} from "@/lib/liveStore";
import { isAdminEmail, isFirebaseConfigured, isPrimaryAdminEmail } from "@/lib/firebase/config";
import {
  firebaseAdminLogin,
  firebaseLogin,
  firebaseGoogleLogin,
  firebaseGoogleRedirectResult,
  firebaseLogout,
  firebaseRegister,
  firebaseReloadAuthUser,
  firebaseResetPassword,
  firebaseSendVerificationEmail,
  subscribeFirebaseUser,
  AUTH_NEXT_KEY,
} from "@/lib/firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";
import {
  markNoticeReadRemote,
  deleteProjectRemote,
  deletePostRemote,
  patchOrderStatus,
  patchProjectStatus,
  patchPostStatus,
  saveBlogSubmission,
  saveContact,
  saveCustomization,
  saveNotice,
  saveUserNotice,
  saveOrder,
  savePost,
  saveProject,
  saveReview,
  removeDoc,
  deleteFeedbackEntry,
  patchFeedbackStatus,
  subscribeBlogSubmissions,
  subscribeContacts,
  subscribeCustomizations,
  subscribeFeedback,
  subscribeNotices,
  subscribeUserNotices,
  subscribeOrders,
  subscribeCatalog,
  subscribeReviews,
  toggleFavouriteRemote,
} from "@/lib/firebase/db";
import { firebaseErrorMessage, resolveAuthErrorMessage } from "@/lib/firebase/errors";
import { trackConversion } from "@/components/analytics/Tracker";
import { ADMIN_INVALID_CREDENTIALS, INVALID_CREDENTIALS } from "@/lib/auth/messages";
import { reportAdminLoginFailed } from "@/lib/security/reportAdminLoginFailed";
import type {
  BlogPost,
  BlogSubmission,
  ContactRequest,
  CustomizationRequest,
  FeedbackEntry,
  FeedbackStatus,
  Notice,
  NoticeKind,
  Order,
  Project,
  Review,
  Toast,
  UserAccount,
} from "@/types";
import { AppContext, type AppContextValue, type CheckoutDraft } from "./app-context";

const demoUsers: Record<string, UserAccount> = {
  "novexahub.net@gmail.com": { name: "Novexa Admin", email: "novexahub.net@gmail.com", role: "admin" },
  "admin@novexahub.live": { name: "Novexa Admin", email: "admin@novexahub.live", role: "admin" },
  "client@novexahub.live": { name: "Amina Client", email: "client@novexahub.live", role: "client" },
};

const remote = isFirebaseConfigured();

// Author-facing decision email — the API route re-reads the submission
// server-side with this token, so recipient/status/slug come from Firestore
// rather than from anything we send. Best-effort: the decision is already
// saved by the time this runs.
function notifyBlogDecision(id: string) {
  void (async () => {
    try {
      const token = await getFirebaseAuth()?.currentUser?.getIdToken();
      if (!token) return;
      await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ type: "blog-decision", id }),
      });
    } catch {
      // Email is best-effort — a failure must not surface as a review failure.
    }
  })();
}

// In-app notification for the submitter, written to `userNotices` (targeted —
// readable only by the recipient, unlike the broadcast `notices` collection).
// Written from the admin's session; rules allow create for admins only.
function sendSubmissionDecisionNotice(item: BlogSubmission, approved: boolean) {
  const notice: Notice = {
    id: uid("note"),
    kind: "submission",
    title: approved ? "Blog approved" : "Blog rejected",
    body: approved
      ? `Your blog "${item.title}" is approved and published on NovexaHub — check your submissions.`
      : `Your blog "${item.title}" was rejected — check your submissions for the reason and resubmit options.`,
    href: "/blogs/submissions",
    email: item.email,
    createdAt: new Date().toISOString(),
  };
  void saveUserNotice(notice).catch(() => undefined);
}

function applyShared(shared: SharedState, setters: {
  setProjects: (value: Project[]) => void;
  setPosts: (value: BlogPost[]) => void;
  setNotices: (value: Notice[]) => void;
  setReviews: (value: Review[]) => void;
  setContacts: (value: ContactRequest[]) => void;
  setCustomizations: (value: CustomizationRequest[]) => void;
  setOrders: (value: Order[]) => void;
  setFavouritesByUser: (value: Record<string, string[]>) => void;
  setReadByUser: (value: Record<string, string[]>) => void;
}) {
  setters.setProjects(shared.projects);
  setters.setPosts(shared.posts);
  setters.setNotices(shared.notices);
  setters.setReviews(shared.reviews);
  setters.setContacts(shared.contacts);
  setters.setCustomizations(shared.customizations);
  setters.setOrders(shared.orders);
  setters.setFavouritesByUser(shared.favouritesByUser);
  setters.setReadByUser(shared.readByUser);
}

export function AppProviderLive({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  // Always start null so SSR HTML matches the first client paint (avoids hydration errors).
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [favouritesByUser, setFavouritesByUser] = useState<Record<string, string[]>>({});
  const [readByUser, setReadByUser] = useState<Record<string, string[]>>({});
  const [remoteFavourites, setRemoteFavourites] = useState<string[]>([]);
  const [remoteReadIds, setRemoteReadIds] = useState<string[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [contacts, setContacts] = useState<ContactRequest[]>([]);
  const [customizations, setCustomizations] = useState<CustomizationRequest[]>([]);
  const [submissions, setSubmissions] = useState<BlogSubmission[]>([]);
  const [feedback, setFeedback] = useState<FeedbackEntry[]>([]);
  const [projects, setProjects] = useState<Project[]>(remote ? [] : seedProjects);
  const [posts, setPosts] = useState<BlogPost[]>(remote ? [] : seedPosts);
  const [catalogReady, setCatalogReady] = useState(!remote);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [personalNotices, setPersonalNotices] = useState<Notice[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [checkout, setCheckout] = useState<CheckoutDraft | null>(null);
  const knownNoticeIds = useRef<Set<string>>(new Set());
  const sharedJson = useRef("");

  const toast = useCallback((title: string, detail?: string) => {
    const id = uid("toast");
    setToasts((current) => [...current, { id, title, detail }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 9000);
  }, []);

  useEffect(() => {
    // Restore cached session after mount (client-only) so refresh feels instant.
    const cached = readSessionUser();
    if (cached) setUser(cached);

    if (remote) {
      let stopAuth: (() => void) | undefined;
      let stopProjects: (() => void) | undefined;
      let stopReviews: (() => void) | undefined;
      let cancelled = false;

      // Public catalogue data is independent of auth. Attach at
      // DOMContentLoaded — the Firestore Listen channel is a hanging stream
      // that keeps the network busy, but waiting for window.load lets
      // below-fold images push the catalog out to ~11s on slow connections.
      const attachCatalog = () => {
        stopProjects = subscribeCatalog((nextProjects, nextPosts) => {
          setProjects(nextProjects);
          setPosts(nextPosts);
          setCatalogReady(true);
        });
        stopReviews = subscribeReviews(setReviews);
      };
      if (document.readyState !== "loading") attachCatalog();
      else document.addEventListener("DOMContentLoaded", attachCatalog, { once: true });

      void (async () => {
        // Must finish redirect BEFORE attaching auth listener (Firebase requirement).
        const account = await firebaseGoogleRedirectResult();
        if (cancelled) return;
        if (account) {
          writeSessionUser(account);
          setUser(account);
          const next = sessionStorage.getItem(AUTH_NEXT_KEY) || "/";
          sessionStorage.removeItem(AUTH_NEXT_KEY);
          const dest = isAdminEmail(account.email) ? "/admin" : next === "/admin" ? "/" : next;
          if (
            window.location.pathname.startsWith("/login") ||
            window.location.pathname.startsWith("/auth/google") ||
            window.location.pathname.startsWith("/register")
          ) {
            // Client-side nav — the auth subscription below must still attach,
            // and skipping a reload keeps the resolved profile in memory.
            router.replace(dest);
          }
        }

        stopAuth = subscribeFirebaseUser(
          (nextUser) => {
            setUser(nextUser);
            writeSessionUser(nextUser);
            if (nextUser) sessionStorage.removeItem("novexah-google-redirect");
          },
          (favourites, readIds) => {
            setRemoteFavourites(favourites);
            setRemoteReadIds(readIds);
          },
          () => {
            if (!cancelled) setReady(true);
          },
        );
      })();

      return () => {
        cancelled = true;
        document.removeEventListener("DOMContentLoaded", attachCatalog);
        stopAuth?.();
        stopProjects?.();
        stopReviews?.();
      };
    }

    const shared = readShared();
    applyShared(shared, {
      setProjects,
      setPosts,
      setNotices,
      setReviews,
      setContacts,
      setCustomizations,
      setOrders,
      setFavouritesByUser,
      setReadByUser,
    });
    setUser(readSessionUser());
    knownNoticeIds.current = new Set(shared.notices.map((item) => item.id));
    sharedJson.current = JSON.stringify(shared);
    setReady(true);
  }, [router]);

  // Admin collection listeners attach ONLY while the signed-in admin is on an
  // /admin route — public pages never open admin-wide listeners. Everywhere
  // else (and for regular users) the same collections stay email-scoped, which
  // is all the user dashboard views consume. Deps are scalars so profile-object
  // re-emissions don't detach/reatach; `ready` gating avoids attaching with the
  // cached session's role before the auth token exists (denied listens die).
  const userEmail = user?.email || null;
  const adminScope = Boolean(user?.role === "admin" && pathname.startsWith("/admin"));
  useEffect(() => {
    if (!remote || !ready) return;
    if (!userEmail) {
      setNotices([]);
      setPersonalNotices([]);
      setContacts([]);
      setCustomizations([]);
      setSubmissions([]);
      setOrders([]);
      setFeedback([]);
      return;
    }
    const stopNotices = subscribeNotices(setNotices);
    const stopPersonalNotices = subscribeUserNotices(userEmail, setPersonalNotices);
    const stopContacts = subscribeContacts(userEmail, adminScope, setContacts);
    const stopCustomizations = subscribeCustomizations(userEmail, adminScope, setCustomizations);
    const stopSubmissions = subscribeBlogSubmissions(userEmail, adminScope, setSubmissions, (error) =>
      toast("Couldn't sync submissions", firebaseErrorMessage(error)),
    );
    const stopOrders = subscribeOrders(userEmail, adminScope, setOrders);
    const stopFeedback = adminScope ? subscribeFeedback(setFeedback) : undefined;
    if (!adminScope) setFeedback([]);
    return () => {
      stopNotices();
      stopPersonalNotices();
      stopContacts();
      stopCustomizations();
      stopSubmissions();
      stopOrders();
      stopFeedback?.();
    };
  }, [ready, userEmail, adminScope, toast]);

  useEffect(() => {
    if (!ready || remote) return;
    const state: SharedState = {
      projects,
      posts,
      notices,
      reviews,
      contacts,
      customizations,
      orders,
      favouritesByUser,
      readByUser,
    };
    writeShared(state);
    sharedJson.current = JSON.stringify(state);
  }, [ready, projects, posts, notices, reviews, contacts, customizations, orders, favouritesByUser, readByUser]);

  useEffect(() => {
    if (remote) return;
    function pull() {
      const raw = localStorage.getItem(SHARED_KEY);
      if (!raw || raw === sharedJson.current) return;
      sharedJson.current = raw;
      applyShared(readShared(), {
        setProjects,
        setPosts,
        setNotices,
        setReviews,
        setContacts,
        setCustomizations,
        setOrders,
        setFavouritesByUser,
        setReadByUser,
      });
    }
    function onStorage(event: StorageEvent) {
      if (event.key === SHARED_KEY) pull();
    }
    window.addEventListener("storage", onStorage);
    const poll = window.setInterval(pull, 1500);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearInterval(poll);
    };
  }, []);

  const allNotices = useMemo(
    () => (personalNotices.length ? [...personalNotices, ...notices].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) : notices),
    [notices, personalNotices],
  );

  useEffect(() => {
    if (!ready || !user) return;
    const fresh = allNotices.filter((item) => !knownNoticeIds.current.has(item.id));
    if (!fresh.length) return;
    fresh.forEach((item) => knownNoticeIds.current.add(item.id));
    const latest = fresh[0];
    toast(latest.title, latest.body);
  }, [allNotices, ready, toast, user]);

  const favourites = remote ? remoteFavourites : user ? favouritesByUser[user.email] ?? [] : [];
  const readIds = remote ? remoteReadIds : user ? readByUser[user.email] ?? [] : [];
  const unreadNotices = user ? allNotices.filter((item) => !readIds.includes(item.id)) : [];
  const unreadCount = unreadNotices.length;

  const login = useCallback(
    async (email: string, password: string, name?: string) => {
      const normalized = email.trim().toLowerCase();
      try {
        if (remote) {
          await firebaseLogin(normalized, password);
          toast("Welcome back", "Your account is live on Firebase.");
          return { ok: true };
        }
        const account =
          demoUsers[normalized] ?? {
            name: name || normalized.split("@")[0],
            email: normalized,
            role: isAdminEmail(normalized) ? "admin" : "client",
            emailVerified: true,
          };
        setUser(account);
        writeSessionUser(account);
        toast("Welcome back", "Connect Firebase in .env.local to persist accounts.");
        return { ok: true };
      } catch (error) {
        const message = await resolveAuthErrorMessage(normalized, error);
        toast("Sign in failed", message);
        return { ok: false, error: message };
      }
    },
    [toast],
  );

  const adminLogin = useCallback(
    async (email: string, password: string) => {
      const normalized = email.trim().toLowerCase();

      const fail = (message: string) => {
        reportAdminLoginFailed(normalized || email);
        return { ok: false as const, error: message };
      };

      if (!isPrimaryAdminEmail(normalized)) {
        return fail(ADMIN_INVALID_CREDENTIALS);
      }
      try {
        if (remote) {
          const { account, emailVerified } = await firebaseAdminLogin(normalized, password);
          setUser(account);
          toast("Welcome back", "Admin access granted.");
          return { ok: true };
        }
        const account = demoUsers[normalized];
        if (!account || account.role !== "admin") {
          return fail(ADMIN_INVALID_CREDENTIALS);
        }
        const session = { ...account, emailVerified: true };
        setUser(session);
        writeSessionUser(session);
        toast("Welcome back", "Connect Firebase in .env.local for production admin security.");
        return { ok: true };
      } catch (error) {
        reportAdminLoginFailed(normalized);
        const message = ADMIN_INVALID_CREDENTIALS;
        toast("Admin sign in failed", INVALID_CREDENTIALS);
        return { ok: false, error: message };
      }
    },
    [toast],
  );

  const loginWithGoogle = useCallback(async () => {
    try {
      if (!remote) {
        const message = "Google sign-in needs Firebase connected in .env.local.";
        toast("Firebase required", message);
        return { account: null, error: message };
      }
      if (typeof window !== "undefined") {
        const next = new URLSearchParams(window.location.search).get("next") || "/";
        sessionStorage.setItem(AUTH_NEXT_KEY, next);
      }
      const result = await firebaseGoogleLogin();
      if (result && typeof result === "object" && "redirecting" in result) {
        return { account: null, redirecting: true };
      }
      setUser(result);
      writeSessionUser(result);
      return { account: result, redirecting: false };
    } catch (error) {
      const message = firebaseErrorMessage(error);
      if (message.toLowerCase().includes("closed") || message.toLowerCase().includes("cancelled")) {
        return { account: null, error: message };
      }
      toast("Google sign-in failed", message);
      return { account: null, error: message };
    }
  }, [toast]);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const normalized = email.trim().toLowerCase();
      if (isAdminEmail(normalized)) {
        const message = "The studio admin account cannot be created here. Use the admin login.";
        toast("Not allowed", message);
        return { ok: false, error: message };
      }
      try {
        if (remote) {
          await firebaseRegister(name, normalized, password);
          toast("Account created", "You are signed in.");
          return { ok: true };
        }
        const loggedIn = await login(normalized, password, name);
        return loggedIn;
      } catch (error) {
        const message = await resolveAuthErrorMessage(normalized, error);
        toast("Could not register", message);
        return { ok: false, error: message };
      }
    },
    [login, toast],
  );

  const resetPassword = useCallback(
    async (email: string) => {
      try {
        if (!remote) {
          toast("Firebase required", "Password reset needs the Firebase project connected.");
          return false;
        }
        await firebaseResetPassword(email.trim().toLowerCase());
        toast("Reset email sent", "Check your inbox for the link.");
        return true;
      } catch (error) {
        toast("Could not send reset", firebaseErrorMessage(error));
        return false;
      }
    },
    [toast],
  );

  const sendVerificationEmail = useCallback(async () => {
    try {
      if (!remote) {
        toast("Firebase required", "Email confirmation needs Firebase connected.");
        return false;
      }
      await firebaseSendVerificationEmail();
      toast("Confirmation sent", "Check your inbox for the verification link.");
      return true;
    } catch (error) {
      toast("Could not send email", firebaseErrorMessage(error));
      return false;
    }
  }, [toast]);

  const reloadAuthUser = useCallback(async () => {
    try {
      if (!remote) return user;
      const account = await firebaseReloadAuthUser();
      if (account) setUser(account);
      return account;
    } catch (error) {
      toast("Could not refresh session", firebaseErrorMessage(error));
      return null;
    }
  }, [toast, user]);

  const logout = useCallback(() => {
    if (remote) void firebaseLogout();
    setUser(null);
    writeSessionUser(null);
    toast("Signed out");
  }, [toast]);

  const isFavourite = useCallback(
    (projectId: string) => Boolean(user && favourites.includes(projectId)),
    [favourites, user],
  );

  const toggleFavourite = useCallback(
    (projectId: string) => {
      if (!user) {
        toast("Sign in required", "Login to save favourites to your account.");
        return false;
      }
      const on = !favourites.includes(projectId);
      if (remote && user.uid) {
        void toggleFavouriteRemote(user.uid, projectId, on).catch((error) => {
          toast("Could not save favourite", firebaseErrorMessage(error));
        });
        setRemoteFavourites((current) =>
          on ? [...current, projectId] : current.filter((id) => id !== projectId),
        );
        return true;
      }
      setFavouritesByUser((current) => {
        const mine = current[user.email] ?? [];
        const next = mine.includes(projectId) ? mine.filter((id) => id !== projectId) : [...mine, projectId];
        return { ...current, [user.email]: next };
      });
      return true;
    },
    [favourites, toast, user],
  );

  const startCheckout = useCallback((draft: CheckoutDraft) => setCheckout(draft), []);
  const clearCheckout = useCallback(() => setCheckout(null), []);

  const placeOrder = useCallback((expressFlag?: boolean) => {
    if (!user || !checkout) return null;
    const project = projects.find((item) => item.id === checkout.projectId);
    if (!project) return null;
    const express = expressFlag ?? checkout.express;
    const order: Order = {
      id: uid("ord"),
      projectId: project.id,
      projectTitle: project.title,
      slug: project.slug,
      price: project.price + (express ? 90 : 0),
      express,
      customized: checkout.customized,
      customization: checkout.customization,
      status: "paid",
      createdAt: new Date().toISOString(),
      deliveryDays: express ? Math.max(2, project.deliveryDays - 3) : project.deliveryDays,
      email: user.email,
    };
    if (remote) void saveOrder(order).catch((error) => toast("Order not saved", firebaseErrorMessage(error)));
    else setOrders((current) => [order, ...current]);
    setCheckout(null);
    return order;
  }, [checkout, projects, toast, user]);

  const addContact = useCallback(
    async (input: Omit<ContactRequest, "id" | "createdAt">): Promise<boolean> => {
      const item: ContactRequest = { ...input, id: uid("msg"), createdAt: new Date().toISOString() };
      if (remote) {
        try {
          await saveContact(item);
        } catch (error) {
          toast("Could not send", firebaseErrorMessage(error));
          return false;
        }
      } else {
        setContacts((current) => [item, ...current]);
      }
      toast("Request sent", "The studio can see this in the inbox.");
      return true;
    },
    [toast],
  );

  const addCustomization = useCallback(
    (input: Omit<CustomizationRequest, "id" | "createdAt">) => {
      const item: CustomizationRequest = { ...input, id: uid("cus"), createdAt: new Date().toISOString() };
      if (remote) void saveCustomization(item).catch((error) => toast("Could not save", firebaseErrorMessage(error)));
      else setCustomizations((current) => [item, ...current]);
      void fetch("/api/notify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "customization", title: input.projectTitle || "Project customization", by: input.email || user?.email || "visitor" }) }).catch(() => undefined);
      trackConversion("customization");
      toast("Customization saved", "Admin can review this request.");
    },
    [toast, user],
  );

  const deleteContact = useCallback(
    (id: string) => {
      if (remote) void removeDoc("contacts", id).catch((error) => toast("Could not delete", firebaseErrorMessage(error)));
      setContacts((current) => current.filter((item) => item.id !== id));
      toast("Request deleted");
    },
    [toast],
  );

  const deleteCustomization = useCallback(
    (id: string) => {
      if (remote) void removeDoc("customizations", id).catch((error) => toast("Could not delete", firebaseErrorMessage(error)));
      setCustomizations((current) => current.filter((item) => item.id !== id));
      toast("Request deleted");
    },
    [toast],
  );

  const submitBlogPost = useCallback(
    async (input: Omit<BlogSubmission, "id" | "createdAt" | "status"> & { id?: string }) => {
      if (!user) {
        const error = "Login to submit an article.";
        toast("Sign in required", error);
        return { ok: false, error };
      }
      const item: BlogSubmission = {
        ...input,
        id: input.id ?? uid("sub"),
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      if (remote) {
        // Await the write — the form only treats this as success once the
        // submission actually exists in Firestore, so failures keep the
        // entered data and can be retried instead of silently vanishing.
        try {
          await saveBlogSubmission(item);
        } catch (error) {
          const message = firebaseErrorMessage(error);
          toast("Could not submit", message);
          return { ok: false, error: message };
        }
      } else {
        setSubmissions((current) => [item, ...current]);
      }
      void fetch("/api/notify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "blog-submission", title: item.title, by: item.email }) }).catch(() => undefined);
      trackConversion("blog-submission");
      toast("Article submitted", "The studio will review it. Approved articles publish under your name.");
      return { ok: true };
    },
    [toast, user],
  );

  const rejectBlogSubmission = useCallback(
    (id: string, reason: string) => {
      const next = { status: "rejected" as const, rejectReason: reason };
      setSubmissions((current) => current.map((item) => (item.id === id ? { ...item, ...next } : item)));
      if (remote) {
        const item = submissions.find((entry) => entry.id === id);
        // The decision email reads the doc server-side — only notify once the
        // rejected status has actually landed in Firestore.
        if (item) {
          void saveBlogSubmission({ ...item, ...next })
            .then(() => {
              notifyBlogDecision(id);
              sendSubmissionDecisionNotice(item, false);
            })
            .catch((error) => toast("Could not reject", firebaseErrorMessage(error)));
        }
      }
      toast("Submission rejected");
    },
    [toast, submissions],
  );

  const resubmitBlogSubmission = useCallback(
    async (id: string, input: { title: string; excerpt: string; content: string; tags: string[]; cover?: string; phone?: string; resubmitNote?: string }) => {
      const item = submissions.find((entry) => entry.id === id);
      if (!item) return { ok: false, error: "Submission not found — refresh and try again." };
      const next: BlogSubmission = { ...item, ...input, status: "pending", resubmitted: true, rejectReason: undefined };
      if (remote) {
        try {
          await saveBlogSubmission(next);
        } catch (error) {
          const message = firebaseErrorMessage(error);
          toast("Could not resubmit", message);
          return { ok: false, error: message };
        }
      }
      setSubmissions((current) => current.map((entry) => (entry.id === id ? next : entry)));
      toast("Article resubmitted", "The studio will review it again.");
      return { ok: true };
    },
    [toast, submissions],
  );

  const approveBlogSubmission = useCallback(
    (item: BlogSubmission) => {
      const base =
        item.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "post";
      const taken = new Set(posts.map((post) => post.slug));
      taken.add("submit"); // reserved route — /blogs/submit is the submission form
      let slug = base === "submit" ? "submit-article" : base;
      for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
      const now = new Date().toISOString();
      const post: BlogPost = {
        id: uid("b"),
        slug,
        title: item.title,
        excerpt: item.excerpt,
        content: item.content,
        tags: item.tags,
        keywords: item.tags,
        featured: false,
        trending: false,
        status: "published",
        author: item.author,
        cover: item.cover || undefined,
        createdAt: now,
        publishedAt: now,
        updatedAt: now,
      };
      const approved: BlogSubmission = { ...item, status: "approved", publishedSlug: slug };
      if (remote) {
        void savePost(post).catch((error) => toast("Could not publish", firebaseErrorMessage(error)));
        void saveBlogSubmission(approved)
          .then(() => {
            notifyBlogDecision(item.id);
            sendSubmissionDecisionNotice(item, true);
          })
          .catch(() => undefined);
      }
      setPosts((current) => sortPostsNewestFirst([post, ...current.filter((p) => p.id !== post.id)]));
      setSubmissions((current) => current.map((entry) => (entry.id === item.id ? approved : entry)));
      toast("Article published", `${item.title} is live under ${item.author}.`);
    },
    [posts, toast],
  );

  const deleteBlogSubmission = useCallback(
    (id: string) => {
      if (remote) void removeDoc("blogSubmissions", id).catch((error) => toast("Could not delete", firebaseErrorMessage(error)));
      setSubmissions((current) => current.filter((item) => item.id !== id));
      toast("Submission deleted");
    },
    [toast],
  );

  const pushNotice = useCallback((input: { kind: NoticeKind; title: string; body: string; href?: string }) => {
    const notice: Notice = {
      id: uid("note"),
      kind: input.kind,
      title: input.title.trim(),
      body: input.body.trim(),
      href: input.href,
      createdAt: new Date().toISOString(),
    };
    knownNoticeIds.current.add(notice.id);
    if (remote) void saveNotice(notice).catch((error) => toast("Could not send", firebaseErrorMessage(error)));
    else setNotices((current) => [notice, ...current]);
    toast("Notification sent", "Logged-in clients will see this now.");
  }, [toast]);

  const addReview = useCallback(
    (input: { projectSlug: string; projectType: string; quote: string; rating: number }) => {
      if (!user) {
        toast("Sign in required", "Login to publish a review.");
        return false;
      }
      const quote = input.quote.trim();
      if (quote.length < 8) {
        toast("Write a little more", "Reviews need at least a sentence.");
        return false;
      }
      const review: Review = {
        id: uid("rev"),
        projectSlug: input.projectSlug,
        name: user.name,
        role: user.role === "admin" ? "Studio" : "Client",
        quote,
        rating: Math.min(5, Math.max(1, input.rating)),
        projectType: input.projectType,
        sample: false,
        email: user.email,
        createdAt: new Date().toISOString(),
      };
      if (remote) void saveReview(review).catch((error) => toast("Could not publish", firebaseErrorMessage(error)));
      setReviews((current) => [review, ...current.filter((item) => item.id !== review.id)]);
      toast("Review published", "It is live for everyone on the site.");
      return true;
    },
    [toast, user],
  );

  const markNoticeRead = useCallback(
    (id: string) => {
      if (!user) return;
      if (remote && user.uid) {
        void markNoticeReadRemote(user.uid, [id]);
        setRemoteReadIds((current) => (current.includes(id) ? current : [...current, id]));
        return;
      }
      setReadByUser((current) => {
        const mine = current[user.email] ?? [];
        if (mine.includes(id)) return current;
        return { ...current, [user.email]: [...mine, id] };
      });
    },
    [user],
  );

  const markAllNoticesRead = useCallback(() => {
    if (!user) return;
    const ids = allNotices.map((item) => item.id);
    if (remote && user.uid) {
      if (ids.length) void markNoticeReadRemote(user.uid, ids);
      setRemoteReadIds((current) => Array.from(new Set([...current, ...ids])));
      return;
    }
    setReadByUser((current) => ({
      ...current,
      [user.email]: Array.from(new Set([...(current[user.email] ?? []), ...ids])),
    }));
  }, [allNotices, user]);

  const upsertProject = useCallback((project: Project) => {
    const prev = projects.find((item) => item.id === project.id);
    const newlyPublished = project.status === "published" && (!prev || prev.status !== "published");
    if (newlyPublished) {
      const notice: Notice = {
        id: uid("note"),
        kind: project.category === "features" ? "feature" : "project",
        title: prev ? "Project published" : "New project",
        body: `${project.title} is now in the portfolio.`,
        href: `/projects/${project.slug}`,
        createdAt: new Date().toISOString(),
      };
      knownNoticeIds.current.add(notice.id);
      if (remote) void saveNotice(notice);
      else setNotices((items) => [notice, ...items]);
    }
    if (remote) {
      setProjects((current) => {
        const exists = current.some((item) => item.id === project.id);
        const next = exists
          ? current.map((item) => (item.id === project.id ? project : item))
          : [project, ...current];
        return sortProjectsNewestFirst(next);
      });
      void saveProject(project)
        .then(() => toast("Project saved"))
        .catch((error) => toast("Could not save project", firebaseErrorMessage(error)));
      return;
    }
    setProjects((current) => {
      const exists = current.some((item) => item.id === project.id);
      const next = exists
        ? current.map((item) => (item.id === project.id ? project : item))
        : [project, ...current];
      return sortProjectsNewestFirst(next);
    });
    toast("Project saved");
  }, [projects, toast]);

  const setProjectStatus = useCallback((id: string, status: Project["status"]) => {
    const project = projects.find((item) => item.id === id);
    if (remote && project) void patchProjectStatus(project, status);
    else setProjects((current) => current.map((item) => (item.id === id ? { ...item, status } : item)));
  }, [projects]);

  const deleteProject = useCallback((id: string) => {
    if (remote) void deleteProjectRemote(id).catch((error) => toast("Could not delete project", firebaseErrorMessage(error)));
    setProjects((current) => current.filter((item) => item.id !== id));
    toast("Project deleted");
  }, [toast]);

  const upsertPost = useCallback((post: BlogPost) => {
    if (remote) {
      setPosts((current) => {
        const exists = current.some((item) => item.id === post.id);
        const next = exists
          ? current.map((item) => (item.id === post.id ? post : item))
          : [post, ...current];
        return sortPostsNewestFirst(next);
      });
      void savePost(post)
        .then(() => toast("Post saved"))
        .catch((error) => toast("Could not save post", firebaseErrorMessage(error)));
      return;
    }
    setPosts((current) => {
      const exists = current.some((item) => item.id === post.id);
      const next = exists
        ? current.map((item) => (item.id === post.id ? post : item))
        : [post, ...current];
      return sortPostsNewestFirst(next);
    });
    toast("Post saved");
  }, [toast]);

  const importSeedPosts = useCallback(async () => {
    if (!remote) {
      const error = "Connect Firebase before importing blog posts.";
      toast("Import unavailable", error);
      return { imported: 0, skipped: 0, error };
    }

    const existingSlugs = new Set(posts.map((post) => post.slug));
    const missing = seedPosts.filter((post) => !existingSlugs.has(post.slug));
    if (!missing.length) {
      toast("Blogs are up to date", "No missing GitHub seed posts were found.");
      return { imported: 0, skipped: seedPosts.length };
    }

    try {
      // Write only missing slugs. Existing Firebase posts and their statuses remain untouched.
      for (const post of missing) {
        await savePost({ ...post });
      }
      setPosts((current) => {
        const currentSlugs = new Set(current.map((post) => post.slug));
        return sortPostsNewestFirst([
          ...current,
          ...missing.filter((post) => !currentSlugs.has(post.slug)),
        ]);
      });
      toast("Blog sync complete", `${missing.length} missing posts imported; existing posts were left unchanged.`);
      return { imported: missing.length, skipped: seedPosts.length - missing.length };
    } catch (error) {
      const message = firebaseErrorMessage(error);
      toast("Blog sync incomplete", message);
      return { imported: 0, skipped: seedPosts.length - missing.length, error: message };
    }
  }, [posts, toast]);

  const setPostStatus = useCallback((id: string, status: BlogPost["status"]) => {
    const post = posts.find((item) => item.id === id);
    if (remote && post) void patchPostStatus(post, status);
    else setPosts((current) => current.map((item) => (item.id === id ? { ...item, status } : item)));
  }, [posts]);

  const deletePost = useCallback((id: string) => {
    if (remote) void deletePostRemote(id).catch((error) => toast("Could not delete post", firebaseErrorMessage(error)));
    setPosts((current) => current.filter((item) => item.id !== id));
    toast("Post deleted");
  }, [toast]);

  const setOrderStatus = useCallback((id: string, status: Order["status"]) => {
    if (remote) void patchOrderStatus(id, status);
    else setOrders((current) => current.map((item) => (item.id === id ? { ...item, status } : item)));
  }, []);

  const setFeedbackStatus = useCallback((id: string, status: FeedbackStatus) => {
    if (remote) void patchFeedbackStatus(id, status).catch((error) => toast("Could not update feedback", firebaseErrorMessage(error)));
    else setFeedback((current) => current.map((item) => (item.id === id ? { ...item, status } : item)));
  }, [toast]);

  const deleteFeedback = useCallback((id: string) => {
    if (remote) void deleteFeedbackEntry(id).catch((error) => toast("Could not delete feedback", firebaseErrorMessage(error)));
    else setFeedback((current) => current.filter((item) => item.id !== id));
  }, [toast]);

  // Listing views need posts merged with bundled seeds and filtered to
  // published — compute it once here so `posts` stays the raw remote list
  // for the admin views and the seed data stays inside this lazy chunk.
  const publishedPosts = useMemo(() => getBlogPostsWithFallback(posts), [posts]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      firebaseReady: remote,
      user,
      favourites,
      orders,
      contacts,
      customizations,
      projects,
      posts,
      publishedPosts,
      catalogReady,
      reviews,
      notices,
      unreadNotices,
      unreadCount,
      toasts,
      checkout,
      login,
      adminLogin,
      loginWithGoogle,
      register,
      resetPassword,
      sendVerificationEmail,
      reloadAuthUser,
      logout,
      toggleFavourite,
      isFavourite,
      startCheckout,
      clearCheckout,
      placeOrder,
      addContact,
      addCustomization,
      deleteContact,
      deleteCustomization,
      submissions,
      feedback,
      setFeedbackStatus,
      deleteFeedback,
      submitBlogPost,
      approveBlogSubmission,
      deleteBlogSubmission,
      rejectBlogSubmission,
      resubmitBlogSubmission,
      addReview,
      pushNotice,
      markNoticeRead,
      markAllNoticesRead,
      upsertProject,
      deleteProject,
      setProjectStatus,
      upsertPost,
      importSeedPosts,
      deletePost,
      setPostStatus,
      setOrderStatus,
      toast,
    }),
    [
      addContact,
      addCustomization,
      deleteContact,
      deleteCustomization,
      submissions,
      submitBlogPost,
      approveBlogSubmission,
      deleteBlogSubmission,
      rejectBlogSubmission,
      resubmitBlogSubmission,
      addReview,
      checkout,
      catalogReady,
      clearCheckout,
      contacts,
      customizations,
      favourites,
      adminLogin,
      isFavourite,
      login,
      loginWithGoogle,
      logout,
      markAllNoticesRead,
      markNoticeRead,
      notices,
      orders,
      placeOrder,
      posts,
      publishedPosts,
      projects,
      pushNotice,
      ready,
      register,
      reloadAuthUser,
      resetPassword,
      reviews,
      sendVerificationEmail,
      startCheckout,
      toast,
      toasts,
      toggleFavourite,
      unreadNotices,
      unreadCount,
      upsertProject,
      deleteProject,
      upsertPost,
      importSeedPosts,
      deletePost,
      setPostStatus,
      feedback,
      setFeedbackStatus,
      deleteFeedback,
      user,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-[70] flex w-[min(92vw,380px)] -translate-x-1/2 flex-col gap-2">
        {toasts.map((item) => (
          <div key={item.id} className="pointer-events-auto rounded-2xl border border-black/10 bg-white px-4 py-3 shadow-lg">
            <p className="text-sm font-semibold text-[#16110e]">{item.title}</p>
            {item.detail ? <p className="mt-0.5 text-xs text-[#6d655d]">{item.detail}</p> : null}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

