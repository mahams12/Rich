"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminGate, AdminNav } from "@/app/admin/AdminBits";
import { useApp } from "@/components/providers/AppProvider";
import { Button, Field, Section, inputClass } from "@/components/ui/Button";
import { uid } from "@/lib/format";
import type { CategoryId, Project, ProjectModule } from "@/types";

type GallerySlots = [string, string, string, string];

function emptyGallery(existing?: Project): GallerySlots {
  const g = existing?.gallery ?? [];
  return [g[0] ?? existing?.cover ?? "", g[1] ?? "", g[2] ?? "", g[3] ?? ""];
}

function GalleryUpload({
  label,
  hint,
  value,
  uploading,
  disabled,
  onUpload,
  onRemove,
}: {
  label: string;
  hint?: string;
  value: string;
  uploading: boolean;
  disabled: boolean;
  onUpload: (file?: File) => void;
  onRemove: () => void;
}) {
  return (
    <Field label={label}>
      <input
        type="file"
        accept="image/*"
        className="block w-full text-sm"
        disabled={disabled}
        onChange={(e) => onUpload(e.target.files?.[0])}
      />
      <p className="mt-2 text-xs text-muted">
        {uploading ? "Uploading…" : hint ?? "Choose a photo from your device (max 5 MB)."}
      </p>
      {value ? (
        <div className="mt-3 space-y-2">
          <img src={value} alt="" className="h-32 w-full rounded-2xl bg-[#1a1410] object-contain" />
          <button type="button" className="text-xs text-rose-700" onClick={onRemove}>
            Remove photo
          </button>
        </div>
      ) : null}
    </Field>
  );
}

type ModuleDraft = ProjectModule & { uploading?: boolean };

