import test from "node:test";
import assert from "node:assert/strict";

import {
  DATE_RANGE_RE,
  blankImportResume,
  extractDateRange,
  extractGithubProfileUrl,
  extractKeywords,
  extractSkillItems,
  importLinkedInRows,
  makeId,
  normalizeResumeLines,
  normalizeSectionHeading,
  parseCsv,
  parseTextIntoResume,
  pdfPageToLines,
  positionedToLines,
  ocrWordsToPositioned,
  resumePrintTitle,
  safeResume,
  splitOutsideParentheses,
  splitResumeSections,
  starterResume,
  validateResumeJson,
} from "../src/lib/resume/parser.js";

const US_RESUME = `Jordan Lee
Senior Software Engineer
jordan.lee@example.com | +1 555 010 2040 | Austin, TX
linkedin.com/in/jordanlee | github.com/jordanlee | jordanlee.dev

PROFESSIONAL SUMMARY
Senior software engineer with 8 years of experience building reliable web applications, distributed systems and developer tooling.

WORK EXPERIENCE
Senior Software Engineer | Northstar Labs
Jan 2021 - Present
Led a team of five engineers building a real-time collaboration platform.
Reduced API latency by 40% through query optimization and caching.

Software Engineer | Brightside Co
Jun 2017 - Dec 2020
Built customer-facing analytics dashboards used by 2M monthly users.
Maintained CI pipelines and release automation.

EDUCATION
BSc, Computer Science | Westlake University
2013 - 2017
Graduated with honors. Relevant coursework: distributed systems, databases.

PROJECTS
Campus Connect
github.com/jordanlee/campus-connect
Built a student community platform with searchable events and role-based access.

SKILLS
JavaScript, TypeScript, React, Node.js, PostgreSQL, GraphQL, AWS, Docker

CERTIFICATIONS
AWS Certified Solutions Architect
CKA: Certified Kubernetes Administrator

LANGUAGES
English — Native, Spanish — Conversational

INTERESTS
Open source, Trail running, Mentoring`;

const PK_RESUME = `Ahmed Raza
Flutter Developer
Lahore, Pakistan
ahmed.raza@example.com +92 300 1234567

PROFILE
Flutter developer building cross-platform mobile applications with Firebase backends and clean architecture.

EXPERIENCE
Flutter Developer | TechSolutions Pvt Ltd
Mar 2022 - Present
Developed and maintained production Flutter apps with 50k+ downloads.

EDUCATION
BS Computer Science
University of Engineering and Technology, Lahore
2017 - 2021

PROJECTS
SafeApp: Flutter secure messaging app with end-to-end encryption
Campus Events — React Native app for university event discovery
github.com/ahmedraza/campus-events
Also built: Invoice Generator, Prayer Times Widget (in development), Notes Sync

SOFTWARE & SKILLS
Flutter, Dart, Firebase, REST APIs, Provider, Git

LANGUAGES
English, Urdu

HOBBIES & INTERESTS
Cricket, Open source`;

test("parseTextIntoResume extracts a complete US-style resume", () => {
  const { resume, report } = parseTextIntoResume(US_RESUME, blankImportResume(null));
  assert.equal(report.valid, true);
  assert.equal(resume.profile.fullName, "Jordan Lee");
  assert.equal(resume.profile.headline, "Senior Software Engineer");
  assert.equal(resume.profile.email, "jordan.lee@example.com");
  assert.equal(resume.profile.phone, "+1 555 010 2040");
  assert.equal(resume.profile.linkedin, "linkedin.com/in/jordanlee");
  assert.equal(resume.profile.github, "https://github.com/jordanlee");
  assert.equal(resume.profile.website, "jordanlee.dev");
  assert.match(resume.profile.summary, /8 years of experience/);
  assert.equal(resume.experience.length, 2);
  assert.equal(resume.experience[0].role, "Senior Software Engineer");
  assert.equal(resume.experience[0].company, "Northstar Labs");
  assert.equal(resume.experience[0].start, "Jan 2021");
  assert.equal(resume.experience[0].end, "Present");
  assert.match(resume.experience[0].details, /real-time collaboration platform/);
  assert.equal(resume.experience[1].company, "Brightside Co");
  assert.equal(resume.education.length, 1);
  assert.match(resume.education[0].degree, /BSc/);
  assert.match(resume.education[0].school, /Westlake University/);
  assert.equal(resume.education[0].start, "2013");
  assert.equal(resume.education[0].end, "2017");
  assert.equal(resume.projects.length, 1);
  assert.equal(resume.projects[0].name, "Campus Connect");
  assert.match(resume.projects[0].link, /github\.com\/jordanlee\/campus-connect/);
  assert.ok(resume.skills.includes("TypeScript"));
  assert.ok(resume.skills.includes("GraphQL"));
  assert.equal(resume.certificates.length, 2);
  assert.match(resume.certificates[0].name, /AWS Certified/);
  assert.ok(resume.languages.some((l) => /English/.test(l)));
  assert.ok(resume.interests.includes("Trail running"));
});

test("parseTextIntoResume handles PK-style CVs with heading variants", () => {
  const { resume, report } = parseTextIntoResume(PK_RESUME, blankImportResume(null));
  assert.equal(report.valid, true);
  assert.equal(resume.profile.fullName, "Ahmed Raza");
  assert.equal(resume.profile.headline, "Flutter Developer");
  assert.equal(resume.profile.email, "ahmed.raza@example.com");
  assert.match(resume.profile.phone, /300 1234567/);
  assert.match(resume.profile.location, /Lahore, Pakistan/);
  assert.match(resume.profile.summary, /cross-platform mobile applications/);
  assert.equal(resume.experience.length, 1);
  assert.equal(resume.experience[0].role, "Flutter Developer");
  assert.equal(resume.experience[0].company, "TechSolutions Pvt Ltd");
  assert.equal(resume.education.length, 1);
  assert.match(resume.education[0].degree, /BS Computer Science/);
  assert.match(resume.education[0].school, /University of Engineering and Technology/);
  const projectNames = resume.projects.map((p) => p.name);
  assert.ok(projectNames.some((n) => /SafeApp/.test(n)));
  assert.ok(projectNames.some((n) => /Campus Events/.test(n)));
  assert.ok(projectNames.some((n) => /Invoice Generator/.test(n)));
  assert.ok(resume.projects.some((p) => /github\.com\/ahmedraza/.test(p.link)));
  assert.ok(resume.skills.includes("Flutter"));
  assert.ok(resume.skills.includes("Dart"));
  assert.ok(resume.languages.includes("English"));
  assert.ok(resume.interests.includes("Cricket"));
});

test("parseTextIntoResume parses inline 'Heading: content' sections", () => {
  const text = `Maria Silva
maria@example.com

Experience: Product Manager, Flowbase (2020 - Present)
Education: MBA, Lisbon School of Economics
Skills: Roadmapping, SQL, A/B testing`;
  const { resume, report } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(report.valid, true);
  assert.equal(resume.profile.fullName, "Maria Silva");
  assert.equal(resume.experience.length, 1);
  assert.match(resume.experience[0].role, /Product Manager/);
  assert.ok(resume.skills.includes("SQL"));
});

test("parseTextIntoResume does not leak work dates into education", () => {
  const text = `Sam Ode
sam@example.com

EXPERIENCE
Engineer | Acme
Jan 2020 - Dec 2022
Built things.

EDUCATION
BSc Physics | State University Jan 2020 - Dec 2022
Graduated.`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.education.length, 1);
  assert.equal(resume.education[0].start, "");
  assert.equal(resume.education[0].end, "");
});

