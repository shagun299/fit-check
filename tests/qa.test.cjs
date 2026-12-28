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
    "exercise-demo-data.js",
    "food-data.js",
    "firebase-config.js",
    "ai-config.js",
    "cloud-sync.js",
    "cloud-sync-core.js",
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

test("workout planner uses clear exercise-specific start and peak pose guides", () => {
  assert.ok(app.includes("function plannerExerciseDemoRecord(exerciseName)"));
  assert.ok(app.includes("function plannerExerciseDemoMarkup(exercise)"));
  assert.ok(app.includes("function plannerExerciseDemoRecord(exerciseName)"));
  assert.ok(app.includes("planner-pose-fallback"));
  assert.ok(app.includes("view-planner-exercise-guide"));
  assert.ok(app.includes("function openPlannerExerciseGuide(exerciseName)"));
  assert.ok(app.includes('if(action==="view-planner-exercise-guide")openPlannerExerciseGuide(button.dataset.name)'));
  assert.ok(app.includes("plannerExerciseQuickInstruction(exercise)"));
  assert.ok(app.includes("plannerExerciseVisualPairMarkup(exercise)"));
  assert.doesNotMatch(app, /function plannerExerciseGuideSvg|function plannerExerciseDemoType/);
  assert.ok(minimalCss.includes(".planner-repdb-swap{"));
  assert.ok(minimalCss.includes(".planner-guide-poses{"));
  assert.ok(minimalCss.includes("@media(prefers-reduced-motion:reduce)"));
  assert.ok(minimalCss.includes("@keyframes repdb-pose-start"));
  assert.ok(html.indexOf('src="exercise-demo-data.js"') < html.indexOf('src="app.js?'));
  assert.ok(serviceWorker.includes('"./exercise-demo-data.js"'));
  assert.ok(serviceWorker.includes("fitcheck-shell-v68"));
});

