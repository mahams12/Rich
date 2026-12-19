import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";

const postsUrl = new URL("../src/data/posts.ts", import.meta.url);
const source = readFileSync(postsUrl, "utf8");
const sourceFile = ts.createSourceFile(
  postsUrl.pathname,
  source,
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TS,
);
const message = (diagnostic) =>
  ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");

test("bundled blog posts are a dense, unique array of valid BlogPost entries", () => {
  assert.equal(
    sourceFile.parseDiagnostics.length,
    0,
    sourceFile.parseDiagnostics.map(message).join("\n"),
  );

  const declaration = sourceFile.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => [...statement.declarationList.declarations])
    .find((item) => ts.isIdentifier(item.name) && item.name.text === "posts");

  assert.ok(declaration, "posts declaration exists");
  assert.ok(ts.isArrayLiteralExpression(declaration.initializer), "posts is an array literal");
  const entries = declaration.initializer.elements;
  const ids = new Set();
  const slugs = new Set();

  const propertyName = (property) => {
    if (!property.name) return undefined;
    return ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)
      ? property.name.text
      : undefined;
  };

  const stringValue = (fields, name, index) => {
    const value = fields.get(name);
    assert.ok(value && ts.isStringLiteralLike(value), `posts[${index}].${name} is a string literal`);
    assert.ok(value.text.trim(), `posts[${index}].${name} is not empty`);
    return value.text;
  };

  const stringArray = (fields, name, index) => {
    const value = fields.get(name);
    assert.ok(value && ts.isArrayLiteralExpression(value), `posts[${index}].${name} is an array literal`);
    assert.ok(value.elements.length > 0, `posts[${index}].${name} is not empty`);
    for (let item = 0; item < value.elements.length; item += 1) {
      assert.ok(
        ts.isStringLiteralLike(value.elements[item]),
        `posts[${index}].${name}[${item}] is a string (no holes or non-string values)`,
      );
    }
  };

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    assert.ok(
      ts.isObjectLiteralExpression(entry),
      `posts[${index}] is a BlogPost object (no holes, null or undefined entries)`,
    );
    const fields = new Map(
      entry.properties
        .filter(ts.isPropertyAssignment)
        .map((property) => [propertyName(property), property.initializer]),
    );

    const id = stringValue(fields, "id", index);
    const slug = stringValue(fields, "slug", index);
    stringValue(fields, "title", index);
    stringValue(fields, "excerpt", index);
    stringValue(fields, "author", index);
    assert.ok(!ids.has(id), `duplicate blog id: ${id}`);
    assert.ok(!slugs.has(slug), `duplicate blog slug: ${slug}`);
    ids.add(id);
    slugs.add(slug);

    for (const name of ["featured", "trending"]) {
      const value = fields.get(name);
      assert.ok(value && (value.kind === ts.SyntaxKind.TrueKeyword || value.kind === ts.SyntaxKind.FalseKeyword), `posts[${index}].${name} is boolean`);
    }

    const status = stringValue(fields, "status", index);
    assert.ok(["published", "draft", "archived"].includes(status), `posts[${index}].status is valid`);
    stringArray(fields, "tags", index);
    stringArray(fields, "keywords", index);

    const body = fields.get("content");
    assert.ok(body, `posts[${index}].content exists`);
    if (ts.isStringLiteralLike(body)) {
      assert.ok(body.text.trim(), `posts[${index}].content is not empty`);
    } else {
      assert.ok(
        ts.isCallExpression(body) &&
          ts.isPropertyAccessExpression(body.expression) &&
          body.expression.name.text === "join" &&
          ts.isArrayLiteralExpression(body.expression.expression),
        `posts[${index}].content is a string or a joined string array`,
      );
      const blocks = body.expression.expression.elements;
      assert.ok(blocks.length > 0, `posts[${index}].content array is not empty`);
      for (let block = 0; block < blocks.length; block += 1) {
        assert.ok(
          ts.isStringLiteralLike(blocks[block]),
          `posts[${index}].content[${block}] is a string (no holes or invalid blocks)`,
        );
      }
    }
  }

  const newPost = entries
    .map((entry) => new Map(entry.properties.filter(ts.isPropertyAssignment).map((property) => [propertyName(property), property.initializer])))
    .find((fields) => fields.get("slug")?.text === "legacy-application-modernization-business-roadmap");
  assert.ok(newPost, "new modernization article is present");
  assert.equal(newPost.get("status").text, "published");
  assert.equal(newPost.get("keywords").elements.length, 7);
  assert.equal(newPost.get("cover").text, "/blog-cover-fallback.svg");
  assert.ok(existsSync(new URL("../public/blog-cover-fallback.svg", import.meta.url)), "branded cover asset exists");
});

test("published blog posts are included by the dynamic sitemap route", () => {
  const sitemap = readFileSync(new URL("../src/app/sitemap.ts", import.meta.url), "utf8");
  // The published/not-deleted check lives in isPublicBlogPost so the sitemap
  // and the public listing share one rule.
  assert.match(sitemap, /isPublicBlogPost\(post\) && post\.slug/);
  assert.match(sitemap, /\$\{site\.url\}\/blogs\/\$\{post\.slug\}/);
});