test("parseTextIntoResume rejects garbage and short input", () => {
  const garbage = parseTextIntoResume("asdkfjh alskdjf zxcv", blankImportResume(null));
  assert.equal(garbage.report.valid, false);
  const empty = parseTextIntoResume("", blankImportResume(null));
  assert.equal(empty.report.valid, false);
  const nonsense = parseTextIntoResume("blah ".repeat(60), blankImportResume(null));
  assert.equal(nonsense.report.valid, false);
});

test("parseTextIntoResume keeps explicit Name: labels as the identity", () => {
  const text = `RESUME
Name: Priya Sharma
priya@example.com

EXPERIENCE
Data Analyst | Insights Ltd
2021 - Present
Analyzed data.`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.profile.fullName, "Priya Sharma");
});

test("dates embedded in a role line still split correctly", () => {
  const text = `Pat Kim
pat@example.com

EXPERIENCE
Backend Developer Feb 2019 - Aug 2021
CoreStack Inc
Shipped payment services.

SKILLS
Python, Django`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.experience.length, 1);
  assert.equal(resume.experience[0].start, "Feb 2019");
  assert.equal(resume.experience[0].end, "Aug 2021");
});

// ── Regression tests: bugs found in the image-PDF dataset audit ───────────

test("numeric YYYY-MM and MM/YYYY dates bound experience entries", () => {
  const text = `Glenn Young
glenn@example.com

EXPERIENCE
React Developer
BravDev
2017-04 - present
Built dashboards.

Junior Java Developer
ASPTech
2013-06 - 2016-07
Shipped services.`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.experience.length, 2);
  assert.equal(resume.experience[0].start, "2017-04");
  assert.equal(resume.experience[0].end, "present");
  assert.equal(resume.experience[1].start, "2013-06");
  assert.equal(resume.experience[1].end, "2016-07");
});

test("redacted 20xx dates parse and never leak into company names", () => {
  const text = `JESSE KENDALL
jkendall@example.com

EXPERIENCE
SENIOR ACCOUNTANT
ABC SERVICE AUTHORITY, College Park, MD
20xx - Present
Prepared statements.

EDUCATION
XYZ UNIVERSITY
Bachelor of Business Administration in Accounting (20xx)`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.experience[0].start, "20xx");
  assert.equal(resume.experience[0].end, "Present");
  assert.equal(resume.experience[0].location, "College Park, MD");
  assert.match(resume.education[0].degree, /Business Administration/);
});

test("trailing 'City, ST' splits off org names ending in on/in (Knewton, Amazon)", () => {
  const text = `John Doe
john@example.com

EXPERIENCE
Python Developer
Knewton
Pittsburgh, PA
April 2016 - September 2018
Built things.

Python Developer
Amazon
Seattle, WA
Jan 2010 - Mar 2016
Shipped things.`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.experience.length, 2);
  assert.equal(resume.experience[0].company, "Knewton");
  assert.equal(resume.experience[0].location, "Pittsburgh, PA");
  assert.equal(resume.experience[1].company, "Amazon");
  assert.equal(resume.experience[1].location, "Seattle, WA");
});

test("titles ending in function-word suffixes still bound entries (Director, Administrator)", () => {
  const text = `Amya Schulist
amya@example.com

EXPERIENCE
PATIENT ADVOCATE & OFFICE ADMINISTRATOR
New York, NY
09/2014 - present
Advocated for patients.

PATIENT ADVOCATE
Philadelphia, PA
07/2006 - 10/2011
Handled claims.`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.experience.length, 2);
  assert.match(resume.experience[0].role, /ADMINISTRATOR/);
  assert.equal(resume.experience[1].role, "PATIENT ADVOCATE");
  assert.equal(resume.experience[0].location, "New York, NY");
});

test("present-tense verb-led lines are never treated as employers", () => {
  const text = `Jane Doe
jane@example.com

EXPERIENCE
OFFICE ADMINISTRATOR
Acme Corp, New York, NY
Jan 2020 - Present
Schedules meetings and coordinates calendars.
Conducts onboarding for new hires.
Consistently reports to the operations director.
Perform other related duties as assigned.`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.experience.length, 1);
  assert.equal(resume.experience[0].company, "Acme Corp");
  assert.equal(resume.experience[0].location, "New York, NY");
  assert.match(resume.experience[0].details, /Schedules meetings/);
  assert.match(resume.experience[0].details, /Perform other related duties/);
});

test("sentence fragments and wrapped bullets cannot become company names", () => {
  const text = `Dev Rao
dev@example.com

EXPERIENCE
DATA ANALYST
Quantix is a leading global brand in analytics consulting.
Mumbai, India
Mar 2019 - Present
Analyzed trends.`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.experience[0].company, "");
  assert.match(resume.experience[0].details, /leading global brand/);
});

test("role-first lazy pipes route to experience, institution-first to education", () => {
  const text = `Harper Stewart
harper@example.com

EXPERIENCE
ENGLISH TEACHER / Pathways Primary School
Jacksonville, FL
2015 - Present
Taught English.

EDUCATION
University of Illinois, Chicago, IL / B.S. GENERAL EDUCATION
2011 - 2013`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.experience[0].company, "Pathways Primary School");
  assert.equal(resume.experience[0].role, "ENGLISH TEACHER");
  assert.match(resume.education[0].degree, /GENERAL EDUCATION|B\.S\./);
});

test("American dotted degrees (M.S., B.S.) bound education records and keep field", () => {
  const text = `John Gonzalez
john@example.com

EDUCATION
M.S., Computer Science
University of Chicago
Chicago, IL
2014 - 2016

B.S., Computer Science
University of Pittsburgh
Pittsburgh, PA
2010 - 2014`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.education.length, 2);
  assert.match(resume.education[0].degree, /M\.S\./);
  assert.match(resume.education[0].degree, /Computer Science/);
  assert.equal(resume.education[0].school, "University of Chicago");
  assert.equal(resume.education[1].school, "University of Pittsburgh");
});

test("institution-first education lines still capture the degree", () => {
  const text = `Lee Artist
lee@example.com

EDUCATION
FAIRFIELD UNIVERSITY
Master of Art degree in Art History, June 2003
Painted yearbook cover
Edited Campus Art Journal

YALE UNIVERSITY
Bachelor of Arts degree in Fine Arts, June 2001`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.education.length, 2);
  assert.match(resume.education[0].degree, /Master of Art/);
  assert.equal(resume.education[0].school, "FAIRFIELD UNIVERSITY");
  assert.match(resume.education[1].degree, /Bachelor of Arts/);
  assert.ok(!/Journal|yearbook/i.test(resume.education[0].degree));
});

test("company-first layout swaps role and organization", () => {
  const text = `Pat Kumar
pat@example.com

EXPERIENCE
Infosys Ltd
Senior QA Manager
Feb 2011 - Present
Led QA teams.`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.experience[0].company, "Infosys Ltd");
  assert.match(resume.experience[0].role, /Senior QA Manager/);
});

test("certification issuer lines attach to their credential", () => {
  const text = `Sam Lee
sam@example.com

CERTIFICATIONS
TEACHING ASSISTANT COURSE
Adult Education Centre Chicago, IL / 2017

CELTA
Cambridge CELTA Course Online / 2019`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.certificates.length, 2);
  assert.match(resume.certificates[0].name, /TEACHING ASSISTANT COURSE/);
  assert.match(resume.certificates[0].issuer + " " + resume.certificates[0].name, /Adult Education Centre/);
});

test("'as'-split roles strip leading prepositions from organizations", () => {
  const text = `Divika Pai
divika@example.com

EXPERIENCE
Working with Info System, Bangalore as Senior QA Manager
Feb'11 - Present
Tested software.`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.match(resume.experience[0].role, /Senior QA Manager/);
  assert.doesNotMatch(resume.experience[0].company, /^(with|at|in)\s/i);
});

