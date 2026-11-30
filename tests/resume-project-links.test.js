import test from "node:test";
import assert from "node:assert/strict";

import { parseTextIntoResume } from "../src/lib/resume/parser.js";

// Regression coverage for the multi-link project model: imported projects
// carry links[] ({url, label}) plus the legacy " | "-joined `link` mirror.
const projects = (text) => parseTextIntoResume("Jane Doe\n" + text).resume.projects;

test("a multi-URL project line keeps every link in source order", () => {
  const p = projects(
    "PROJECTS\nSafeApp\nFlutter secure messaging app.\nhttps://play.google.com/store/apps/details?id=com.jane.safe https://github.com/jane/safeapp GitHub"
  );
  assert.equal(p.length, 1);
  assert.equal(p[0].name, "SafeApp");
  assert.deepEqual(
    p[0].links.map((l) => l.url),
    ["https://play.google.com/store/apps/details?id=com.jane.safe", "https://github.com/jane/safeapp"]
  );
  assert.equal(p[0].links[0].label, "Google Play Store", "unlabeled URL auto-labels");
  assert.equal(p[0].links[1].label, "GitHub", "trailing anchor words label their own URL");
  assert.equal(
    p[0].link,
    "https://play.google.com/store/apps/details?id=com.jane.safe | https://github.com/jane/safeapp",
    "legacy link mirror preserved"
  );
  assert.match(p[0].details, /Flutter secure messaging/);
});

test("label capture works in every ordering: ( url Label ), Label url, url Label", () => {
  const p = projects(
    "PROJECTS\nAlpha — https://alpha.app ( Live Demo )\nBeta — GitHub https://github.com/jane/beta\nGamma — https://gamma.app Docs"
  );
  assert.equal(p.length, 3);
  assert.equal(p[0].links[0].label, "Live Demo");
  assert.equal(p[1].links[0].label, "GitHub");
  assert.equal(p[1].name, "Beta", "lead label is not part of the name");
  assert.equal(p[2].links[0].label, "Docs");
});

test("URLs appearing before the project title attach forward", () => {
  const p = projects(
    "PROJECTS\nhttps://github.com/jane/todo https://todo.jane.dev\nTaskMaster — React todo app with offline sync"
  );
  assert.equal(p.length, 1, "URL row is not an orphan project");
  assert.equal(p[0].name, "TaskMaster");
  assert.deepEqual(
    p[0].links.map((l) => l.url),
    ["https://github.com/jane/todo", "https://todo.jane.dev"]
  );
});

test("a URL line after a project attaches backward to it", () => {
  const p = projects("PROJECTS\nSolid App — React\nhttps://orphan.example.com/demo");
  assert.equal(p.length, 1);
  assert.equal(p[0].links[0].url, "https://orphan.example.com/demo");
});

test("a URL line with no project at all becomes a hostname-named record", () => {
  const p = projects("PROJECTS\nhttps://orphan.example.com/demo");
  const orphan = p.find((x) => x.name === "orphan.example.com");
  assert.ok(orphan, "unattached URLs are not lost");
  assert.equal(orphan.links[0].url, "https://orphan.example.com/demo");
});

test("wrapped URLs rejoin across line breaks", () => {
  const p = projects(
    "PROJECTS\nRepoViz — https://github.com/jane/really-\nlong-repository-name\nGit history visualizer"
  );
  assert.equal(p[0].links[0].url, "https://github.com/jane/really-long-repository-name");
  assert.equal(p[0].links[0].label, "GitHub Repository");
});

test("pipe-separated name/stack/link/date rows stay together", () => {
  const p = projects(
    "PROJECTS\nPostFlow — Node.js, Express, MongoDB | https://postflow.app | 2023\nSocial scheduling tool for creators."
  );
  assert.equal(p.length, 1);
  assert.equal(p[0].name, "PostFlow");
  assert.equal(p[0].role, "Node.js, Express, MongoDB");
  assert.equal(p[0].links[0].url, "https://postflow.app");
  assert.match(p[0].details, /2023/);
  assert.match(p[0].details, /Social scheduling/);
});

