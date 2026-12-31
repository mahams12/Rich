import {
  getDownloadURL,
  ref,
  uploadBytesResumable,
  type StorageReference,
  type UploadTask,
} from "firebase/storage";
import { getFirebaseAuth, getFirebaseStorage } from "./client";

const MAX_BYTES = 5 * 1024 * 1024;
/** Raw files larger than this are rejected before we even try to decode them. */
const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
/** Abort a resumable upload that moves zero bytes for this long — the SDK would otherwise retry silently for up to 10 minutes. */
const UPLOAD_STALL_MS = 30_000;
/** Covers render at 16:9 on the blog — require a landscape photo, not a portrait crop. */
const COVER_MIN_WIDTH = 640;
const COVER_MIN_HEIGHT = 360;
const COVER_MIN_RATIO = 1.25;
const COVER_MAX_RATIO = 3;
const COVER_MAX_EDGE = 1600;
const COVER_QUALITY = 0.85;
const FALLBACK_MAX_EDGE = 1200;
const FALLBACK_QUALITY = 0.72;

export interface UploadProgress {
  (ratio: number): void;
}

export interface UploadHandle {
  promise: Promise<string>;
  cancel: () => void;
}

interface UploadOptions {
  onProgress?: UploadProgress;
  /**
   * What to do when Storage itself rejects the write:
   *  - "none": always surface the real error.
   *  - "infra": fall back to an inline image only for genuine infrastructure
   *    failures (billing delinquent / missing bucket) — auth problems still throw.
   *  - "all": legacy admin behaviour — also fall back on auth failures so the
   *    studio is never blocked by a stale session.
   */
  inlineFallback: "none" | "infra" | "all";
  /** Decode → validate dimensions → re-encode as JPEG before uploading. */
  normalizeCover?: boolean;
}

function guessContentType(file: File | Blob): string {
  if (file.type && file.type.startsWith("image/")) return file.type;
  const name = file instanceof File ? file.name.toLowerCase() : "";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".gif")) return "image/gif";
  if (name.endsWith(".avif")) return "image/avif";
  return "image/jpeg";
}

async function ensureAuthToken() {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user) {
    throw new Error(
      "Your sign-in session expired. Log out, sign back in, then try the upload again.",
    );
  }
  await user.getIdToken(true);
}

async function decodeImage(
  file: File | Blob,
): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      close: () => bitmap.close(),
    };
  } catch {
    // Older Safari lacks createImageBitmap options — fall back to <img> decode.
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve({
          source: img,
          width: img.naturalWidth,
          height: img.naturalHeight,
          close: () => undefined,
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(
          new Error(
            "This image could not be read — it may be corrupt or a format this browser can't display (e.g. HEIC). Try a JPG, PNG or WebP photo.",
          ),
        );
      };
      img.src = url;
    });
  }
}

/**
 * Turns any browser-decodable image into a bounded, correctly-typed JPEG ready
 * for the blog cover slot. Fixes the common silent failures of raw uploads:
 * HEIC/TIFF files that "upload" but never render, EXIF-rotated photos, and
 * declared content-types that don't match the actual bytes.
 */
async function normalizeCoverImage(
  file: File | Blob,
): Promise<{ blob: Blob; width: number; height: number; contentType: string }> {
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error("That image is too large to process — choose one under 20 MB.");
  }
  const decoded = await decodeImage(file);
  const { source, width, height, close } = decoded;
  try {
    if (width < COVER_MIN_WIDTH || height < COVER_MIN_HEIGHT) {
      throw new Error(
        `Cover image is too small (${width}×${height}px). It needs to be at least ${COVER_MIN_WIDTH}×${COVER_MIN_HEIGHT}px.`,
      );
    }
    const ratio = width / height;
    if (ratio < COVER_MIN_RATIO) {
      throw new Error(
        "Cover image must be landscape — pick a photo wider than it is tall (16:9 works best).",
      );
    }
    if (ratio > COVER_MAX_RATIO) {
      throw new Error(
        "Cover image is too wide — pick something closer to a 16:9 photo.",
      );
    }
    const scale = Math.min(1, COVER_MAX_EDGE / Math.max(width, height));
    const outWidth = Math.max(1, Math.round(width * scale));
    const outHeight = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = outWidth;
    canvas.height = outHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not process image in this browser.");
    // Flatten transparency onto white so PNG logos don't gain a black background.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, outWidth, outHeight);
    ctx.drawImage(source, 0, 0, outWidth, outHeight);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Could not encode the image."))),
        "image/jpeg",
        COVER_QUALITY,
      );
    });
    if (blob.size > MAX_BYTES) {
      throw new Error("The processed image is still over 5 MB — try a simpler photo.");
    }
    return { blob, width: outWidth, height: outHeight, contentType: "image/jpeg" };
  } finally {
    close();
  }
}

function fileToCompressedDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not process image."));
      img.onload = () => {
        const scale = Math.min(1, FALLBACK_MAX_EDGE / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not process image."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", FALLBACK_QUALITY));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function uploadResumable(
  storageRef: StorageReference,
  data: Blob,
  contentType: string,
  onProgress?: UploadProgress,
): UploadHandle {
  const task: UploadTask = uploadBytesResumable(storageRef, data, { contentType });
  let watchdog: ReturnType<typeof setInterval> | undefined;
  const promise = new Promise<string>((resolve, reject) => {
    let lastProgressAt = Date.now();
    watchdog = setInterval(() => {
      if (Date.now() - lastProgressAt > UPLOAD_STALL_MS) {
        clearInterval(watchdog);
        try {
          task.cancel();
        } catch {
          /* task already settled */
        }
        reject(
          Object.assign(
            new Error("The upload made no progress — the network may be blocking Firebase Storage."),
            { code: "storage/stalled" },
          ),
        );
      }
    }, 5_000);
    const settle = (fn: () => void) => {
      clearInterval(watchdog);
      fn();
    };
    task.on(
      "state_changed",
      (snap) => {
        lastProgressAt = Date.now();
        if (onProgress && snap.totalBytes > 0) {
          onProgress(Math.min(1, snap.bytesTransferred / snap.totalBytes));
        }
      },
      (error) => settle(() => reject(error)),
      () => settle(() => getDownloadURL(task.snapshot.ref).then(resolve, reject)),
    );
  });
  return {
    promise,
    cancel: () => {
      clearInterval(watchdog);
      task.cancel();
    },
  };
}

/** Storage-side infra failures worth covering with an inline image fallback. */
function isInfraStorageFailure(message: string) {
  return (
    message.includes("billing") ||
    message.includes("delinquent") ||
    message.includes("402") ||
    message.includes("not-found") ||
    message.includes("bucket") ||
    message.includes("does not exist")
  );
}

/** Auth/permission failures — the contributor must fix the session, not degrade silently. */
function isAuthStorageFailure(message: string) {
  return (
    message.includes("unauthorized") ||
    message.includes("unauthenticated") ||
    message.includes("permission") ||
    message.includes("Not signed in") ||
    message.includes("session expired")
  );
}

async function uploadImage(file: File | Blob, folder: string, id: string, options: UploadOptions) {
  const storage = getFirebaseStorage();
  if (!storage) throw new Error("Firebase Storage is not configured.");
  const looksImage =
    file.type.startsWith("image/") ||
    (file instanceof File && /\.(png|jpe?g|webp|gif|avif)$/i.test(file.name));
  if (!looksImage) throw new Error("Please choose an image file (JPG, PNG, WebP, GIF or AVIF).");

  let data: { blob: Blob; contentType: string };
  if (options.normalizeCover) {
    data = await normalizeCoverImage(file);
  } else {
    if (file.size > MAX_BYTES) throw new Error("Image must be under 5 MB.");
    data = { blob: file, contentType: guessContentType(file) };
  }

  const safeName =
    (file instanceof File ? file.name : "cover.jpg").replace(/[^a-zA-Z0-9._-]/g, "_") ||
    `image.${data.contentType.split("/")[1] || "jpg"}`;
  const path = `${folder}/${id}/${Date.now()}-${safeName}`;

  try {
    await ensureAuthToken();
    const storageRef = ref(storage, path);
    const handle = uploadResumable(storageRef, data.blob, data.contentType, options.onProgress);
    options.onProgress?.(0.02); // signal the upload has actually started
    return await handle.promise;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const code = error instanceof Error ? (error as { code?: string }).code ?? "" : "";
    const infra = isInfraStorageFailure(message) || code === "storage/stalled";
    const auth = isAuthStorageFailure(message);
    const mayFallBack =
      options.inlineFallback === "all" || (options.inlineFallback === "infra" && infra && !auth);
    if (mayFallBack) {
      // Storage itself can't take the write right now — keep the contributor
      // unblocked with a bounded inline image. Callers can detect this via the
      // returned "data:" URL and surface it explicitly instead of hiding it.
      return fileToCompressedDataUrl(data.blob);
    }
    throw error;
  }
}

export async function uploadProjectCover(file: File, projectId: string) {
  return uploadImage(file, "project-covers", projectId, { inlineFallback: "all" });
}

/**
 * Module screenshots must always live in Storage — never inline. A data: URL
 * stored on a module would be serialized into every page that lists the
 * project (a ~124 KB inline cover already shipped once this way), so a
 * storage failure surfaces as an error the admin can retry.
 */
export async function uploadModuleImage(file: File, projectId: string) {
  return uploadImage(file, "project-covers", `${projectId}-modules`, { inlineFallback: "none" });
}

/** Same Storage folder + auth path as project covers (production rules already allow it). */
export async function uploadBlogCover(file: File, postId: string) {
  return uploadImage(file, "project-covers", postId, { inlineFallback: "all" });
}

/**
 * Community blog submissions — any signed-in user (submission-covers rules).
 * Validates + normalizes the image, reports real progress, and only falls back
 * to an inline image when Storage itself is unreachable — auth problems throw
 * real errors so the contributor can fix them instead of silently degrading.
 */
export function uploadSubmissionCover(
  file: File | Blob,
  submissionId: string,
  options: { onProgress?: UploadProgress; normalize?: boolean } = {},
) {
  return uploadImage(file, "submission-covers", submissionId, {
    inlineFallback: "infra",
    normalizeCover: options.normalize !== false,
    onProgress: options.onProgress,
  });
}