test("skills split on 'Soft Skills'/'Hard Skills' group labels without prose", () => {
  const text = `Dev Kim
dev@example.com

SOFT SKILLS
Communication
Teamwork

TECHNICAL SKILLS
Python, Docker
We believe in continuous learning and growth mindsets.`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.ok(resume.skills.includes("Python"));
  assert.ok(resume.skills.includes("Docker"));
  assert.ok(!resume.skills.some((s) => /continuous learning/i.test(s)));
});

test("column-gap pipe inside a date range still parses (01/1997 | - 01/2006)", () => {
  const range = extractDateRange("Pa, PA * 01/1997 | - 01/2006");
  assert.equal(range.start, "01/1997");
  assert.equal(range.end, "01/2006");
});

test("asterisk-separated header contact lines still yield city and clean headline", () => {
  const text = `Amya Schulist
87371 Steuber Knolls, Detroit, MI * Phone: +1 (555) 129 9182
EXPERIENCE
PATIENT ADVOCATE
New York, NY
09/2014 - present
Advocated for patients.`;
  const { resume } = parseTextIntoResume(text, blankImportResume(null));
  assert.equal(resume.profile.location, "Detroit, MI");
  assert.equal(resume.profile.phone, "+1 (555) 129 9182");

  const text2 = `JESSE KENDALL
123 Elm Street * College Park, MD 20741
jkendall@notmail.com * Home: 301.555.5555
ACCOUNTING SUPERVISOR * SENIOR ACCOUNTANT
EXPERIENCE
SENIOR ACCOUNTANT
ABC SERVICE AUTHORITY
20xx - Present
Prepared statements.`;
  const r2 = parseTextIntoResume(text2, blankImportResume(null)).resume;
  assert.equal(r2.profile.headline, "ACCOUNTING SUPERVISOR");
  assert.equal(r2.profile.location, "College Park, MD");
});

// ── pdfPageToLines ───────────────────────────────────────────────────────

const item = (text, x, y, width = 60, height = 11) => ({
  str: text,
  transform: [height, 0, 0, height, x, y],
  width,
});

test("pdfPageToLines reconstructs rows and keeps column gaps as separators", () => {
  const items = [
    item("Jordan Lee", 50, 700, 120),
    item("jordan@x.com", 50, 680, 100),
    item("Austin, TX", 250, 680, 80),
    item("Experience", 50, 640, 90),
  ];
  const { lines, columnDetected } = pdfPageToLines(items, [], 612);
  assert.equal(columnDetected, false);
  assert.deepEqual(lines, ["Jordan Lee", "jordan@x.com | Austin, TX", "Experience"]);
});

test("pdfPageToLines detects two-column layout and hoists identity into the header", () => {
  const items = [
    // left column (skills rail)
    item("Skills", 40, 700, 50),
    item("JavaScript", 40, 680, 70),
    item("React", 40, 660, 40),
    item("Node.js", 40, 640, 50),
    // right column (main)
    item("Jordan Lee", 340, 700, 130),
    item("Experience", 340, 680, 80),
    item("Senior Dev", 340, 660, 80),
    item("Northstar Labs", 340, 640, 100),
  ];
  const { lines, columnDetected } = pdfPageToLines(items, [], 612);
  assert.equal(columnDetected, true);
  // The name at the top of the main column must land in the header preamble,
  // not inside the rail's last section.
  assert.equal(lines[0], "Jordan Lee");
  assert.ok(lines.includes("Skills"));
  assert.ok(lines.includes("Experience"));
});

test("pdfPageToLines attaches link annotation URLs to their labels", () => {
  const items = [
    item("Campus Connect", 50, 700, 110),
  ];
  const annotations = [{
    subtype: "Link",
    url: "https://github.com/jordanlee/campus-connect",
    rect: [48, 695, 165, 712],
  }];
  const { lines } = pdfPageToLines(items, annotations, 612);
  assert.equal(lines[0], "Campus Connect https://github.com/jordanlee/campus-connect");
});

test("pdfPageToLines places orphan link annotations as standalone lines", () => {
  const items = [item("Jordan Lee", 50, 700, 120)];
  const annotations = [{
    subtype: "Link",
    url: "https://jordanlee.dev",
    rect: [400, 690, 490, 705],
  }];
  const { lines } = pdfPageToLines(items, annotations, 612);
  assert.ok(lines.some((l) => l.includes("https://jordanlee.dev")));
});

// ── CSV / LinkedIn import ─────────────────────────────────────────────────

test("parseCsv handles quoting, CRLF, embedded newlines and BOM", () => {
  const csv = '﻿Name,Title,Notes\n"Doe, Jane","Senior ""Dev""","Line one\nLine two"\r\nJohn,Eng,\r\n';
  const rows = parseCsv(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].Name, "Doe, Jane");
  assert.equal(rows[0].Title, 'Senior "Dev"');
  assert.equal(rows[0].Notes, "Line one\nLine two");
  assert.equal(rows[1].Name, "John");
});

test("importLinkedInRows merges Profile, Positions, Education, Skills, Certifications", () => {
  const files = [
    { name: "Profile.csv", rows: parseCsv('First Name,Last Name,Headline,Summary,Geo Location,Websites\nJordan,Lee,Senior Engineer,Builder of things,Austin TX,"https://jordanlee.dev,https://github.com/jordanlee"') },
    { name: "Email Addresses.csv", rows: parseCsv("Email Address,Confirmed\njordan.lee@example.com,Yes") },
    { name: "Positions.csv", rows: parseCsv("Company Name,Title,Description,Location,Started On,Finished On\nNorthstar Labs,Senior Software Engineer,Led platform work,Austin,Jan 2021,\nBrightside Co,Software Engineer,Built dashboards,Remote,Jun 2017,Dec 2020") },
    { name: "Education.csv", rows: parseCsv("School Name,Degree Name,Field Of Study,Start Date,End Date,Notes\nWestlake University,BSc,Computer Science,2013,2017,Honors") },
    { name: "Skills.csv", rows: parseCsv("Name\nJavaScript\nReact\nJavaScript\nPostgreSQL") },
    { name: "Certifications.csv", rows: parseCsv("Name,Authority,Started On,Url\nAWS SAA,Amazon,2022,https://credly.example/aws") },
  ];
  const { resume, report } = importLinkedInRows(files, blankImportResume(null));
  assert.equal(report.valid, true);
  assert.equal(resume.profile.fullName, "Jordan Lee");
  assert.equal(resume.profile.headline, "Senior Engineer");
  assert.equal(resume.profile.email, "jordan.lee@example.com");
  assert.equal(resume.profile.location, "Austin TX");
  assert.equal(resume.profile.website, "https://jordanlee.dev");
  assert.equal(resume.profile.github, "https://github.com/jordanlee");
  assert.equal(resume.experience.length, 2);
  assert.equal(resume.experience[0].company, "Northstar Labs");
  assert.equal(resume.experience[0].end, "");
  assert.equal(resume.education.length, 1);
  assert.match(resume.education[0].degree, /BSc — Computer Science/);
  assert.deepEqual(resume.skills, ["JavaScript", "React", "PostgreSQL"]);
  assert.equal(resume.certificates.length, 1);
  assert.equal(resume.certificates[0].issuer, "Amazon");
  assert.ok(report.importedParts.includes("Positions"));
});

test("importLinkedInRows rejects unrecognized CSVs and too-empty selections", () => {
  assert.throws(() => importLinkedInRows([{ name: "random.csv", rows: parseCsv("a,b\n1,2") }], blankImportResume(null)), /not a recognized LinkedIn export/);
  assert.throws(() => importLinkedInRows([{ name: "Skills.csv", rows: parseCsv("Name\nJavaScript") }], blankImportResume(null)), /too little profile information/);
});