export function ProjectForm({ existing }: { existing?: Project }) {
  const { upsertProject, deleteProject, toast } = useApp();
  const router = useRouter();
  const [gallery, setGallery] = useState<GallerySlots>(emptyGallery(existing));
  const [modules, setModules] = useState<ModuleDraft[]>(existing?.modules ?? []);
  const [uploadingSlot, setUploadingSlot] = useState<0 | 1 | 2 | 3 | null>(null);
  const [saving, setSaving] = useState(false);
  const projectId = existing?.id ?? uid("p");
  const uploading = uploadingSlot !== null || modules.some((item) => item.uploading);

  async function onFile(slot: 0 | 1 | 2 | 3, file?: File) {
    if (!file) return;
    setUploadingSlot(slot);
    try {
      const [{ uploadProjectCover }, { firebaseErrorMessage }] = await Promise.all([
        import("@/lib/firebase/storage"),
        import("@/lib/firebase/errors"),
      ]);
      const url = await uploadProjectCover(file, projectId);
      setGallery((current) => current.map((item, index) => (index === slot ? url : item)) as GallerySlots);
      toast("Photo uploaded");
    } catch (error) {
      const { firebaseErrorMessage } = await import("@/lib/firebase/errors");
      toast("Upload failed", firebaseErrorMessage(error));
    } finally {
      setUploadingSlot(null);
    }
  }

  function clearSlot(slot: 0 | 1 | 2 | 3) {
    setGallery((current) => current.map((item, index) => (index === slot ? "" : item)) as GallerySlots);
  }

  function setModule(index: number, patch: Partial<ModuleDraft>) {
    setModules((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  async function onModuleFile(index: number, file?: File) {
    if (!file) return;
    setModule(index, { uploading: true });
    try {
      const { uploadModuleImage } = await import("@/lib/firebase/storage");
      const url = await uploadModuleImage(file, projectId);
      setModule(index, { image: url, uploading: false });
      toast("Module image uploaded");
    } catch (error) {
      const { firebaseErrorMessage } = await import("@/lib/firebase/errors");
      setModule(index, { uploading: false });
      toast("Upload failed", firebaseErrorMessage(error));
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (uploading) {
      toast("Wait for upload", "A photo is still uploading.");
      return;
    }
    setSaving(true);
    const data = new FormData(e.currentTarget);
    const title = String(data.get("title"));
    const slug = existing?.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const cleanedGallery = gallery.map((item) => item.trim()).filter(Boolean);
    const cleanedModules: ProjectModule[] = modules
      .map(({ name, summary, image }) => ({ name: name.trim(), summary: summary.trim(), image: image?.trim() || undefined }))
      .filter((item) => item.name);
    const now = new Date().toISOString();
    const project: Project = {
      ...(existing ?? {
        id: projectId,
        rating: 5,
        reviewCount: 0,
        views: 0,
        favourites: 0,
        customizable: true,
        readyMade: true,
        trending: false,
        availability: "ready",
        included: ["Source / files", "Handover"],
        notIncluded: ["Third-party fees"],
        support: "Launch support",
        visual: { kind: "web", mood: "neon", height: "medium" as const },
      }),
      id: projectId,
      slug,
      title,
      tagline: String(data.get("tagline")),
      description: String(data.get("description")),
      category: String(data.get("category")) as CategoryId,
      subcategory: String(data.get("subcategory")),
      tags: String(data.get("tags")).split(",").map((item) => item.trim()).filter(Boolean),
      technologies: String(data.get("technologies")).split(",").map((item) => item.trim()).filter(Boolean),
      features: String(data.get("features")).split("\n").map((item) => item.trim()).filter(Boolean),
      customizationNotes: String(data.get("customizationNotes")),
      maxCustomizationWords: Number(data.get("maxCustomizationWords") || 100),
      price: Number(data.get("price")),
      currency: "USD",
      deliveryDays: Number(data.get("deliveryDays")),
      featured: Boolean(data.get("featured")),
      status: "published",
      createdAt: existing?.createdAt ?? now,
      publishedAt: now,
      cover: cleanedGallery[0] || "",
      gallery: cleanedGallery.length ? cleanedGallery : undefined,
      modules: cleanedModules.length ? cleanedModules : undefined,
    };
    upsertProject(project);
    setSaving(false);
    router.push("/admin/projects");
  }

  const labels = [
    "Image 1 — main preview (also portfolio card)",
    "Image 2 — optional thumbnail",
    "Image 3 — optional thumbnail",
    "Image 4 — optional thumbnail",
  ] as const;

  return (
    <Section className="max-w-3xl">
      <AdminGate>
        <AdminNav />
        <h1 className="display text-3xl">{existing ? "Edit listing" : "Create listing"}</h1>
        <form onSubmit={submit} className="glass mt-6 grid gap-4 rounded-[2rem] p-6">
          <Field label="Title"><input name="title" required defaultValue={existing?.title} className={inputClass} /></Field>
          <Field label="Tagline"><input name="tagline" required defaultValue={existing?.tagline} className={inputClass} /></Field>
          <Field label="Description"><textarea name="description" required defaultValue={existing?.description} className={`${inputClass} min-h-28`} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <select name="category" defaultValue={existing?.category} className={inputClass}>
                <option value="websites">Websites</option>
                <option value="mobile">Mobile</option>
                <option value="ecommerce">Ecommerce</option>
                <option value="ai">AI</option>
                <option value="uiux">UI/UX</option>
                <option value="creative">Creative</option>
                <option value="features">Features</option>
                <option value="academic">Academic</option>
              </select>
            </Field>
            <Field label="Subcategory"><input name="subcategory" required defaultValue={existing?.subcategory} className={inputClass} /></Field>
            <Field label="Price USD"><input name="price" type="number" min={50} required defaultValue={existing?.price} className={inputClass} /></Field>
            <Field label="Delivery days"><input name="deliveryDays" type="number" min={1} required defaultValue={existing?.deliveryDays} className={inputClass} /></Field>
            <Field label="Word limit"><input name="maxCustomizationWords" type="number" defaultValue={existing?.maxCustomizationWords ?? 100} className={inputClass} /></Field>
          </div>
          <div className="rounded-2xl border border-black/10 bg-white/40 p-4">
            <p className="text-sm font-semibold text-ink">Project photos</p>
            <p className="mt-1 text-xs text-muted">
              Upload 1 to 4 images. Image 1 is the large preview (and portfolio card). Images 2–4 appear as smaller thumbnails below — only uploaded ones are shown.
            </p>
            <div className="mt-4 grid gap-4">
              {labels.map((label, slot) => (
                <GalleryUpload
                  key={label}
                  label={label}
                  hint={slot === 0 ? "Required for a custom look — otherwise the default stock image is used." : "Optional."}
                  value={gallery[slot]}
                  uploading={uploadingSlot === slot}
                  disabled={uploading}
                  onUpload={(file) => onFile(slot as 0 | 1 | 2 | 3, file)}
                  onRemove={() => clearSlot(slot as 0 | 1 | 2 | 3)}
                />
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-black/10 bg-white/40 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">Modules inside this project</p>
                <p className="mt-1 text-xs text-muted">
                  The building blocks this project ships with — payment integration, auth, chat… Each gets a name, a one-line summary, and a screenshot. They render in a “Modules inside” section on the live page.
                </p>
              </div>
              <button
                type="button"
                className="shrink-0 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-black/[0.04]"
                onClick={() => setModules((current) => [...current, { name: "", summary: "" }])}
              >
                + Add module
              </button>
            </div>
            {modules.length ? (
              <div className="mt-4 grid gap-3">
                {modules.map((item, index) => (
                  <div key={index} className="rounded-xl border border-black/10 bg-white/60 p-3">
                    <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                      <input
                        aria-label="Module name"
                        placeholder="Module name — e.g. Payment integration"
                        value={item.name}
                        onChange={(e) => setModule(index, { name: e.target.value })}
                        className={inputClass}
                      />
                      <input
                        aria-label="Module summary"
                        placeholder="What it does in this project"
                        value={item.summary}
                        onChange={(e) => setModule(index, { summary: e.target.value })}
                        className={inputClass}
                      />
                      <button
                        type="button"
                        className="rounded-full border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                        onClick={() => setModules((current) => current.filter((_, i) => i !== index))}
                      >
                        Remove
                      </button>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      {item.image ? (
                        <img src={item.image} alt={item.name || "Module screenshot"} className="h-16 w-24 rounded-lg border border-black/10 object-cover" />
                      ) : (
                        <div className="flex h-16 w-24 items-center justify-center rounded-lg border border-dashed border-black/15 text-[10px] text-muted">
                          No image
                        </div>
                      )}
                      <div className="min-w-0">
                        <label className="text-xs font-semibold text-ink">
                          Screenshot
                          <span className="ml-1 font-normal text-muted">(JPG/PNG/WebP under 5 MB — optional)</span>
                        </label>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={item.uploading || uploading}
                          onChange={(e) => {
                            onModuleFile(index, e.target.files?.[0]);
                            e.target.value = "";
                          }}
                          className="mt-1 block text-xs text-muted file:mr-3 file:rounded-full file:border file:border-black/10 file:bg-white file:px-3 file:py-1 file:text-xs file:font-semibold file:text-ink"
                        />
                        {item.uploading ? <p className="mt-1 text-xs text-[#a14b30]">Uploading…</p> : null}
                      </div>
                      {item.image ? (
                        <button
                          type="button"
                          className="ml-auto rounded-full border border-black/10 px-3 py-1.5 text-xs text-muted transition hover:bg-black/[0.04]"
                          onClick={() => setModule(index, { image: undefined })}
                        >
                          Clear image
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-xs text-muted">No modules yet — add the capabilities this project ships with.</p>
            )}
          </div>
          <Field label="Tags (comma)"><input name="tags" defaultValue={existing?.tags.join(", ")} className={inputClass} /></Field>
          <Field label="Technologies (comma)"><input name="technologies" defaultValue={existing?.technologies.join(", ")} className={inputClass} /></Field>
          <Field label="Features (one per line)"><textarea name="features" defaultValue={existing?.features.join("\n")} className={`${inputClass} min-h-28`} /></Field>
          <Field label="Customization notes"><textarea name="customizationNotes" defaultValue={existing?.customizationNotes} className={`${inputClass} min-h-24`} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="featured" defaultChecked={existing?.featured} /> Featured</label>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={uploading || saving}>
              {uploading ? "Uploading…" : existing ? "Save changes" : "Publish listing"}
            </Button>
            {existing ? (
              <Button
                type="button"
                variant="ghost"
                className="text-rose-700"
                onClick={() => {
                  if (window.confirm(`Delete “${existing.title}”?`)) {
                    deleteProject(existing.id);
                    router.push("/admin/projects");
                  }
                }}
              >
                Delete listing
              </Button>
            ) : null}
            {existing ? (
              <Button type="button" variant="ghost" href={`/projects/${existing.slug}`}>
                Preview live page
              </Button>
            ) : null}
          </div>
        </form>
      </AdminGate>
    </Section>
  );
}