test("a Name: description line carrying a URL keeps the whole record", () => {
  const p = projects(
    "PROJECTS\nCampus Connect: React community platform with events, chat and role-based access. https://github.com/jane/campus ( GitHub )"
  );
  assert.equal(p.length, 1);
  assert.equal(p[0].name, "Campus Connect");
  assert.match(p[0].details, /React community platform/);
  assert.equal(p[0].links[0].url, "https://github.com/jane/campus");
  assert.equal(p[0].links[0].label, "GitHub");
});

test("contribution sections produce separate projects with their own links", () => {
  const p = projects(
    "PROJECTS\nAlso contributed to: DataViz https://dataviz.io ( Live Demo ), Docs Portal https://docs.portal.io"
  );
  assert.equal(p.length, 2);
  assert.equal(p[0].name, "DataViz");
  assert.equal(p[0].links[0].label, "Live Demo");
  assert.equal(p[1].name, "Docs Portal", "link-label words inside a real name survive");
  assert.equal(p[1].links[0].url, "https://docs.portal.io");
});

test("unrelated projects do not merge and links never cross-bind", () => {
  const p = projects(
    "PROJECTS\nAlpha — https://alpha.app\nFirst project description here\nBeta — https://beta.app\nSecond project description here"
  );
  const alpha = p.find((x) => x.name === "Alpha");
  const beta = p.find((x) => x.name === "Beta");
  assert.ok(alpha && beta);
  assert.deepEqual(alpha.links.map((l) => l.url), ["https://alpha.app"]);
  assert.deepEqual(beta.links.map((l) => l.url), ["https://beta.app"]);
});

test("mixed anchor labels assign each label to its own URL", () => {
  const p = projects(
    "PROJECTS\nFitTrack — Live https://fittrack.app App Store https://apps.apple.com/app/fit/id1 Play https://play.google.com/store/apps/details?id=fit"
  );
  assert.equal(p.length, 1);
  assert.deepEqual(
    p[0].links.map((l) => [l.url, l.label]),
    [
      ["https://fittrack.app", "Live"],
      ["https://apps.apple.com/app/fit/id1", "App Store"],
      ["https://play.google.com/store/apps/details?id=fit", "Google Play Store"],
    ]
  );
});

test("label runs next to a URL never leak into names or details", () => {
  const p = projects(
    "PROJECTS\nSpring Gala Fundraiser — raised $40k for the shelter.\nhttps://gofundme.com/spring-gala ( Campaign )"
  );
  assert.equal(p.length, 1, "label-only paren does not spawn a project");
  assert.equal(p[0].name, "Spring Gala Fundraiser");
  assert.equal(p[0].links[0].url, "https://gofundme.com/spring-gala");
  assert.doesNotMatch(p[0].details || "", /Campaign/, "paren label stays out of details");
});

test("non-technical projects get sensible auto labels", () => {
  const p = projects(
    "PROJECTS\nCity Oral History Archive — interviewed 60 residents.\nhttps://archive.cityhistory.org\nField Survey — wetlands biodiversity report.\nhttps://arxiv.org/abs/2101.00001"
  );
  const archive = p.find((x) => /Oral History/.test(x.name));
  const survey = p.find((x) => /Field Survey/.test(x.name));
  assert.ok(archive && survey);
  assert.equal(archive.links[0].label, "Live Project");
  assert.equal(survey.links[0].label, "Research Paper");
});

test("imported links surface as editable chips via the links[] model", () => {
  const p = projects("PROJECTS\nSiteKit — www.sitekit.io https://figma.com/file/kit");
  assert.equal(p[0].links.length, 2);
  assert.equal(p[0].links[0].url, "www.sitekit.io", "bare www. host counts as a URL");
  assert.equal(p[0].links[1].label, "Figma Design");
});

test("descriptions and technology lists survive link extraction intact", () => {
  const p = projects(
    "PROJECTS\nPostFlow — Node.js, Express, MongoDB | https://postflow.app\nSocial scheduling tool for creators. Built analytics dashboard and queue workers."
  );
  assert.equal(p[0].role, "Node.js, Express, MongoDB");
  assert.match(p[0].details, /analytics dashboard/);
  assert.doesNotMatch(p[0].role, /postflow\.app/);
});