// ── JSON backup / model helpers ───────────────────────────────────────────

test("validateResumeJson round-trips an exported backup", () => {
  const base = blankImportResume(null);
  const original = starterResume("r1");
  original.title = "My resume";
  original.accent = "#123456";
  const { resume, report } = validateResumeJson(original, base);
  assert.equal(report.valid, true);
  assert.equal(resume.id, base.id);
  assert.equal(resume.profile.fullName, "Jordan Lee");
  assert.equal(resume.accent, "#123456");
  assert.equal(resume.experience.length, 1);
});

test("validateResumeJson unwraps {resume} envelopes and rejects non-resume JSON", () => {
  const base = blankImportResume(null);
  const { resume } = validateResumeJson({ resume: starterResume("x") }, base);
  assert.equal(resume.id, base.id);
  assert.throws(() => validateResumeJson({ foo: "bar" }, base), /not a NovexaHub resume backup/);
  assert.throws(() => validateResumeJson([1, 2, 3], base), /does not contain a resume object/);
  assert.throws(() => validateResumeJson({ profile: {} }, base), /too little resume information/);
});

test("safeResume remaps legacy templates and never backfills demo content", () => {
  const legacy = safeResume({ id: "a", template: "executive", skills: "not-an-array" });
  assert.equal(legacy.template, "folio");
  assert.deepEqual(legacy.skills, []);
  assert.equal(legacy.profile.fullName, "");
  assert.equal(safeResume({ id: "b", template: "nonsense" }).template, "vertical");
  assert.equal(safeResume(null), null);
});

test("blankImportResume carries a usable default section order", () => {
  const blank = blankImportResume(null);
  assert.ok(blank.sectionOrder.length >= 8);
  assert.ok(blank.sectionOrder.includes("experience"));
});

// ── Small utility functions ───────────────────────────────────────────────

test("extractKeywords ranks recurring non-stop terms", () => {
  const keywords = extractKeywords("React React React node node aws the and for with kubernetes kubernetes");
  assert.equal(keywords[0], "react");
  assert.ok(keywords.includes("kubernetes"));
  assert.ok(!keywords.includes("the"));
});

test("extractSkillItems splits categories without breaking parenthesized groups", () => {
  const skills = extractSkillItems([
    "Languages: JavaScript, TypeScript, Python",
    "Frameworks: React (Native, Next.js), Express",
    "PostgreSQL; Redis",
  ]);
  assert.ok(skills.includes("JavaScript"));
  assert.ok(skills.includes("React (Native, Next.js)"));
  assert.ok(skills.includes("Redis"));
});

test("splitOutsideParentheses respects nested groups", () => {
  assert.deepEqual(splitOutsideParentheses("a, b (x, y), c"), ["a", "b (x, y)", "c"]);
  assert.deepEqual(splitOutsideParentheses("one;two[three;four];five"), ["one", "two[three;four]", "five"]);
});

test("extractDateRange covers month-year, numeric and present forms", () => {
  assert.deepEqual(extractDateRange("Jan 2021 - Present"), { start: "Jan 2021", end: "Present", text: "Jan 2021 - Present" });
  assert.equal(extractDateRange("03/2019 to 04/2022").start, "03/2019");
  assert.equal(extractDateRange("2017 — 2021").end, "2021");
  assert.equal(DATE_RANGE_RE.test("June 2024 – Current"), true);
  assert.equal(extractDateRange("not a date"), null);
});

test("normalizeSectionHeading strips numbering, bullets and trailing separators", () => {
  assert.equal(normalizeSectionHeading("2. Work Experience:"), "Work Experience");
  assert.equal(normalizeSectionHeading("• Skills |"), "Skills");
  assert.equal(normalizeSectionHeading("EXPERIENCE -"), "EXPERIENCE");
});

test("splitResumeSections groups lines under detected headings", () => {
  const { sections } = splitResumeSections(normalizeResumeLines("Jane Doe\nEXPERIENCE\nDev at Acme\nSKILLS\nJS, React"));
  assert.deepEqual(sections.header, ["Jane Doe"]);
  assert.deepEqual(sections.experience, ["Dev at Acme"]);
  assert.deepEqual(sections.skills, ["JS, React"]);
});

test("extractGithubProfileUrl prefers real URLs and accepts handles", () => {
  assert.equal(extractGithubProfileUrl("see github.com/octocat here"), "https://github.com/octocat");
  assert.equal(extractGithubProfileUrl("GitHub: octocat"), "https://github.com/octocat");
  assert.equal(extractGithubProfileUrl("no github"), "");
});

test("resumePrintTitle produces filename-safe titles", () => {
  assert.equal(resumePrintTitle("Jordan Lee"), "Jordan_Lee_Resume");
  assert.equal(resumePrintTitle("  María-José D. "), "Mara-Jos_D_Resume");
  assert.equal(resumePrintTitle(""), "Resume_Resume");
});

test("makeId generates unique ids", () => {
  assert.notEqual(makeId(), makeId());
});

// ---- UI-validation regressions: failures observed driving real imports ----

test("domain-prefixed headings route to the right section", () => {
  const source = "JESSICA CLAIRE\nresumesample@example.com\nPROGRAMMING EXPERIENCE\n11/2020 to 02/2021 Python\nProsper IT Consulting - City, STATE\n• Built apps\nHR SKILLS\n• Onboarding | • Mediation\nLINKS\n• https://github.com/r3Claire";
  const r = parseTextIntoResume(source).resume;
  assert.equal(r.experience.length, 1);
  assert.equal(r.experience[0].company, "Prosper IT Consulting");
  assert.ok(r.skills.some((s) => /Onboarding|Mediation/.test(s)), "HR SKILLS cells should be skills");
  assert.equal(r.profile.github, "https://github.com/r3Claire", "LINKS content merges into header");
});

test("piped date + degree row splits into degree and grad date", () => {
  const source = "Jane Doe\nEDUCATION\n12/2019 | Bachelor of Science: Biology\nUtah Valley University - Orem, UT";
  const r = parseTextIntoResume(source).resume;
  assert.equal(r.education.length, 1);
  assert.equal(r.education[0].degree, "Bachelor of Science: Biology");
  assert.equal(r.education[0].end, "12/2019");
  assert.match(r.education[0].school, /Utah Valley University/);
});

test("template boilerplate titles are not imported as names", () => {
  const r = parseTextIntoResume("DATA SCIENCE RESUMES\nsample@example.com\nSUMMARY\nData things.").resume;
  assert.notEqual(r.profile.fullName, "DATA SCIENCE RESUMES");
});

test("lowercase skills bullets inside content do not start a skills section", () => {
  const source = "Jane Doe\nEXPERIENCE\nDev, Acme, 2020 - 2024\n• communication skills used daily\nSKILLS\n• Python";
  const r = parseTextIntoResume(source).resume;
  assert.equal(r.skills.length, 1);
  assert.equal(r.skills[0], "Python");
});

// ---- OCR pipeline + banded-layout tests (positioned-item level) ----

test("ocrWordsToPositioned maps canvas pixels to PDF user space", () => {
  const items = ocrWordsToPositioned(
    [{ text: "Hello", bbox: { x0: 100, y0: 200, x1: 300, y1: 240 }, confidence: 92 }],
    800,
    2
  );
  assert.equal(items.length, 1);
  assert.equal(items[0].text, "Hello");
  assert.equal(items[0].x, 50);
  assert.equal(items[0].width, 100);
  assert.equal(items[0].height, 20);
  assert.equal(items[0].y, 680); // pageHeight(800) - y1(240)/scale(2)
  assert.equal(items[0].conf, 92);
});