test("every exercise in the planner has a curated RepDB pose pair and instructions", () => {
  const context = { window: {} };
  vm.runInNewContext(read("exercise-demo-data.js"), context);
  const demos = context.window.FITCHECK_EXERCISE_DEMOS;
  assert.ok(demos && Object.keys(demos).length >= 130, "Planner demos must cover its full exercise catalogue");
  const catalogStart = app.indexOf("const PLANNER_CATALOG=");
  const catalogEnd = app.indexOf("const PLANNER_EXERCISE_IMAGES", catalogStart);
  const names = [...app.slice(catalogStart, catalogEnd).matchAll(/\["([^"]+)",\s*"[a-z]+",\s*"[a-z-]+"\]/g)].map(match => match[1]);
  const missing = names.filter(name => !demos[name]);
  assert.deepEqual(missing, [], "Missing visual guide for: " + missing.join(", "));
  for (const [name, demo] of Object.entries(demos)) {
    assert.ok(demo.start || demo.main, name + " must have a starting image");
    assert.ok(demo.peak || demo.main, name + " must have a movement or hold image");
    assert.ok(Array.isArray(demo.steps) && demo.steps.length > 0, name + " must have instructions");
    for (const path of [demo.start, demo.peak, demo.main].filter(Boolean)) {
      assert.match(path, /^images\/flat\/[a-z0-9-]+-(?:start|peak|main)\.webp$/);
    }
  }
});

test("workout plan generation handles unassigned muscle days and reports failures", () => {
  const start = app.indexOf("function generateWorkoutPlan() {");
  const end = app.indexOf("function openPlannerExerciseReplacement", start);
  const generator = app.slice(start, end);
  assert.ok(generator.includes('const form=$("#workout-plan-config")'));
  assert.ok(generator.includes("dayDefaults={Monday:"), "Selected Rest days receive a useful default muscle focus");
  assert.ok(generator.includes("const scheduled=plannerScheduledDays(config)"));
  assert.ok(generator.includes("Plan couldn't be generated:"));
  assert.ok(generator.includes("if(settings)settings.open=true"));
  assert.ok(generator.includes("if(!saveState())"));
  assert.ok(app.includes('if(action==="generate-workout-plan"){event.preventDefault();generateWorkoutPlan();return;}'));
});

test("workout tab has a complete mode panel and guarded route rendering", () => {
  const modeStart = app.indexOf("function renderWorkoutModePanel() {");
  const modeEnd = app.indexOf("function renderWorkouts()", modeStart);
  const mode = app.slice(modeStart, modeEnd);
  assert.ok(mode, "Workout mode panel function must exist");
  assert.ok(mode.includes("return \"<section class='panel workout-mode-panel'"), "Workout mode panel must render real content");
  assert.ok(app.includes("const clickTarget=event.target&&event.target.nodeType===1?event.target:event.target?.parentElement"));
  assert.ok(app.includes('viewRoot.innerHTML=(currentPage!=="workouts"?renderLiveWorkoutMiniBar():"")+views[currentPage]()'));
  assert.ok(app.includes('data-action=\'reload-app\''));
  assert.ok(app.includes('if(action==="reload-app")window.location.reload()'));
});

test("saved and cloud workout data is normalized before the workout page renders", () => {
  assert.ok(app.includes("function normaliseWorkoutHistory(value)"));
  assert.ok(app.includes("function normaliseActiveWorkout(value)"));
  assert.ok(app.includes("workouts: normaliseWorkoutHistory(parsed.workouts)"));
  assert.ok(app.includes("activeWorkout: normaliseActiveWorkout(parsed.activeWorkout)"));
  assert.ok(app.includes("workouts:normaliseWorkoutHistory(data.workouts)"));
  assert.ok(app.includes("activeWorkout:normaliseActiveWorkout(data.activeWorkout)"));
  assert.ok(app.includes("const activePlan=rawPlan?{...rawPlan,weeks:rawPlan.weeks.filter"));
  assert.ok(app.includes("exercise.setDetails.filter(set=>set&&typeof set===\"object\"&&!Array.isArray(set))"));
});

test("every planned exercise row includes a lightweight exercise-specific animated form demo", () => {
  assert.ok(app.includes("function plannerExerciseDemoType(exercise)"));
  assert.ok(app.includes("function plannerExerciseDemoMarkup(exercise)"));
  assert.ok(app.includes("if(/horizontal-press|incline-press|decline-press/.test(pattern)||/bench press|chest press|floor press/.test(name))return \"bench\";"));
  assert.ok(app.includes('if(/face pull/.test(name))return "facepull";'));
  assert.ok(app.includes('if(pattern==="hip-extension"||/hip thrust|glute bridge/.test(name))return "hipthrust";'));
  assert.ok(app.includes("<div class='planner-exercise-heading'><strong>"));
  assert.ok(app.includes("plannerExerciseVisualPairMarkup(exercise)"));
  for (const demo of ["demo-bar","demo-curl-arms","demo-squat-body","demo-lower-leg","demo-hip-body","demo-raise-knees"]) {
    assert.ok(minimalCss.includes("." + demo), "Missing animation styling for " + demo);
  }
  assert.ok(minimalCss.includes("@media(prefers-reduced-motion:reduce)"));
  assert.ok(minimalCss.includes(".planner-exercise-demo{"));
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

test("workout plan buttons are not intercepted by the page host route marker", () => {
  assert.ok(app.includes('clickTarget?.closest?.("a[data-page],button[data-page]")'));
  assert.ok(app.includes("viewRoot.dataset.page=currentPage;"));
  assert.doesNotMatch(app, /clickTarget\?\.closest\?\.\("\[data-page\]"\)/);
  const action = app.indexOf('if(action==="generate-workout-plan")');
  assert.ok(action >= 0, "Build my plan must have a delegated action");
  assert.match(app.slice(action, action + 140), /event\.preventDefault\(\);generateWorkoutPlan\(\);return;/);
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


test("all visible buttons have a real action, route, or submit target", () => {
  const sources = [app, html, read("ai-agent.js"), read("cloud-sync.js")].join("\n");
  const buttons = [...sources.matchAll(/<button\b[^>]*>/g)].map(match => match[0]);
  const unbound = buttons.filter(tag =>
    !/(?:data-action|data-page|data-cloud-action|data-ai-(?:confirm|cancel|undo|prompt)|type=['"]submit|id=['"])/.test(tag)
  );
  assert.deepEqual(unbound, [], "Every button must be connected to an action, route, AI/cloud handler or form");
});

test("cloud and AI controls are connected to their delegated handlers", () => {
  const cloud = read("cloud-sync.js");
  const ai = read("ai-agent.js");
  const cloudActions = new Set(
    [...(app + "\n" + html).matchAll(/data-cloud-action=['"]([^'"]+)['"]/g)].map(match => match[1])
  );
  const cloudHandled = new Set(
    [...cloud.matchAll(/action\s*===\s*['"]([^'"]+)['"]/g)].map(match => match[1])
  );
  for (const action of cloudActions) assert.ok(cloudHandled.has(action), "Missing cloud action handler: " + action);
  for (const selector of ["[data-ai-confirm]", "[data-ai-cancel]", "[data-ai-undo]", "[data-ai-prompt]", "#ai-voice-button", "#ai-clear-button"]) {
    assert.ok(ai.includes('clickTarget.closest("' + selector + '")'), "Missing AI control handler: " + selector);
  }
  assert.ok(ai.includes('event.target?.id !== "ai-chat-form"'));
});

test("meal-plan recipe references all exist in the food library", () => {
  const foodData = read("food-data.js");
  const foodIds = new Set([...foodData.matchAll(/\bF\("([^"]+)"/g)].map(match => match[1]));
  const planIds = new Set([...app.matchAll(/\{id:"([^"]+)",quantity:/g)].map(match => match[1]));
  const missing = [...planIds].filter(id => !foodIds.has(id));
  assert.deepEqual(missing, [], "Meal planner references missing food IDs");
});

test("habit streak continues from yesterday when today is not checked yet", () => {
  const start = app.indexOf("function habitStreak(id) {");
  const end = app.indexOf("function ", start + 10);
  const fn = app.slice(start, end);
  assert.ok(fn.includes("if(!habitCompletedOn(dateKey(cursor),id))cursor.setDate(cursor.getDate()-1)"));
});

test("click, form, AI and cloud handlers surface runtime failures", () => {
  assert.ok(app.includes("FitCheck click action failed"));
  assert.ok(app.includes("FitCheck form submission failed"));
  assert.ok(app.includes("Couldn't complete "));
  assert.ok(app.includes("Couldn't save this form."));
  assert.ok(read("cloud-sync.js").includes("FitCheck cloud action failed"));
  assert.ok(read("ai-agent.js").includes("FitCheck AI action failed"));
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

test("cloud merge keeps both-device edits and resolves same-field conflicts locally", () => {
  const context = { window: {} };
  vm.runInNewContext(read("cloud-sync-core.js"), context);
  const merge = context.window.FitCheckCloudCore.mergeThreeWay;
  const base = {
    profile: { name: "Base", goal: "Recomposition" },
    waterByDate: { "2026-12-25": 1200 },
    meals: [{ id: "meal-a", name: "Oats" }, { id: "meal-b", name: "Curd" }]
  };
  const local = {
    profile: { name: "Local edit", goal: "Recomposition" },
    waterByDate: { "2026-12-25": 1500 },
    meals: [{ id: "meal-a", name: "Oats" }, { id: "meal-local", name: "Paneer" }]
  };
  const remote = {
    profile: { name: "Remote edit", goal: "Strength" },
    waterByDate: { "2026-12-25": 1200, "2026-12-24": 1800 },
    meals: [{ id: "meal-a", name: "Oats updated remotely" }, { id: "meal-b", name: "Curd" }, { id: "meal-remote", name: "Dal" }]
  };
  const result = JSON.parse(JSON.stringify(merge(base, local, remote)));
  assert.equal(result.profile.name, "Local edit");
  assert.equal(result.profile.goal, "Strength");
  assert.equal(result.waterByDate["2026-12-25"], 1500);
  assert.equal(result.waterByDate["2026-12-24"], 1800);
  assert.deepEqual(result.meals.map(item => item.id).sort(), ["meal-a", "meal-local", "meal-remote"]);
  assert.equal(result.meals.find(item => item.id === "meal-a").name, "Oats updated remotely");
});

test("cloud merge propagates deletions when the other device did not edit the record", () => {
  const context = { window: {} };
  vm.runInNewContext(read("cloud-sync-core.js"), context);
  const merge = context.window.FitCheckCloudCore.mergeThreeWay;
  const base = [{ id: "keep" }, { id: "delete-local" }, { id: "delete-remote" }];
  const local = [{ id: "keep" }, { id: "delete-remote" }];
  const remote = [{ id: "keep" }, { id: "delete-local" }];
  const result = JSON.parse(JSON.stringify(merge(base, local, remote)));
  assert.deepEqual(result.map(item => item.id), ["keep"]);
});

test("offline edits are persisted and reconnect retries bootstrap safely", () => {
  const cloud = read("cloud-sync.js");
  assert.ok(cloud.includes("CLOUD_QUEUE_KEY"));
  assert.ok(cloud.includes('persistQueue("offline")'));
  assert.ok(cloud.includes('window.addEventListener("online"'));
  assert.ok(cloud.includes("if (!syncReady) beginUserSync(currentUser)"));
  assert.ok(cloud.includes("loadBaseline(user.uid)"));
  assert.ok(cloud.includes("change-during-account-check"));
});

test("backup export is versioned and restore validates before replacing local data", () => {
  assert.ok(app.includes('schemaVersion:3'));
  assert.ok(app.includes('confirm("Restore this FitCheck backup?'));
  assert.ok(app.includes("file.size>50*1024*1024"));
  assert.ok(app.includes('if(!saveState())throw new Error("Could not save restored data to browser storage")'));
  assert.ok(app.includes("id='cloud-last-synced'"));
  assert.ok(app.includes("id='cloud-pending-state'"));
  assert.ok(app.includes("id='backup-last-exported'"));
});

test("cloud merge engine is loaded and cached for offline use", () => {
  assert.ok(html.includes('<script src="cloud-sync-core.js"></script>'));
  assert.ok(serviceWorker.includes('"./cloud-sync-core.js"'));
  assert.ok(minimalCss.includes(".cloud-sync-meta"));
  assert.ok(minimalCss.includes(".backup-guidance"));
  assert.ok(minimalCss.includes("QUIET UI POLISH"));
  assert.ok(minimalCss.includes(".nav-link.active{"));
  assert.ok(minimalCss.includes("box-shadow:none"));
});


test("cloud merge combines separate edits to the same record", () => {
  const context = { window: {} };
  vm.runInNewContext(read("cloud-sync-core.js"), context);
  const merge = context.window.FitCheckCloudCore.mergeThreeWay;
  const base = [{ id: "meal-1", name: "Oats", calories: 300, protein: 10 }];
  const local = [{ id: "meal-1", name: "Overnight oats", calories: 300, protein: 10 }];
  const remote = [{ id: "meal-1", name: "Oats", calories: 350, protein: 10 }];
  const result = JSON.parse(JSON.stringify(merge(base, local, remote)));
  assert.equal(result[0].name, "Overnight oats");
  assert.equal(result[0].calories, 350);
});


test("cloud sync keeps failed photo uploads local without retrying forever", () => {
  const cloud = read("cloud-sync.js");
  assert.ok(cloud.includes("const stillChanged = fingerprint(currentState) !== startingHash"));
  assert.ok(cloud.includes("progress photo(s) waiting for cloud storage"));
  assert.ok(cloud.includes('pendingPhotoUploads > 0) queueSync(250)'));
});


test("cloud merge combines independent edits in fixed-length planner arrays", () => {
  const context = { window: {} };
  vm.runInNewContext(read("cloud-sync-core.js"), context);
  const merge = context.window.FitCheckCloudCore.mergeThreeWay;
  const base = [{ day: "Monday", exercise: "Row", sets: 3 }];
  const local = [{ day: "Monday", exercise: "Pulldown", sets: 3 }];
  const remote = [{ day: "Monday", exercise: "Row", sets: 4 }];
  const result = JSON.parse(JSON.stringify(merge(base, local, remote)));
  assert.deepEqual(result, [{ day: "Monday", exercise: "Pulldown", sets: 4 }]);
});


test("FitCheck logo and app icon use the selected modern emblem", () => {
  const logo = read("logo.svg");
  const icon = read("icon.svg");
  assert.equal(logo, icon, "Sidebar mark and installed app icon must match");
  assert.match(logo, /FITCHECK/);
  assert.match(logo, /TRAIN · TRACK · IMPROVE/);
  assert.match(logo, /<svg[^>]+viewBox="0 0 512 512"/);
  assert.match(logo, /<rect[^>]+rx="12"/);
});


test("AI Coach only speaks when the user manually starts Talk mode", () => {
  const ai = read("ai-agent.js");
  assert.match(ai, /autoVoiceSession:\s*false/);
  assert.match(ai, /if\s*\(!aiState\.autoVoiceSession\s*\|\|\s*!aiState\.voiceReplies\s*\|\|/);
  assert.match(ai, /Speak replies in voice mode/);
  assert.ok(ai.includes('if (clickTarget.closest("#ai-voice-button"))'));
  assert.ok(ai.includes("aiState.autoVoiceSession = true"));
  assert.ok(ai.includes("aiStopSpeaking();"));
});
