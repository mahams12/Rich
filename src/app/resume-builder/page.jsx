import ResumeBuilder from "./ResumeBuilder";
import { site } from "@/data/site";

const pageTitle = "Free Resume Builder Online — 16 Professional CV Templates | NovexaHub Resume Studio";
const pageDescription =
  "Build a professional resume free with NovexaHub Resume Studio. 16 editable CV templates, live preview, PDF & Word resume import, LinkedIn CSV import, job-description keyword matching and clean PDF export — all private in your browser.";

export const metadata = {
  title: pageTitle,
  description: pageDescription,
  keywords: [
    "free resume builder",
    "online resume builder",
    "free CV maker",
    "professional CV templates",
    "resume templates free",
    "ATS-friendly resume",
    "resume keyword checker",
    "resume builder for fresh graduates",
    "resume keyword optimizer",
    "download resume as PDF",
    "import PDF resume",
    "import Word resume",
    "LinkedIn resume import",
    "private resume builder",
    "resume builder no sign up",
    "NovexaHub Resume Studio",
  ],
  alternates: { canonical: site.url + "/resume-builder" },
  openGraph: {
    type: "website",
    url: site.url + "/resume-builder",
    title: pageTitle,
    description: pageDescription,
    siteName: site.name,
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "NovexaHub Resume Studio",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      description:
        "A free online resume builder with 16 editable CV templates, local document import (PDF, DOCX, TXT, JSON, LinkedIn CSV), PDF export and job-description keyword matching. No sign-up required; resumes stay in the browser.",
      url: site.url + "/resume-builder",
      publisher: { "@type": "Organization", name: "NovexaHub", url: site.url },
      featureList: [
        "16 professional resume templates",
        "Live WYSIWYG editing with instant preview",
        "PDF, DOCX, TXT, JSON and LinkedIn CSV import",
        "Job-description keyword comparison",
        "Selectable-text PDF export",
        "Local-first private storage — no account needed",
      ],
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: site.url },
        { "@type": "ListItem", position: 2, name: "Resume Builder", item: site.url + "/resume-builder" },
      ],
    },
    {
      "@type": "HowTo",
      name: "How to build a professional resume with NovexaHub Resume Studio",
      description:
        "Create, tailor and export a professional resume for free — no sign-up required.",
      totalTime: "PT10M",
      step: [
        {
          "@type": "HowToStep",
          position: 1,
          name: "Start free or import an existing resume",
          text: "Open Resume Studio and start typing, or import a PDF, DOCX, TXT, JSON backup or LinkedIn CSV export. Your existing resume becomes editable in seconds.",
        },
        {
          "@type": "HowToStep",
          position: 2,
          name: "Shape it in a live preview",
          text: "Every field updates the document in real time. Switch between 16 professional templates, adjust accent colors, typography, spacing, photo and section order.",
        },
        {
          "@type": "HowToStep",
          position: 3,
          name: "Match the role, then export",
          text: "Paste a job description to compare keywords, refine your language, then export a clean, selectable-text PDF straight from your browser.",
        },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Is this resume builder really free?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes — completely. You can create, edit, switch templates and export a PDF without an account, a trial or a watermark. NovexaHub offers it as a free tool alongside its studio services.",
          },
        },
        {
          "@type": "Question",
          name: "Where is my resume data stored?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Only in your browser's local storage on this device. Nothing is sent to NovexaHub servers. To move between devices, use the editable JSON backup export, then import it elsewhere.",
          },
        },
        {
          "@type": "Question",
          name: "Can I import my existing resume?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. Upload a text-based PDF, DOCX or TXT file, a NovexaHub JSON backup, or LinkedIn's official CSV data export. The import is parsed locally and you review every detected field before it replaces anything.",
          },
        },
        {
          "@type": "Question",
          name: "Will the exported PDF work with ATS software?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "The PDF keeps real, selectable text in a clean reading order with standard section headings — the qualities applicant tracking systems rely on. No tool can guarantee a specific ATS score, but this structure is built to parse cleanly.",
          },
        },
        {
          "@type": "Question",
          name: "How does the keyword tool work?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Paste a job description and the studio extracts recurring skill and requirement terms, then compares them against your resume text. Everything runs in your browser — the job description is never uploaded.",
          },
        },
        {
          "@type": "Question",
          name: "Can I add a photo to my resume?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes — most templates support a profile photo with circle, rounded or square framing, placed in the header or sidebar. Photos are resized locally before they are stored.",
          },
        },
        {
          "@type": "Question",
          name: "Do I need an internet connection?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Once the page is loaded, the editor works offline. Import parsers for PDF and Word files load on demand from a CDN, so those two formats need a connection the first time you use them.",
          },
        },
        {
          "@type": "Question",
          name: "Can I keep more than one resume?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes — the workspace holds multiple resumes, each with its own template and design settings. Tailor a version per role and switch between them instantly.",
          },
        },
      ],
    },
  ],
};

export default function ResumeBuilderPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <ResumeBuilder />
    </>
  );
}