test("positionedToLines clusters words into reading-order lines", () => {
  const items = [
    { text: "JANE", x: 40, y: 780, width: 40, height: 12 },
    { text: "DOE", x: 85, y: 780, width: 30, height: 12 },
    { text: "jane@example.com", x: 40, y: 765, width: 120, height: 10 },
  ];
  const { lines } = positionedToLines(items, 600);
  assert.equal(lines[0], "JANE DOE");
  assert.equal(lines[1], "jane@example.com");
});

test("full-width heading rows split column bands instead of being split", () => {
  // Page: single-column header, then two independent columns on different
  // baselines, then a spanning heading row, then another column band.
  // The spanning row must stay whole and each band may split independently.
  const items = [];
  const add = (text, x, y, w = 60) => items.push({ text, x, y, width: w, height: 10 });
  add("JANE DOE", 40, 780, 80);
  add("jane@x.com", 40, 765, 100);
  // band 1: independent columns — right rows sit on different baselines
  for (let i = 0; i < 4; i += 1) add("L" + i, 40, 700 - i * 12);
  for (let i = 0; i < 4; i += 1) add("R" + i, 340, 694 - i * 12);
  // spanning heading row (one item crossing the column boundary)
  add("PROFESSIONAL EXPERIENCE", 40, 630, 500);
  // band 2: another independent column pair on offset baselines
  for (let i = 0; i < 3; i += 1) add("M" + i, 40, 610 - i * 12);
  for (let i = 0; i < 3; i += 1) add("N" + i, 340, 604 - i * 12);
  const { lines, columnDetected } = positionedToLines(items, 600);
  assert.ok(columnDetected);
  assert.ok(lines.includes("PROFESSIONAL EXPERIENCE"), "spanning heading must remain one line");
  assert.ok(lines.includes("L0"), "left column of band 1 read");
  assert.ok(lines.includes("R3"), "right column of band 1 read");
  assert.ok(lines.includes("M0") && lines.includes("N2"), "band 2 columns read");
});

test("interleaved two-cell rows stay as piped lines for lazy column routing", () => {
  // Skill-rail templates put a left cell and right cell on every baseline;
  // the parser's lazy | routing handles those better than hard column cuts.
  const items = [];
  const add = (text, x, y) => items.push({ text, x, y, width: 60, height: 10 });
  add("NAME", 40, 780);
  add("name@x.com", 40, 765);
  for (let i = 0; i < 4; i += 1) {
    add("skill" + i, 40, 700 - i * 12);
    add("job" + i, 340, 700 - i * 12);
  }
  const { lines } = positionedToLines(items, 600);
  assert.ok(lines.some((l) => l === "skill0 | job0"), "interleaved cells keep | separators");
});

// ---- Evidence trail + fuzzy heading + review-flag tests ----

test("report.evidence records source, method and confidence per field", () => {
  const { report } = parseTextIntoResume(
    "Jane Doe\njane@x.com\nEXPERIENCE\nDev, Acme, 2020 - 2024\nSKILLS\nPython",
    {},
    { pageTexts: ["Jane Doe jane@x.com EXPERIENCE Dev, Acme, 2020 - 2024 SKILLS Python"] }
  );
  assert.equal(report.evidence["profile.fullName"].value, "Jane Doe");
  assert.equal(report.evidence["profile.fullName"].method, "header-segment");
  assert.equal(report.evidence["profile.email"].page, 1);
  assert.ok(report.confidence > 0);
  assert.ok(Array.isArray(report.review));
});

test("fuzzy heading recovery catches OCR-mangled section names", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nWORK TSTORY\nDev, Acme, 2020 - 2024\n• Built things\nACCOMPTISEMENTS\nTop award"
  ).resume;
  assert.equal(r.experience.length, 1);
  assert.ok(r.achievements.some((a) => /Top award/.test(a)));
});

test("review flags undetected fields instead of guessing them", () => {
  const { report } = parseTextIntoResume("RESUME SAMPLE TEMPLATE\nSKILLS\nPython, Go");
  assert.ok(report.review.some((item) => item.field === "profile.fullName"));
});

test("OCR-spaced email is recovered by de-spaced matching", () => {
  const r = parseTextIntoResume("Jane Doe\nresumesample @ example.com\nSKILLS\nPython").resume;
  assert.equal(r.profile.email, "resumesample@example.com");
});

test("OCR icon-fragment lead tokens still claim their section heading", () => {
  const r = parseTextIntoResume(
    "Jane Doe\ni Employment History\nDev, Acme, 2020 - 2024\n[1] Technical Skills\nPython, Go"
  ).resume;
  assert.equal(r.experience.length, 1);
  assert.ok(r.skills.includes("Python"), "skills after icon-prefixed heading");
});

test("prose starting with a heading word does not claim that section", () => {
  // "experience in streamlining financial operations" is a sentence — only a
  // title-cased remainder after the heading prefix marks an embedded heading.
  const r = splitResumeSections([
    "Jane Doe",
    "PROFILE | Details",
    "A results-driven manager with 5 years of | jane@x.com",
    "experience in streamlining financial operations, optimizing budgets, | (555) 555-0100",
    "and improving cash flow. | Springfield, IL",
    "EXPERIENCE",
    "Manager | Acme Corp",
    "2020 - 2024",
  ]);
  assert.ok(r.sections.summary.some((l) => /streamlining/.test(l)), "prose stays in summary");
  assert.equal(r.sections.experience.filter((l) => /streamlining|budgets/.test(l)).length, 0);
  assert.ok(r.sections.experience.some((l) => /Acme/.test(l)));
});

test("an employer carrying its state is not mistaken for a place line", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nEXPERIENCE\nFinance and Administration Manager at First Horizon Bank, MS\nMar 2023 - Present\nManaged a $50M budget."
  ).resume;
  assert.equal(r.experience.length, 1);
  assert.match(r.experience[0].company, /First Horizon Bank/, "company keeps its name");
  assert.equal(r.experience[0].role, "Finance and Administration Manager");
});

test("degree, wrapped institution and dates merge into one education record", () => {
  // "at University of Mississippi, Oxford, MS" — the ", MS" tail is a state,
  // not "Master of Science"; the institution completes the open degree record.
  const r = parseTextIntoResume(
    "Jane Doe\nEDUCATION\n123 Magnolia Street, Jackson, MS\nMaster of Business Administration in Finance and Administration\nat University of Mississippi, Oxford, MS\nSep 2013 - May 2018\nRelevant Coursework: Financial Management, Corporate Finance,"
  ).resume;
  assert.equal(r.education.length, 1, "one record, not split at the institution line");
  assert.equal(r.education[0].degree, "Master of Business Administration in Finance and Administration");
  assert.equal(r.education[0].school, "University of Mississippi");
  assert.equal(r.education[0].location, "Oxford, MS");
  assert.equal(r.education[0].start, "Sep 2013");
  assert.equal(r.education[0].end, "May 2018");
});

test("languages extract to the Languages section with proficiency, never into skills", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nSKILLS\nProject Management, Excel, Team Leadership\nLANGUAGES\nEnglish — Native\nUrdu — Fluent\nFrench — Intermediate\nArabic (Basic)"
  ).resume;
  assert.ok(r.languages.some((l) => /English/.test(l) && /Native/.test(l)), "proficiency preserved");
  assert.ok(r.languages.some((l) => /Urdu/.test(l)));
  assert.ok(r.languages.some((l) => /French/.test(l)));
  assert.ok(r.languages.some((l) => /Arabic/.test(l)));
  assert.equal(r.skills.filter((s) => /english|urdu|french|arabic|native|fluent|intermediate|basic/i.test(s)).length, 0,
    "no language names or proficiency levels inside skills");
  assert.ok(r.skills.some((s) => /Project Management/.test(s)));
});

