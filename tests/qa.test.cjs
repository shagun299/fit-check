"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const assert = require("node:assert/strict");

const ROOT = path.resolve(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(ROOT, name), "utf8");
const html = read("index.html");
const app = read("app.js");
const minimalCss = read("minimal.css");
const baseCss = read("style.css");
const serviceWorker = read("sw.js");

function cssBracesAreBalanced(source) {
  let depth = 0;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    const next = source[i + 1];

    if (lineComment) {
      if (char === "\n") lineComment = false;
      continue;
    }
    if (blockComment) {
      if (char === "*" && next === "/") {
        blockComment = false;
        i += 1;
      }
      continue;
    }
    if (quote) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (char === "\\") {
        escaped = true;
        continue;
      }
      if (char === quote) quote = null;
      continue;
    }
    if (char === "/" && next === "/") {
      lineComment = true;
      i += 1;
      continue;
    }
    if (char === "/" && next === "*") {
      blockComment = true;
      i += 1;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      continue;
    }
    if (char === "{") depth += 1;
    if (char === "}") {
      depth -= 1;
      if (depth < 0) return false;
    }
  }
  return depth === 0 && !quote && !blockComment;
}

function localAssetPath(reference) {
  const withoutQuery = reference.split(/[?#]/, 1)[0];
  return withoutQuery.replace(/^\.?\//, "");
}

test("all application JavaScript files parse", () => {
  const files = [
    "app.js",
    "food-data.js",
    "firebase-config.js",
    "ai-config.js",
    "cloud-sync.js",
    "ai-agent.js",
    "sw.js"
  ];
  for (const file of files) {
    assert.doesNotThrow(() => new vm.Script(read(file), { filename: file }), file);
  }
});

test("both stylesheets have balanced CSS blocks", () => {
  assert.equal(cssBracesAreBalanced(baseCss), true, "style.css has balanced braces");
  assert.equal(cssBracesAreBalanced(minimalCss), true, "minimal.css has balanced braces");
});

test("HTML local script, stylesheet and image references exist", () => {
  const references = [...html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)]
    .map((match) => match[1])
    .filter((value) =>
      !/^(?:https?:)?\/\//i.test(value) &&
      !/^(?:#|data:|mailto:|javascript:)/i.test(value)
    );

  for (const reference of references) {
    const asset = localAssetPath(reference);
    if (!/\.(?:js|css|svg|webmanifest)$/i.test(asset)) continue;
    assert.equal(
      fs.existsSync(path.join(ROOT, asset)),
      true,
      "Missing local asset referenced by index.html: " + reference
    );
  }
});

test("service-worker precache contains existing assets and exact versioned URLs", () => {
  const block = serviceWorker.match(/const\s+APP_FILES\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(block, "APP_FILES array must exist");
  const cached = [...block[1].matchAll(/["']([^"']+)["']/g)].map((match) => match[1]);
  const cachedSet = new Set(cached);

  for (const reference of cached) {
    const asset = localAssetPath(reference);
    if (!asset) continue;
    assert.equal(
      fs.existsSync(path.join(ROOT, asset)),
      true,
      "Service worker precache points to a missing file: " + reference
    );
  }

  const localScriptsAndStyles = [...html.matchAll(/\b(?:src|href)=["']([^"']+\.(?:js|css)(?:\?[^"']*)?)["']/gi)]
    .map((match) => match[1])
    .filter((value) => !/^(?:https?:)?\/\//i.test(value));

  for (const reference of localScriptsAndStyles) {
    const cacheKey = reference.startsWith("./") ? reference : "./" + reference;
    assert.ok(
      cachedSet.has(cacheKey),
      "Versioned app asset must be precached with its exact URL: " + cacheKey
    );
  }
});

test("all navigation destinations have a page renderer", () => {
  const views = app.match(/const\s+views\s*=\s*\{([\s\S]*?)\};/);
  assert.ok(views, "Page renderer map must exist");
  const renderers = new Set(
    [...views[1].matchAll(/(?:^|,)\s*([a-z][\w]*)\s*:/g)].map((match) => match[1])
  );
  const destinations = new Set(
    [...(html + "\n" + app).matchAll(/data-page=["']([^"']+)["']/g)]
      .map((match) => match[1])
  );

  for (const destination of destinations) {
    assert.ok(renderers.has(destination), "No renderer registered for page: " + destination);
  }
});

test("every rendered data-action has a delegated click handler", () => {
  const actions = new Set(
    [...app.matchAll(/data-action=["']([^"']+)["']/g)].map((match) => match[1])
  );
  const handled = new Set(
    [...app.matchAll(/if\s*\(\s*action\s*===\s*["']([^"']+)["']/g)]
      .map((match) => match[1])
  );

  for (const action of actions) {
    assert.ok(handled.has(action), "No click handler for data-action: " + action);
  }
});

test("form submissions are connected to submit handlers", () => {
  const forms = new Set(
    [...app.matchAll(/<form[^>]*\bid=['"]([^'"]+)['"]/g)].map((match) => match[1])
  );
  for (const id of forms) {
    if (id === "workout-plan-config") continue;
    assert.ok(
      app.includes('id==="' + id + '"'),
      "Form has no submit handler: " + id
    );
  }
  assert.ok(app.includes('action==="save-workout-planner-settings"'));
});

test("literal DOM IDs used by JavaScript exist in the app shell or templates", () => {
  const source = html + "\n" + app;
  const declaredIds = new Set(
    [...source.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1])
  );
  const selectors = [
    ...[...app.matchAll(/\$\(\s*["']#([A-Za-z][\w:-]*)["']\s*\)/g)].map((match) => match[1]),
    ...[...app.matchAll(/getElementById\(\s*["']([A-Za-z][\w:-]*)["']\s*\)/g)].map((match) => match[1]),
    ...[...app.matchAll(/querySelector(?:All)?\(\s*["']#([A-Za-z][\w:-]*)["']\s*\)/g)].map((match) => match[1])
  ];
  for (const id of new Set(selectors)) {
    assert.ok(declaredIds.has(id), "JavaScript references missing DOM ID: " + id);
  }
});

test("web app manifest is valid JSON", () => {
  assert.doesNotThrow(() => JSON.parse(read("manifest.webmanifest")));
});

test("FitCheck theme tokens do not fall back to the old Apple-blue accent", () => {
  assert.doesNotMatch(minimalCss, /--lime\s*:\s*#(?:0a84ff|007aff)\b/i);
  assert.doesNotMatch(minimalCss, /--lime-dark\s*:\s*#(?:006ee6|0066d6)\b/i);
});