test("languages & proficiency / foreign languages / language skills heading variants all route", () => {
  const variants = ["Languages & Proficiency", "Foreign Languages", "Language Skills", "Spoken Languages", "Languages and Proficiency"];
  for (const heading of variants) {
    const r = parseTextIntoResume(`Jane Doe\nSKILLS\nExcel, SQL\n${heading}\nGerman — Fluent\nSpanish — Basic`).resume;
    assert.ok(r.languages.some((l) => /German/.test(l)), `${heading} routes to languages`);
    assert.ok(r.languages.some((l) => /Spanish/.test(l)), `${heading} routes to languages`);
    assert.equal(r.skills.filter((s) => /german|spanish/i.test(s)).length, 0, `${heading}: no languages in skills`);
  }
});

test("language entries listed under a skills heading are moved to Languages", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nSKILLS\nExcel, SQL, Python\nEnglish\nUrdu - Fluent\nHindi (Native)"
  ).resume;
  assert.ok(r.skills.some((s) => /Python/.test(s)), "technical skills stay");
  assert.equal(r.skills.filter((s) => /english|urdu|hindi/i.test(s)).length, 0, "languages removed from skills");
  assert.ok(r.languages.some((l) => /English/.test(l)), "English recovered");
  assert.ok(r.languages.some((l) => /Urdu/.test(l) && /Fluent/.test(l)), "Urdu recovered with proficiency");
  assert.ok(r.languages.some((l) => /Hindi/.test(l)));
});

test("technical skills are not classified as languages", () => {
  const skills = extractSkillItems(["Python, Java, C++, JavaScript", "Languages: Ruby, Go, Rust", "English Premier support"]);
  assert.ok(skills.some((s) => /Python/.test(s)));
  assert.ok(skills.some((s) => /Ruby/.test(s)), "'Languages:' prefix still yields programming skills");
  assert.ok(skills.some((s) => /Go|Rust/.test(s)));
  // "English Premier support" is not a bare language entry — it stays a skill cell.
  assert.ok(skills.some((s) => /English Premier/.test(s)));
});

test("OCR-garbled degree words still split education records", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nEDUCATION\nMaster of Science | Electrical Engineering | 2015\nCarnegie Mellon University, Pittsburgh, PA\nBz _helor of Science | Computer Science | 2011\nAmravati University, Shegaon, Maharashtra"
  ).resume;
  assert.equal(r.education.length, 2, "two records — garbled degree still anchors a new entry");
  assert.ok(r.education[0].school && /Carnegie Mellon/.test(r.education[0].school));
  assert.ok(r.education[1].school && /Amravati/.test(r.education[1].school));
  assert.ok(r.education[1].degree && /Bachelor of Science/.test(r.education[1].degree), "mangled degree normalized");
  assert.equal(r.education[0].end, "2015");
  assert.equal(r.education[1].end, "2011");
});

test("wrapped section heading does not steal the school's line", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nEDUCATION AND | Master of Technology | Software Engineering | 2016\nTRAINING | BITS PILLANI, bangalore\nBachelor of Science | Electronics | 2012\nCalicut University, Kerala"
  ).resume;
  assert.equal(r.education.length, 2);
  assert.ok(/BITS PILLANI/.test(r.education[0].school || ""), "TRAINING-prefixed school lands on the record");
  assert.ok(/Calicut/.test(r.education[1].school || ""));
  assert.equal(r.education[0].end, "2016");
  assert.equal(r.education[1].end, "2012");
});

test("wrapped employer names rejoin across lines", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nWORK EXPERIENCE\nAssistant Finance Manager at Southern\nBancorp, MS\nSep 2018 - Feb 2023"
  ).resume;
  assert.ok(r.experience.length >= 1);
  assert.ok(/Southern Bancorp/.test(r.experience[0].company || ""), "org tail rejoins: " + r.experience[0].company);
  assert.equal(r.experience[0].start, "Sep 2018");
});

test("org line carrying a trailing date range splits into org + dates", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nEXPERIENCE\nHRBP - North\nZydus Wellness Ltd Sep 2019 - Present"
  ).resume;
  assert.ok(r.experience.length >= 1);
  assert.ok(/Zydus Wellness/.test(r.experience[0].company || ""), "real employer wins over the weak role cell");
  assert.equal(r.experience[0].end, "Present");
});

test("certification lines inside an education section move to certificates", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nEDUCATION\nBachelor of Science | Electronics | 2012\nCalicut University, Kerala\nOngoing Certification in Networking Fundamentals"
  ).resume;
  assert.equal(r.education.length, 1, "cert row is not a degree record");
  assert.ok(r.certificates.some((c) => /Networking/.test(c.name || c)), "cert row lands in certificates");
});

test("a bare 'See Above' employer resolves to the previous company", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nWORK EXPERIENCE\nStore Manager\nAuto Plus Pep Boys\nMay 2014 - Aug 2015\nLead Cashier\nSee Above\nAug 2006 - Jun 2008"
  ).resume;
  const see = r.experience.find((e) => /Lead Cashier/.test(e.role));
  assert.ok(see, "second record exists");
  assert.ok(/Auto Plus/.test(see.company || ""), "See Above inherits the previous employer");
});

test("skills-rail tool names do not become job records", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nEXPERIENCE\nMechanical Engineer | Acme Corp\n2007 - 2010\nEngineering Product Data | Management Software (EPDMS)\n2010 - 2013"
  ).resume;
  assert.ok(!r.experience.some((e) => /\([A-Za-z.]{2,}\)\s*$/.test(e.company || "")),
    "an acronym-tailed tool name never lands in the company slot");
  assert.ok(!r.experience.some((e) => /EPDMS/.test(e.company || "")), "tool names are not employment records");
});

/* ------------------------------------------------------------------ */
/* Import→export data-integrity regressions (spaced text, parens,      */
/* work modes, skill labels, project pipes, wrapped bullets, GPA).     */
/* ------------------------------------------------------------------ */

test("parenthesized role qualifiers never split title from organization", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nWORK EXPERIENCE\nFull Stack Developer (Project - Based) | Rathisoft Innovation | Sep 2025 – Jan 2026 • Lahore, Pakistan\n• Delivered client website"
  ).resume;
  assert.equal(r.experience.length, 1);
  assert.equal(r.experience[0].role, "Full Stack Developer (Project-Based)");
  assert.equal(r.experience[0].company, "Rathisoft Innovation");
  assert.equal(r.experience[0].location, "Lahore, Pakistan");
});

test("work-mode cells land in location, not in the bullet details", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nWORK EXPERIENCE\nSoftware Engineer | Acme Corp | Apr 2026 – Jul 2026 • Hybrid\n• Built things\nConsultant | Beta LLC | 2023 – 2025\nRemote\n• Advised teams"
  ).resume;
  assert.equal(r.experience[0].location, "Hybrid");
  assert.ok(!/Hybrid/i.test(r.experience[0].details || ""), "mode is not a bullet");
  assert.equal(r.experience[1].location, "Remote");
  assert.ok(!/Remote/i.test(r.experience[1].details || ""), "bare mode line is not a bullet");
});

test("OCR-style spaced hyphens, split years and letter fragments normalize", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nWORK EXPERIENCE\nDeveloper | Acme | 20 18 – 202 0\n• Built and shipped end - to - end systems\n• Collaborated with cross - functional teams"
  ).resume;
  assert.equal(r.experience[0].start, "2018");
  assert.equal(r.experience[0].end, "2020");
  assert.ok(/end-to-end/.test(r.experience[0].details || ""), "spaced hyphens rejoin");
  assert.ok(/cross-functional/.test(r.experience[0].details || ""), "hyphen chains rejoin");
});

test("stray spacing before commas and periods is repaired", () => {
  const lines = normalizeResumeLines("translate feedback into requirements .\ncontent sharing , feeds");
  assert.ok(lines[0].endsWith("requirements."), "period re-attaches");
  assert.ok(/sharing,/.test(lines[1]), "comma re-attaches");
});

test("education entries split degree from school incl. plural institutions", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nEDUCATION\nIntermediate Pre Engineering — Concordia Colleges | 202 0 – 20 22\nBS, Software Engineering — The University of Lahore | 2022 – 2026"
  ).resume;
  const inter = r.education.find((e) => /Intermediate/.test(e.degree || ""));
  assert.ok(inter, "intermediate record exists");
  assert.equal(inter.school, "Concordia Colleges");
  assert.equal(inter.start, "2020");
  assert.equal(inter.end, "2022");
  const bs = r.education.find((e) => /Software Engineering/.test(e.degree || ""));
  assert.ok(bs && /University of Lahore/.test(bs.school || ""), "BS keeps its school");
});

test("education preserves GPA and multi-line details", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nEDUCATION\nB.S. Computer Science — Massachusetts Institute of Technology | 2018 – 2022 | GPA: 3.8/4.0\n• Dean's List 2020\nM.S. Data Science — Stanford University, Stanford, CA | Sep 2022 – Jun 2024"
  ).resume;
  const bs = r.education.find((e) => /B\.S\./.test(e.degree || ""));
  assert.ok(/GPA: 3\.8\/4\.0/.test(bs.details || ""), "GPA lands in details");
  assert.ok(/Dean/.test(bs.details || ""), "sub-line joins the same record");
  const ms = r.education.find((e) => /M\.S\./.test(e.degree || ""));
  assert.equal(ms.location, "Stanford, CA");
  assert.equal(ms.end, "Jun 2024");
});

test("pipe-merged project rows keep name, stack, link and dates together", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nPROJECTS\nPortfolio Site — React, TypeScript | github.com/jane/portfolio | 2023\n• Personal site with blog engine\nData Pipeline Tool — Python, Airflow — https://pipeline.example.com\n• ETL workflows for analytics"
  ).resume;
  assert.equal(r.projects.length, 2, "no orphan cells become projects");
  assert.equal(r.projects[0].name, "Portfolio Site");
  assert.equal(r.projects[0].role, "React, TypeScript");
  assert.equal(r.projects[0].link, "github.com/jane/portfolio");
  assert.ok(/blog engine/.test(r.projects[0].details || ""), "bullet joins its project");
  assert.equal(r.projects[1].link, "https://pipeline.example.com");
  assert.ok(/ETL workflows/.test(r.projects[1].details || ""));
});

test("a 'Portfolio' word inside a project name is not claimed as a heading", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nPROJECTS\nPortfolio Site — React\n• Built it\nSecond Project — Vue"
  ).resume;
  assert.equal(r.projects[0].name, "Portfolio Site", "leading section word stays in the name");
  assert.equal(r.projects[1].name, "Second Project");
});

test("Languages: label inside a skills section does not hijack the section", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nTECHNICAL SKILLS\nLanguages: JavaScript, TypeScript, Python\nFrontend & Mobile: React.js, Flutter\nBackend: Node.js, Express.js\nSKILLS\nTeamwork, Communication"
  ).resume;
  assert.ok(r.skills.includes("JavaScript"), "programming languages stay skills");
  assert.ok(r.skills.includes("Flutter"), "compound &-labels strip");
  assert.ok(r.skills.includes("Express.js"));
  assert.ok(r.skills.includes("Teamwork"), "second skills section still merges");
  assert.deepEqual(r.languages, [], "no human languages invented");
});

test("real language lists still extract to languages, never to skills", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nLANGUAGES\nEnglish — Fluent, Urdu — Native\nSKILLS\nJavaScript, Python"
  ).resume;
  assert.ok(r.languages.some((l) => /English/.test(l)));
  assert.ok(!r.skills.some((s) => /^(English|Urdu)/.test(s)), "languages stay out of skills");
});

test("spaced hyphens inside profile URLs are repaired", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nLahore, Pakistan | jane@example.com | linkedin.com/in/jane - marie - doe |\nhttps://github.com/jane - doe"
  ).resume;
  assert.equal(r.profile.linkedin, "linkedin.com/in/jane-marie-doe");
  assert.equal(r.profile.github, "https://github.com/jane-doe");
});

test("multi-column pipe rows route cells to the right sections", () => {
  const r = parseTextIntoResume(
    "Jane Doe\njane@example.com\nEDUCATION | SKILLS\nBS — Westlake University | JavaScript, React\n2018 – 2022 | Python, Django"
  ).resume;
  assert.ok(r.education.some((e) => /Westlake/.test(e.school || "") || /Westlake/.test(e.degree || "")), "left column lands in education");
  assert.ok(r.skills.includes("JavaScript") || r.skills.some((s) => /React/.test(s)), "right column lands in skills");
});

test("adjacent title/company/date cells keep association across entries", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nWORK EXPERIENCE\nSenior Engineer | Acme Corp | Jan 2020 – Present\n• Led platform work\nJunior Engineer | Beta Inc | Jun 2017 – Dec 2019 • Austin, TX\n• Shipped features"
  ).resume;
  assert.equal(r.experience.length, 2);
  assert.deepEqual(
    r.experience.map((e) => [e.role, e.company]),
    [["Senior Engineer", "Acme Corp"], ["Junior Engineer", "Beta Inc"]],
    "titles and companies never cross-bind"
  );
  assert.equal(r.experience[1].location, "Austin, TX");
});

test("wrapped bullets rejoin inside a record instead of spawning entries", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nWORK EXPERIENCE\nEngineer | Acme | 2020 – 2022\n• Built and shipped scalable web applications covering both frontend and\nbackend layers.\n• Second bullet stays separate."
  ).resume;
  assert.equal(r.experience.length, 1);
  assert.ok(/frontend and backend layers/.test(r.experience[0].details || ""), "wrapped bullet merges");
  assert.ok(/Second bullet/.test(r.experience[0].details || ""));
});

test("multi-page extraction artifacts (form feeds, page numbers) are dropped", () => {
  const r = parseTextIntoResume(
    "Jane Doe\njane@example.com\nWORK EXPERIENCE\nEngineer | Acme | 2020 – 2022\n• First bullet\n\f2\nPage 2 of 3\n• Continued bullet"
  ).resume;
  assert.equal(r.experience.length, 1);
  assert.ok(/Continued bullet/.test(r.experience[0].details || ""), "content after page break survives");
  assert.ok(!/Page 2/.test(r.experience[0].details || ""), "page furniture is gone");
});

test("import → edit → re-sanitize keeps every field association intact", () => {
  const parsed = parseTextIntoResume(
    "Jane Doe\nWORK EXPERIENCE\nEngineer | Acme | 2020 – 2022 • Hybrid\n• Built systems\nEDUCATION\nBS — Westlake University | 2016 – 2020\nPROJECTS\nSite — React | github.com/jane/site"
  ).resume;
  // Simulate an editor change, then run the same sanitize path save uses.
  parsed.experience[0].details = "Rewritten bullet by the user";
  parsed.projects[0].name = "Edited Site Name";
  const restored = safeResume(JSON.parse(JSON.stringify(parsed)));
  assert.equal(restored.experience[0].company, "Acme");
  assert.equal(restored.experience[0].location, "Hybrid");
  assert.equal(restored.experience[0].details, "Rewritten bullet by the user");
  assert.equal(restored.projects[0].name, "Edited Site Name");
  assert.equal(restored.education[0].school, "Westlake University");
});

test("letter-spaced section headings are detected (browser-printed PDFs)", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nE X P E R I E N C E\nEngineer | Acme Corp | 2020 – 2022\n• Built systems\nP R O J E C T S\nSite — React\nS K I L L S\nPython, Go"
  ).resume;
  assert.equal(r.experience.length, 1, "letter-spaced EXPERIENCE opens its section");
  assert.equal(r.experience[0].company, "Acme Corp");
  assert.equal(r.projects[0]?.name, "Site");
  assert.ok(r.skills.includes("Python"), "letter-spaced SKILLS routes skill rows");
});

test("browser print chrome lines are filtered out", () => {
  const r = parseTextIntoResume(
    "11/24/26, 8:36 PM | File_Resume\nJane Doe\nWORK EXPERIENCE\nEngineer | Acme Corp | 2020 – 2022\nlocalhost:3000/resume-builder | 1/2"
  ).resume;
  assert.equal(r.experience.length, 1);
  assert.equal(r.experience[0].company, "Acme Corp");
  assert.ok(!/localhost|8:36/.test(r.experience[0].details || ""), "no print chrome in details");
});

test("an injected URL before its anchor reattaches to the anchor text", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nWORK EXPERIENCE\nEngineer | Acme Corp | 2020 – 2022\n• Shipped https://apps.example.com/ship ToolX to production users"
  ).resume;
  assert.ok(/ToolX \(https:\/\/apps\.example\.com\/ship\)/.test(r.experience[0].details || ""),
    "URL stays bound to the entity it labelled");
});

test("spaced-hyphen prefix roles with injected URL join into one record", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nWORK EXPERIENCE\nCo - Founder | https://acme.example.com/ Acme , Springfield Jan 2025 – Present\n• Built the platform"
  ).resume;
  assert.equal(r.experience.length, 1, "Co - Founder is one role, not split records");
  assert.equal(r.experience[0].role, "Co-Founder");
  assert.ok(/Acme/.test(r.experience[0].company), "company keeps its URL association");
  assert.equal(r.experience[0].location, "Springfield");
  assert.equal(r.experience[0].start, "Jan 2025");
});

test("compound 'EDUCATION & CERTIFICATIONS' heading splits education and certs", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nEDUCATION & CERTIFICATIONS\nBSc Computer Science | State University | GPA 3.9/4.0 Sep 2018 – Jun 2022\nCertifications: Cloud Basics · Data Analytics (Advanced)"
  ).resume;
  assert.equal(r.education.length, 1, "compound heading still opens education");
  assert.equal(r.education[0].school, "State University");
  assert.equal(r.education[0].start, "Sep 2018");
  assert.ok(/GPA 3\.9/.test(r.education[0].details || ""), "GPA preserved in details, not merged into dates");
  assert.equal(r.certificates.length, 2, "mid-dot separated certs are two records");
  assert.equal(r.certificates[0].name, "Cloud Basics");
  assert.equal(r.certificates[1].name, "Data Analytics (Advanced)", "level paren stays in the name");
});

test("a dated institution line completes a degree-only education record", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nEDUCATION\nBSc Computer Science | State University | GPA 3.9/4.0 Sep 2018 – Jun 2022\nIntermediate | Central College Sep 2014 – Jun 2016"
  ).resume;
  assert.equal(r.education.length, 2, "degree and dated school stay one record each");
  assert.equal(r.education[1].degree, "Intermediate");
  assert.equal(r.education[1].school, "Central College");
  assert.equal(r.education[1].start, "Sep 2014");
  assert.equal(r.education[1].end, "Jun 2016");
});

test("a contribution block yields separate project records with their own links", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nPROJECTS\nMain Project — React\nAlso contributed to\nProj One https://one.example.com (Live): first description.\nProj Two https://two.example.com: second description."
  ).resume;
  const names = r.projects.map((p) => p.name);
  assert.ok(names.includes("Proj One") && names.includes("Proj Two"), "each contribution is its own record");
  const one = r.projects.find((p) => p.name === "Proj One");
  const two = r.projects.find((p) => p.name === "Proj Two");
  assert.ok(one.link.includes("one.example.com"), "links stay with their own project");
  assert.ok(two.link.includes("two.example.com"));
  assert.ok(/first description/.test(one.details || ""));
  assert.ok(/second description/.test(two.details || ""));
});

test("(url Label) parens go to link and never leak label text into the name", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nPROJECTS\nDataViz, charting tool ( https://viz.example.com GitHub ) | D3, Canvas\nRenders interactive charts."
  ).resume;
  assert.equal(r.projects[0].name, "DataViz");
  assert.ok(/viz\.example\.com/.test(r.projects[0].link || ""));
  assert.ok(!/GitHub/.test(r.projects[0].name + (r.projects[0].role || "")), "anchor label is chrome, not name text");
});

test("space-joined skill rows split but keep multi-word products whole", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nSKILLS\nReact Next Vue Angular Google Play Console App Store Connect CI/CD Docker\nPython SQL Redis"
  ).resume;
  assert.ok(r.skills.includes("React") && r.skills.includes("Angular"), "single-word tools split");
  assert.ok(r.skills.includes("Google Play Console"), "multi-word product survives as one skill");
  assert.ok(r.skills.includes("App Store Connect"));
  assert.ok(r.skills.includes("CI/CD"));
  assert.ok(r.skills.includes("Python") && r.skills.includes("Redis"), "short all-shaped rows split too");
});

test("a paren qualifier in a skills row attaches to its tool", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nSKILLS\nReact Node Firebase (Auth, Firestore, Cloud Functions) MongoDB"
  ).resume;
  assert.ok(r.skills.some((s) => /Firebase \(Auth, Firestore/.test(s)), "paren stays with Firebase");
  assert.ok(!r.skills.some((s) => /^\(Auth/.test(s)), "no orphan paren skill");
});

test("a wrapped line ending in a spaced hyphen rebinds its compound", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nWORK EXPERIENCE\nEngineer | Acme Corp | 2020 – 2022\n• Ship features with pre -\nrelease checks and live status"
  ).resume;
  assert.ok(/pre-release checks/.test(r.experience[0].details || ""), "wrap mid-compound rejoins");
});

test("camelCase repair joins split products but never real word pairs", () => {
  const norm = normalizeResumeLines(
    "Used TensorF low models\nSaaS that publishes daily\nLinkedIn is referenced here"
  );
  assert.ok(/TensorFlow/.test(norm[0]), "mid-word split rejoins");
  assert.ok(/SaaS that/.test(norm[1]), "real word pair stays apart");
  assert.ok(/LinkedIn is/.test(norm[2]), "camelCase word + 'is' stays apart");
});

test("an education metric line is never carried into the next record", () => {
  const r = parseTextIntoResume(
    "Jane Doe\nEDUCATION\nBSc Computer Science\nState University\nGPA 3.9/4.0 Sep 2018 – Jun 2022\nIntermediate\nCentral College Sep 2014 – Jun 2016"
  ).resume;
  assert.equal(r.education.length, 2);
  assert.equal(r.education[0].degree, "BSc Computer Science");
  assert.ok(/GPA/.test(r.education[0].details || ""), "GPA stays with its own record");
  assert.equal(r.education[1].degree, "Intermediate");
  assert.equal(r.education[1].school, "Central College");
  assert.ok(!/GPA/.test(JSON.stringify(r.education[1])), "GPA never bleeds into the next record");
});
