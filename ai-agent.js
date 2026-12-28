/* FitCheck AI Coach
   Gemini Developer API through Firebase AI Logic. No Gemini API key is stored in the
   public site; Firebase App Check is required before any model request is sent. */
const FITCHECK_AI_SDK_VERSION = "13.1.0";
const AI_MODEL_NAME = "gemini-3.5-flash-lite";
const aiState = {
  phase: "checking",
  status: "Checking AI setup…",
  error: "",
  model: null,
  chat: null,
  busy: false,
  messages: [],
  initPromise: null,
  recognition: null,
  listening: false,
  voiceTranscript: "",
  voiceReplies: true,
  speaking: false,
  voiceError: "",
  autoVoiceSession: false
};

function aiEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function aiRenderText(value) {
  return aiEscape(value).replace(/\r?\n/g, "<br>");
}

function aiSetPhase(phase, status, error = "") {
  aiState.phase = phase;
  aiState.status = status;
  aiState.error = error;
  const statusNode = document.getElementById("ai-status-text");
  const dot = document.getElementById("ai-status-dot");
  const note = document.getElementById("ai-setup-note");
  const input = document.getElementById("ai-message-input");
  const send = document.getElementById("ai-send-button");
  const voiceButton = document.getElementById("ai-voice-button");
  if (statusNode) statusNode.textContent = status;
  if (dot) dot.dataset.state = phase;
  if (note) {
    note.hidden = phase === "ready";
    note.innerHTML = aiSetupMessage();
  }
  if (input) {
    input.disabled = phase !== "ready" || aiState.busy;
    input.placeholder = phase === "ready" ? "Ask about training, food or progress…" : "Complete the AI setup to start chatting";
  }
  if (send) {
    send.disabled = phase !== "ready" || aiState.busy || !input?.value.trim();
    send.textContent = aiState.busy ? "Thinking…" : "Send";
  }
  if (voiceButton) {
    voiceButton.disabled = phase !== "ready";
    voiceButton.textContent = aiState.autoVoiceSession ? "Stop" : "🎙 Talk";
    voiceButton.setAttribute("aria-pressed", String(aiState.listening || aiState.autoVoiceSession));
    voiceButton.classList.toggle("is-listening", aiState.listening);
  }
  aiUpdateVoiceStatus();
}

function aiSetupMessage() {
  if (aiState.phase === "error") {
    return "<strong>AI setup check failed</strong><p>" + aiEscape(aiState.error || "Check Firebase AI Logic and App Check configuration.") + "</p><p>Refresh FitCheck after correcting the Firebase settings.</p>";
  }
  if (aiState.phase === "setup") {
    return "<strong>One-time setup needed</strong><ol>" +
      "<li>Open Firebase Console → <b>AI Services → AI Logic</b> and choose <b>Get started</b>.</li>" +
      "<li>Select <b>Gemini Developer API</b> and finish the guided setup.</li>" +
      "<li>In Google Cloud, create a reCAPTCHA Enterprise <b>Web</b> key for <code>shagun299.github.io</code>.</li>" +
      "<li>Register your web app in Firebase → <b>App Check</b> using that key, then paste the public site key into <code>ai-config.js</code>.</li>" +
      "</ol><p>No Gemini API secret belongs in this repository.</p>" +
      "<a href='https://console.firebase.google.com/project/fit-check-32b22/overview' target='_blank' rel='noopener'>Open your Firebase project ↗</a>";
  }
  return "<strong>Preparing your AI coach</strong><p>Checking the secure Firebase connection. This normally completes automatically.</p>";
}

function aiRenderActionReview(actions) {
  const preview = window.FitCheckBridge?.previewAIEntries?.(actions) || [];
  if (!preview.length) return "";
  const cards = preview.map(item => {
    if (item.type === "meal") {
      return "<li><strong>Food · " + aiEscape(item.category) + "</strong><span>" + aiEscape(item.name) + " · " + aiEscape(item.date) + "</span><small>" + Math.round(item.calories) + " kcal · P " + item.protein + " g · C " + item.carbs + " g · F " + item.fat + " g</small></li>";
    }
    if (item.type === "water") return "<li><strong>Water</strong><span>" + item.ml + " ml · " + aiEscape(item.date) + "</span></li>";
    if (item.type === "workout") {
      const raw = actions.find(action => action && action.type === "workout" && String(action.name || (String(action.muscle || "Training") + " day")).slice(0,60) === item.name && String(action.muscle || "").toLowerCase() === String(item.muscle || "").toLowerCase());
      const details = (raw?.exercises || []).slice(0,20).map(exercise => {
        const sets = Array.isArray(exercise.sets) ? exercise.sets : [];
        const measured = sets.length ? sets.map(set => Number(set.reps || 0) + " reps × " + Number(set.weight || 0) + " kg").join(", ") : "Set details not provided";
        return aiEscape(exercise.name) + " (" + aiEscape(measured) + ")";
      }).join(" · ");
      return "<li><strong>Workout · " + aiEscape(item.muscle) + "</strong><span>" + aiEscape(item.name) + " · " + aiEscape(item.date) + "</span><small>" + details + "</small></li>";
    }
    return "";
  }).join("");
  return "<section class='ai-action-review'><div class='ai-action-review-head'><div><strong>Review before saving</strong><span>" + preview.length + " FitCheck update(s) are ready. Nothing has been changed yet.</span></div><b>CHECK</b></div><ul>" + cards + "</ul><div class='ai-action-review-actions'><button class='btn btn-primary btn-small' type='button' data-ai-confirm>Confirm & save</button><button class='btn btn-ghost btn-small' type='button' data-ai-cancel>Cancel</button></div><small>You can undo the last confirmed AI save until another log change is made.</small></section>";
}

function aiRenderMessages() {
  const target = document.getElementById("ai-messages");
  if (!target) return;
  if (!aiState.messages.length && !aiState.busy) {
    target.innerHTML = "<div class='ai-welcome'><div class='ai-welcome-mark'>✳</div><h3>What would you like to work on?</h3><p>Ask about training or nutrition, or tell me what you ate, drank and trained. FitCheck prepares clear updates for your review before saving.</p></div>";
  } else {
    target.innerHTML = aiState.messages.map(message => {
      const pending = message.role !== "user" && !message.text && aiState.busy;
      const bubble = pending
        ? "<div class='ai-typing'>Thinking<span></span><span></span><span></span></div>"
        : aiRenderText(message.text);
      const review = message.pendingActions?.length ? aiRenderActionReview(message.pendingActions) : "";
      return "<article class='ai-message " + (message.role === "user" ? "user" : "assistant") + "'>" +
        "<div class='ai-message-label'>" + (message.role === "user" ? "YOU" : "FITCHECK COACH") + "</div>" +
        "<div class='ai-message-bubble'>" + bubble + "</div>" + review + "</article>" +
        (message.canUndo ? "<button class='btn btn-ghost btn-small ai-undo-button' type='button' data-ai-undo>↶ Undo saved changes</button>" : "");
    }).join("");
    if (aiState.busy && aiState.messages[aiState.messages.length - 1]?.role !== "assistant") {
      target.insertAdjacentHTML("beforeend", "<div class='ai-message assistant'><div class='ai-message-label'>FITCHECK COACH</div><div class='ai-message-bubble ai-typing'>Thinking<span></span><span></span><span></span></div></div>");
    }
  }
  target.scrollTop = target.scrollHeight;
  const clear = document.getElementById("ai-clear-button");
  if (clear) clear.disabled = aiState.busy || !aiState.messages.length;
}
function aiBuildCoachSnapshot() {
  const state=window.FitCheckBridge?.getState?.();
  if(!state)return "";
  const today=aiLocalDateKey();
  const meals=(state.meals||[]).filter(item=>item.date===today);
  const total=key=>meals.reduce((sum,item)=>sum+Number(item[key]||0),0);
  const water=Number((state.waterByDate||{})[today]||0);
  const targets=state.targets||{};
  const cutoff=new Date();cutoff.setDate(cutoff.getDate()-6);
  const cutoffKey=aiLocalDateKey(cutoff);
  const sessions=(state.workouts||[]).filter(item=>item.date>=cutoffKey&&item.date<=today);
  const nextDay=(state.workoutPlanner?.activePlan?.weeks||[]).flatMap(week=>week.days||[]).filter(day=>day.status==="planned"&&day.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0];
  const remaining=(target,current)=>Math.max(0,Math.round(Number(target||0)-current));
  const cards=[
    ["Calories left",remaining(targets.calories,total("calories"))+" kcal"],
    ["Protein left",Math.round(Math.max(0,Number(targets.protein||0)-total("protein")))+" g"],
    ["Water left",remaining(targets.water,water)+" ml"],
    ["Workouts · 7 days",sessions.length+" sessions"]
  ];
  const markup=cards.map(([label,value])=>"<div class='ai-snapshot-stat'><span>"+aiEscape(label)+"</span><strong>"+aiEscape(value)+"</strong></div>").join("");
  const active=state.activeWorkout?"<span class='ai-snapshot-live'>Live session · "+aiEscape(state.activeWorkout.name||"Workout")+"</span>":"";
  const next=nextDay?"<span class='ai-snapshot-next'>Next planned · "+aiEscape(nextDay.focus||nextDay.title)+" · "+aiEscape(nextDay.date)+"</span>":"";
  return "<section class='ai-snapshot-panel'><div class='ai-snapshot-heading'><div><span class='eyebrow'>FITCHECK CONTEXT</span><strong>Your current snapshot</strong></div><small>Private on this device</small></div><div class='ai-snapshot-grid'>"+markup+"</div><div class='ai-snapshot-foot'>"+active+next+"<span>Recent meal and workout history is only sent to Gemini when you enable the optional sharing switch below.</span></div></section>";
}

function aiRenderPage() {
  const suggestions = [
    "How much protein and water do I have left today?",
    "Review my last 7 days and suggest one improvement",
    "Plan my next workout around recovery",
    "Suggest a budget-friendly high-protein Indian meal"
  ];
  const messages = aiState.messages.length
    ? aiState.messages.map(message => {
        const review = message.pendingActions?.length ? aiRenderActionReview(message.pendingActions) : "";
        return "<article class='ai-message " + (message.role === "user" ? "user" : "assistant") + "'>" +
          "<div class='ai-message-label'>" + (message.role === "user" ? "YOU" : "FITCHECK COACH") + "</div>" +
          "<div class='ai-message-bubble'>" + aiRenderText(message.text) + "</div>" + review + "</article>" +
          (message.canUndo ? "<button class='btn btn-ghost btn-small ai-undo-button' type='button' data-ai-undo>↶ Undo saved changes</button>" : "");
      }).join("")
    : "<div class='ai-welcome'><div class='ai-welcome-mark'>✳</div><h3>What would you like to work on?</h3><p>Ask about training or nutrition, or tell me what you ate, drank and trained. FitCheck prepares clear updates for your review before saving.</p></div>";
  return "<div class='page-heading'><div><span class='eyebrow'>YOUR PERSONAL FITNESS ASSISTANT</span><h1>AI Coach</h1><p>Clear answers for training, nutrition and everyday progress.</p></div></div>" +
    aiBuildCoachSnapshot() +
    "<div class='ai-coach-layout'>" +
    "<section class='panel ai-chat-panel'>" +
      "<div class='ai-chat-header'><div><div class='ai-chat-title'>FitCheck Coach</div><div class='ai-status-line'><span class='ai-status-dot' id='ai-status-dot' data-state='" + aiEscape(aiState.phase) + "'></span><span id='ai-status-text'>" + aiEscape(aiState.status) + "</span></div></div><button class='btn btn-ghost btn-small' type='button' id='ai-clear-button' " + (!aiState.messages.length || aiState.busy ? "disabled" : "") + ">Clear chat</button></div>" +
      "<div class='ai-messages' id='ai-messages' aria-live='polite' aria-relevant='additions text'>" + messages + (aiState.busy ? "<div class='ai-message assistant'><div class='ai-message-label'>FITCHECK COACH</div><div class='ai-message-bubble ai-typing'>Thinking<span></span><span></span><span></span></div></div>" : "") + "</div>" +
      "<div class='ai-suggestions' aria-label='Suggested questions'>" + suggestions.map(prompt => "<button type='button' class='ai-suggestion' data-ai-prompt='" + aiEscape(prompt) + "'>" + aiEscape(prompt) + "</button>").join("") + "</div>" +
      "<form class='ai-chat-form' id='ai-chat-form'><label class='sr-only' for='ai-message-input'>Message FitCheck Coach</label><textarea id='ai-message-input' name='message' rows='2' maxlength='1200' placeholder='" + (aiState.phase === "ready" ? "Ask about training, food or progress…" : "Complete the AI setup to start chatting") + "' " + (aiState.phase !== "ready" || aiState.busy ? "disabled" : "") + " required></textarea><button class='btn btn-ghost ai-voice-button' id='ai-voice-button' type='button' aria-label='Speak to FitCheck Coach' aria-pressed='false' " + (aiState.phase !== "ready" || aiState.busy ? "disabled" : "") + ">🎙 Talk</button><button class='btn btn-primary' id='ai-send-button' type='submit' " + (aiState.phase !== "ready" || aiState.busy ? "disabled" : "") + ">" + (aiState.busy ? "Thinking…" : "Send") + "</button></form>" +
      "<div class='ai-voice-settings'><span id='ai-voice-status' aria-live='polite'>Tap Talk and ask your question by voice.</span><div class='ai-voice-options'><label><span class='sr-only'>Voice input language</span><select id='ai-voice-language'><option value='hi-IN'>Hindi / Hinglish</option><option value='en-IN'>English</option></select></label><label class='ai-voice-replies'><input id='ai-voice-replies' type='checkbox' " + (aiState.voiceReplies ? "checked" : "") + "> Speak replies in voice mode</label></div></div>" +
      "<div class='ai-data-consent'><div><strong>AI Coach 2.1 · Review before saving</strong><small>Height, current weight, goal and daily calorie, protein, carb, fat and water targets are shared with Gemini automatically to personalize each reply. Name, email and progress photos are not shared.</small></div><label><input id='ai-use-data' type='checkbox'> <span>Also share my recent meals, water, workouts and weigh-ins</span></label><small>Optional. When checked, recent FitCheck activity is included with this message. Leave it off to share only your profile and daily targets.</small><small>Try: “I ate 2 rotis and dal”, “I drank 750 ml water”, or “Today I trained back: lat pulldown and seated rows.” FitCheck shows a review card; your records change only after you confirm. Nutrition values may be estimates.</small></div>" +
      "</section>" +
      "<aside class='panel ai-side-panel'><h2>What I can help with</h2><div class='ai-help-item'><strong>Training plans</strong><span>Exercise choices, weekly routines and recovery basics.</span></div><div class='ai-help-item'><strong>Nutrition guidance</strong><span>Calories, protein, food portions and meal ideas.</span></div><div class='ai-help-item'><strong>Progress review</strong><span>Spot patterns in your logs when you opt to share them.</span></div><div class='ai-safety-note'>Fitness guidance only, not a diagnosis or medical treatment. AI responses can be wrong, so check important decisions with a qualified professional.</div><div class='ai-setup-note' id='ai-setup-note' " + (aiState.phase === "ready" ? "hidden" : "") + ">" + aiSetupMessage() + "</div></aside>" +
    "</div>";
}
function aiLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function aiBuildProfileContext() {
  const state = window.FitCheckBridge?.getState?.();
  if (!state) return "FitCheck profile and daily targets are not available in this session.";
  const profile = state.profile || {};
  const targets = state.targets || {};
  const height = Number(profile.height);
  const weight = Number(profile.currentWeight);
  const unit = profile.unit === "lb" ? "lb" : "kg";
  const summary = {
    heightCm: Number.isFinite(height) && height > 0 ? height : "Not set",
    currentWeight: Number.isFinite(weight) && weight > 0 ? { value: weight, unit } : "Not set",
    fitnessGoal: profile.goal || "Not set",
    dailyTargets: {
      caloriesKcal: Number(targets.calories || 0),
      proteinGrams: Number(targets.protein || 0),
      carbohydratesGrams: Number(targets.carbs || 0),
      fatGrams: Number(targets.fat || 0),
      waterMl: Number(targets.water || 0)
    },
    ageAndSex: "Not stored in FitCheck. Do not assume."
  };
  return "Personal FitCheck profile and daily targets (the user has authorized sharing these with the AI Coach for every request): " +
    JSON.stringify(summary) +
    ". Treat daily targets as the user's currently configured goals, not a medically calculated prescription. Do not infer age or sex.";
}

function aiBuildContext() {
  const state = window.FitCheckBridge?.getState?.();
  if (!state) return "FitCheck stats are not available in this session.";
  const today = aiLocalDateKey();
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const cutoff = aiLocalDateKey(sevenDaysAgo);
  const meals = (state.meals || []).filter(item => item.date === today);
  const workouts = (state.workouts || []).filter(item => item.date >= cutoff && item.date <= today);
  const weighIns = (state.weighIns || []).slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const total = key => Math.round(meals.reduce((sum, item) => sum + Number(item[key] || 0), 0) * 10) / 10;
  const water = Number((state.waterByDate || {})[today] || 0);
  const safeWorkouts = workouts.map(workout => ({
    date: workout.date,
    focus: workout.muscle || workout.name || "Training",
    durationMinutes: Number(workout.duration || 0),
    exercises: (workout.exercises || []).slice(0, 12).map(exercise => exercise.name)
  }));
  return "Recent FitCheck summary (user opted in): " + JSON.stringify({
    todayNutrition: { entries: meals.length, calories: total("calories"), proteinGrams: total("protein"), carbsGrams: total("carbs"), fatGrams: total("fat") },
    todayWaterMl: water,
    workoutsLast7Days: safeWorkouts,
    latestWeighIns: weighIns.map(item => ({ date: item.date, weight: Number(item.weight), unit: state.profile?.unit || "kg" }))
  });
}

async function aiInitialise() {
  const firebaseConfig = window.FITCHECK_FIREBASE_CONFIG;
  const siteKey = window.FITCHECK_AI_CONFIG?.recaptchaEnterpriseSiteKey?.trim();
  if (!firebaseConfig?.projectId) {
    aiSetPhase("setup", "Firebase configuration missing");
    return;
  }
  if (!siteKey) {
    aiSetPhase("setup", "AI setup needed");
    return;
  }
  try {
    if (window.FitCheckCloudReady) await window.FitCheckCloudReady;
    const app = window.FitCheckFirebaseApp;
    if (!app || !window.FitCheckAppCheckReady) {
      const checkError = window.FitCheckAppCheckError || "";
      if (checkError) aiSetPhase("error", "Firebase App Check could not start", checkError);
      else aiSetPhase("setup", "Firebase App Check is not configured");
      return;
    }
    const base = "https://www.gstatic.com/firebasejs/" + FITCHECK_AI_SDK_VERSION + "/";
    const aiSdk = await import(base + "firebase-ai.js");
    const ai = aiSdk.getAI(app, { backend: new aiSdk.GoogleAIBackend() });
    aiState.model = aiSdk.getGenerativeModel(ai, {
      model: AI_MODEL_NAME,
      systemInstruction: "You are FitCheck Coach, a practical, personalized fitness and nutrition assistant. Give clear, beginner-friendly answers in the user's language; use simple Hinglish when they write in Hinglish. Use only the profile, goals and activity data explicitly supplied in the current context. Distinguish logged facts from estimates and never invent missing workouts, meals, portions, dates or measurements. Focus on one or two high-impact next steps, explain briefly why they help, and make plans realistic for the user's available days, equipment, budget and recovery. For workout advice, consider recent muscle exposure, weekly volume, progressive overload and rest; never prescribe training through pain or claim soreness is required. For nutrition, use the user's saved targets as app goals, not medical prescriptions, and prefer practical foods and portions. Never infer age or sex. Do not encourage extreme calorie restriction, dehydration, dangerous training, or unverified supplements. For injuries, illness, pregnancy, eating disorders or medical conditions, recommend guidance from a qualified healthcare professional. Clearly label general estimates and never present yourself as a clinician.",
      generationConfig: { maxOutputTokens: 1100, responseMimeType: "application/json" }
    });
    aiState.chat = aiState.model.startChat();
    aiSetPhase("ready", "Connected · Gemini AI Coach");
    aiRenderMessages();
  } catch (error) {
    console.error("FitCheck AI setup:", error);
    aiSetPhase("error", "AI connection needs attention", aiFriendlyError(error));
  }
}

function aiFriendlyError(error) {
  const code = String(error?.code || "");
  const message = String(error?.message || "Unknown AI connection error.");
  if (/app.?check|recaptcha|403/i.test(code + " " + message)) return "Firebase App Check rejected this request. Check the reCAPTCHA Enterprise key and registered web app in Firebase Console.";
  if (/api.?key|api.?not.?enabled|permission|403/i.test(code + " " + message)) return "Firebase AI Logic may not be enabled for this project yet. Open AI Services → AI Logic and finish the Gemini Developer API setup.";
  if (/quota|429|resource.?exhausted/i.test(code + " " + message)) return "The free-tier request limit has been reached for now. Please try again later.";
  if (/network|fetch|offline/i.test(code + " " + message)) return "The connection was interrupted. Check your internet connection and try again.";
  return message.slice(0, 360);
}


function aiUpdateVoiceStatus(message = "") {
  const node = document.getElementById("ai-voice-status");
  if (!node) return;
  if (message) node.textContent = message;
  else if (aiState.listening) node.textContent = "Listening… speak now";
  else if (aiState.speaking) node.textContent = "Speaking your answer…";
  else if (aiState.voiceError) node.textContent = aiState.voiceError;
  else node.textContent = "Tap Talk and ask your question by voice.";
}

function aiStopSpeaking() {
  if ("speechSynthesis" in window) {
    try { window.speechSynthesis.cancel(); } catch (_) {}
  }
  aiState.speaking = false;
  aiUpdateVoiceStatus();
}

function aiScheduleVoiceRestart(delay = 400) {
  if (!aiState.autoVoiceSession || aiState.busy || aiState.listening) return;
  if (aiState.voiceRestartTimer) window.clearTimeout(aiState.voiceRestartTimer);
  aiState.voiceRestartTimer = window.setTimeout(() => {
    aiState.voiceRestartTimer = null;
    if (aiState.autoVoiceSession && !aiState.busy && !aiState.listening) {
      aiStartVoiceInput();
    }
  }, delay);
}

function aiSpeakAnswer(text) {
  // Never speak during ordinary text chat. Audio is opt-in per active Talk session.
  if (!aiState.autoVoiceSession || !aiState.voiceReplies || !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined" || !text) return false;

  aiStopSpeaking();
  const language = document.getElementById("ai-voice-language")?.value || "hi-IN";
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = /[\u0900-\u097F]/.test(text) ? "hi-IN" : language;
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.onstart = () => {
    aiState.speaking = true;
    aiUpdateVoiceStatus();
  };
  utterance.onend = () => {
    aiState.speaking = false;
    aiUpdateVoiceStatus(aiState.autoVoiceSession
      ? "Reply finished. Listening again…"
      : "Done speaking.");
    if (aiState.autoVoiceSession) aiScheduleVoiceRestart(450);
  };
  utterance.onerror = () => {
    aiState.speaking = false;
    if (aiState.autoVoiceSession) {
      aiUpdateVoiceStatus("Voice playback stopped. Restarting microphone…");
      aiScheduleVoiceRestart(500);
    } else {
      aiUpdateVoiceStatus("Voice playback is unavailable on this device.");
    }
  };

  try {
    window.speechSynthesis.speak(utterance);
    return true;
  } catch (error) {
    console.warn("FitCheck voice playback could not start:", error);
    aiState.speaking = false;
    aiUpdateVoiceStatus("Voice playback is unavailable. Listening will continue…");
    return false;
  }
}

function aiStartVoiceInput() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    aiState.autoVoiceSession = false;
    aiState.voiceError = "Voice input is not supported in this browser. Try the latest Chrome.";
    aiSetPhase("ready", "Voice input unavailable");
    aiUpdateVoiceStatus();
    return;
  }
  if (!aiState.autoVoiceSession || aiState.listening || aiState.busy) return;

  if (aiState.voiceRestartTimer) {
    window.clearTimeout(aiState.voiceRestartTimer);
    aiState.voiceRestartTimer = null;
  }
  aiStopSpeaking();

  try {
    const recognition = new Recognition();
    recognition.lang = document.getElementById("ai-voice-language")?.value || "hi-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    aiState.recognition = recognition;
    aiState.voiceTranscript = "";
    aiState.voiceError = "";
    aiState.listening = true;
    aiSetPhase("ready", "Listening…");
    aiUpdateVoiceStatus();

    recognition.onresult = event => {
      const transcript = Array.from(event.results || [])
        .filter(result => result.isFinal)
        .map(result => result[0]?.transcript || "")
        .join(" ")
        .trim();
      if (transcript) aiState.voiceTranscript = transcript;
    };

    recognition.onerror = event => {
      const errors = {
        "not-allowed": "Microphone permission denied. Allow mic access in Chrome.",
        "service-not-allowed": "Speech service is blocked by the browser.",
        "no-speech": "No speech detected. Listening again…",
        "network": "Voice recognition needs an internet connection. Voice mode paused.",
        "audio-capture": "No microphone was found. Check your device input."
      };
      aiState.voiceError = errors[event.error] || "Voice input stopped. Please try again.";
      if (event.error !== "no-speech") {
        aiState.autoVoiceSession = false;
        aiSetPhase("ready", "Voice input paused");
      }
      aiUpdateVoiceStatus();
    };

    recognition.onend = () => {
      aiState.listening = false;
      aiState.recognition = null;
      const shouldContinue = aiState.autoVoiceSession;
      const transcript = aiState.voiceTranscript.trim();
      aiState.voiceTranscript = "";

      if (!shouldContinue) {
        aiSetPhase("ready", "Voice conversation stopped");
        return;
      }
      if (transcript) {
        aiState.voiceError = "";
        aiSetPhase("ready", "Connected · Gemini AI Coach");
        aiUpdateVoiceStatus("Heard: " + transcript);
        aiSend(transcript);
      } else if (aiState.voiceError) {
        const message = aiState.voiceError;
        aiState.voiceError = "";
        if (message.startsWith("No speech detected")) {
          aiUpdateVoiceStatus(message);
          aiScheduleVoiceRestart(650);
        } else {
          aiState.autoVoiceSession = false;
          aiSetPhase("ready", "Voice input paused");
          aiUpdateVoiceStatus(message);
        }
      } else {
        aiUpdateVoiceStatus("I didn't catch that. Listening again…");
        aiScheduleVoiceRestart(500);
      }
    };

    recognition.start();
  } catch (error) {
    aiState.listening = false;
    aiState.recognition = null;
    aiState.autoVoiceSession = false;
    aiState.voiceError = "Could not start the microphone. Check browser permission and try again.";
    aiSetPhase("ready", "Voice input paused");
    aiUpdateVoiceStatus();
  }
}

function aiToggleVoiceInput() {
  if (aiState.autoVoiceSession) {
    aiState.autoVoiceSession = false;
    if (aiState.voiceRestartTimer) {
      window.clearTimeout(aiState.voiceRestartTimer);
      aiState.voiceRestartTimer = null;
    }
    const recognition = aiState.recognition;
    aiState.recognition = null;
    aiState.listening = false;
    aiState.voiceTranscript = "";
    if (recognition) {
      try { recognition.abort(); } catch (_) {}
    }
    aiStopSpeaking();
    aiSetPhase("ready", "Voice conversation stopped");
    aiUpdateVoiceStatus("Voice conversation stopped.");
    return;
  }

  aiState.autoVoiceSession = true;
  aiState.voiceError = "";
  aiSetPhase("ready", "Starting voice conversation…");
  aiUpdateVoiceStatus("Starting microphone…");
  aiStartVoiceInput();
}

function aiBuildLogPrompt(message) {
  const today=aiLocalDateKey();
  const now=new Date();
  const localTime=String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
  const allFoods=(window.FITCHECK_FOOD_LIBRARY||[]).concat(window.FitCheckBridge?.getState?.()?.customFoods||[]);
  const stopWords=new Set(["today","yesterday","ate","eat","eaten","had","have","having","drank","drink","drunk","some","with","and","the","one","two","three","for","my","i","me","this","that","small","large","medium","bowl","plate","piece","pieces","glass","cup","serving"]);
  const singularize=word=>word.endsWith("ies")?word.slice(0,-3)+"y":word.endsWith("es")?word.slice(0,-2):word.endsWith("s")?word.slice(0,-1):word;
  const queryTokens=[...new Set(String(message||"").toLowerCase().normalize("NFKD").replace(/[^a-z0-9\\s-]/g," ").split(/\\s+/).filter(word=>word.length>2&&!stopWords.has(word)).flatMap(word=>[word,singularize(word)]))];
  const rankedFoods=allFoods.map(food=>{
    const name=String(food.name||"").toLowerCase().normalize("NFKD").replace(/[^a-z0-9\\s-]/g," ");
    const nameTokens=name.split(/\\s+/).filter(Boolean);
    let score=String(message||"").toLowerCase().includes(name)?100:0;
    queryTokens.forEach(token=>{if(nameTokens.includes(token))score+=4;else if(name.includes(token))score+=2;});
    return {food,score};
  }).filter(item=>item.score>0).sort((a,b)=>b.score-a.score).slice(0,50).map(item=>item.food);
  const selectedFoods=rankedFoods.length?rankedFoods:allFoods.slice(0,60);
  const library=selectedFoods.map(food=>({name:food.name,serving:food.serving,calories:food.calories,protein:food.protein,carbs:food.carbs,fat:food.fat}));
  return [
    "You are handling FitCheck logging requests. Return ONLY one valid JSON object, with no markdown or code fences.",
    "Schema: {\"reply\":\"short natural-language answer\",\"actions\":[...]}. Use an empty actions array when the user asks a question, requests advice, discusses a plan, or has not clearly reported something already consumed or a workout already completed.",
    "Only act on the CURRENT user message. Do not repeat or infer logging from earlier chat messages. Never invent a meal, drink, exercise, date, portion, sets, reps or weight.",
    "Local date is "+today+" and local time is "+localTime+". Use these for today/now. Convert clear relative dates such as yesterday using this local date. Date format YYYY-MM-DD. Use current local time for a meal if no time is given.",
    "Allowed actions:",
    "1) Meal: {type:'meal',name,category,date,time,calories,protein,carbs,fat}. Category must be Breakfast, Lunch, Snack or Dinner. Calories, protein, carbs and fat must all be numeric totals for the stated portion. Use the food reference below when a match exists; scale values for stated portions. For common foods with a conventional serving, you may use that serving and explicitly say it is an estimate. If the amount is too ambiguous to estimate responsibly, ask one concise question and do not create that meal action. Calorie-containing drinks such as milk, juice, tea, lassi or shakes are meal actions (usually Snack), not water.",
    "2) Water: {type:'water',ml,date}. Only plain drinking water belongs here. Use exact stated volume; for one glass use 250 ml and say it is an estimate. Never treat milk, tea, juice or shakes as plain water.",
    "3) Completed workout: {type:'workout',name,muscle,date,duration,notes,exercises:[{name,sets:[{reps,weight}]}]}. Muscle must be Chest, Back, Shoulders, Biceps, Triceps, Legs, Core, Full body, Cardio or Other. Include only exercises the user says they actually performed. Include sets only when supplied or unmistakable. When sets/reps/load were not stated, use an empty sets array so the exercise name is logged without invented performance numbers. Use 0 duration if not supplied.",
    "Keep actions to at most 10. Prepare actions for a review card; never claim an entry was saved or imply the log has changed. The user must explicitly confirm before the app writes anything. If quantity or exercise identity is unclear, ask instead of guessing. Do not log workout plans as completed workouts.",
    "Food reference (best matches searched across the full FitCheck library and custom foods; values are for the stated serving): "+JSON.stringify(library),
    "CURRENT USER MESSAGE: "+message
  ].join("\n");
}
function aiParseLogResponse(raw) {
  const source=String(raw||"").trim();
  const candidates=[source.replace(/^\uFEFF/,"")];
  const fence=String.fromCharCode(96).repeat(3);
  const fenced=source.match(new RegExp(fence+"(?:json)?\\s*([\\s\\S]*?)\\s*"+fence,"i"));
  if(fenced)candidates.push(fenced[1].trim());
  const first=source.indexOf("{"),last=source.lastIndexOf("}");
  if(first>=0&&last>first)candidates.push(source.slice(first,last+1));
  for(const candidate of candidates){
    try{
      const parsed=JSON.parse(candidate);
      if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed))return parsed;
    }catch(_){}
  }
  return null;
}
function aiFormatSavedResult(result) {
  const lines = [];
  if (result.meals) lines.push(result.meals + " food/drink entr" + (result.meals === 1 ? "y" : "ies"));
  if (result.waterMl) lines.push(Math.round(result.waterMl) + " ml water");
  if (result.workoutSessions) lines.push(result.workoutSessions + " workout session" + (result.workoutSessions === 1 ? "" : "s") + (result.exercises ? " with " + result.exercises + " exercise" + (result.exercises === 1 ? "" : "s") : ""));
  if (!lines.length) return result.saveFailed ? "FitCheck could not save because browser storage is unavailable or full. Your existing records were kept." : (result.skipped ? "I couldn't safely save the unclear item. Please add the portion size or workout details and try again." : "");
  let sentence = "Saved to FitCheck: " + lines.join(", ") + ".";
  if (result.unmeasuredExercises) sentence += " Sets, reps and weights were left blank for " + result.unmeasuredExercises + " exercise(s) because you did not mention them.";
  if (result.skipped) sentence += " " + result.skipped + " unclear item(s) were not saved.";
  return sentence;
}
async function aiSend(text) {
  const message = String(text || "").trim().slice(0, 1200);
  if (!message || aiState.busy) return;
  if (aiState.messages.some(item => item.role === "assistant" && item.pendingActions?.length)) {
    aiState.messages.push({ role: "assistant", text: "Please confirm or cancel the pending FitCheck update above before sending another logging request." });
    aiRenderMessages();
    return;
  }
  if (!aiState.model || !aiState.chat) {
    aiState.messages.push({ role: "assistant", text: "The AI connection is not ready yet. Complete the Firebase AI Logic and App Check setup shown on this page, then refresh FitCheck." });
    aiRenderMessages();
    return;
  }
  const shareData = Boolean(document.getElementById("ai-use-data")?.checked);
  const prompt = aiBuildLogPrompt(message) + "\n\n" + aiBuildProfileContext() + (shareData ? "\n\n" + aiBuildContext() : "");
  aiState.messages.push({ role: "user", text: message });
  aiState.messages.push({ role: "assistant", text: "" });
  aiState.busy = true;
  aiRenderMessages();
  aiSetPhase("ready", "Understanding your update…");
  try {
    const streamResult = await aiState.chat.sendMessageStream(prompt);
    let raw = "";
    for await (const chunk of streamResult.stream) raw += chunk.text() || "";
    if (!raw.trim()) {
      const finalResponse = await streamResult.response;
      raw = finalResponse?.text?.() || "";
    }
    const parsed = aiParseLogResponse(raw);
    let answer = "";
    let pendingActions = [];
    if (parsed) {
      answer = String(parsed.reply || "").trim();
      const actions = Array.isArray(parsed.actions) ? parsed.actions.slice(0,12) : [];
      const preview = window.FitCheckBridge?.previewAIEntries?.(actions) || [];
      if (preview.length) {
        pendingActions = actions.filter(action => action && typeof action === "object");
        if (!answer) answer = "I’ve prepared these updates. Review them below before they are added to FitCheck.";
      } else {
        if (actions.length) answer = [answer, "I couldn't prepare a safe log entry from those details, so nothing was saved. Please clarify the portion or workout details."].filter(Boolean).join("\n\n");
        if (!answer) answer = "I understood your message, but no clear food, water or completed-workout entry was ready to save.";
      }
    } else {
      answer = raw.trim() || "I couldn't form a reply this time. Please try asking in a different way.";
    }
    const liveReply = aiState.messages[aiState.messages.length - 1];
    if (liveReply?.role === "assistant") {
      liveReply.text = answer;
      liveReply.pendingActions = pendingActions.length ? pendingActions : null;
      liveReply.canUndo = false;
    } else aiState.messages.push({ role: "assistant", text: answer, pendingActions });
    aiSpeakAnswer(answer);
  } catch (error) {
    console.error("FitCheck AI request:", error);
    const lastMessage = aiState.messages[aiState.messages.length - 1];
    if (lastMessage?.role === "assistant" && !lastMessage.text) lastMessage.text = aiFriendlyError(error);
    else aiState.messages.push({ role: "assistant", text: aiFriendlyError(error) });
  } finally {
    aiState.busy = false;
    aiSetPhase("ready", "Connected · Fast Gemini AI Coach");
    aiRenderMessages();
    if (aiState.autoVoiceSession && (!aiState.voiceReplies || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined")) {
      aiScheduleVoiceRestart(450);
    }
  }
}
document.addEventListener("submit", event => {
  if (event.target?.id !== "ai-chat-form") return;
  event.preventDefault();
  const input = document.getElementById("ai-message-input");
  const text = input?.value || "";
  if (input) input.value = "";
  aiSend(text);
});

document.addEventListener("click", event => {
  const clickTarget = event.target && event.target.nodeType === 1 ? event.target : event.target?.parentElement;
  if (!clickTarget) return;
  try {
  if (clickTarget.closest("[data-ai-confirm]")) {
    const pending = [...aiState.messages].reverse().find(message => message.role === "assistant" && message.pendingActions?.length);
    if (!pending) return;
    const result = window.FitCheckBridge?.addAIEntries?.(pending.pendingActions);
    pending.pendingActions = null;
    const confirmation = result ? aiFormatSavedResult(result) : "";
    pending.canUndo = Boolean(result?.canUndo);
    if (confirmation) pending.text = [pending.text, confirmation].filter(Boolean).join("\n\n");
    else if (result?.saveFailed) pending.text += "\n\nFitCheck could not save this update because browser storage is unavailable or full. Your existing records were kept.";
    else pending.text += "\n\nNo valid entries were saved. Please check the details and try again.";
    aiRenderMessages();
    return;
  }
  if (clickTarget.closest("[data-ai-cancel]")) {
    const pending = [...aiState.messages].reverse().find(message => message.role === "assistant" && message.pendingActions?.length);
    if (pending) {
      pending.pendingActions = null;
      pending.text += "\n\nCancelled. Nothing was added to your FitCheck records.";
      aiRenderMessages();
    }
    return;
  }
  if (clickTarget.closest("[data-ai-undo]")) {
    const restored = window.FitCheckBridge?.undoLastAIEntries?.();
    aiState.messages.forEach(message => { message.canUndo = false; });
    let latest = null;
    for (let i = aiState.messages.length - 1; i >= 0; i--) {
      if (aiState.messages[i].role === "assistant") { latest = aiState.messages[i]; break; }
    }
    if (restored && latest) latest.text += "\n\n↶ Your last AI-saved update was undone.";
    if (!restored && latest) latest.text += "\n\nThis Undo is no longer available because the log changed after that save.";
    aiRenderMessages();
    return;
  }
  if (clickTarget.closest("#ai-voice-button")) {
    aiToggleVoiceInput();
    return;
  }
  const promptButton = clickTarget.closest("[data-ai-prompt]");
  if (promptButton) {
    aiSend(promptButton.dataset.aiPrompt);
    return;
  }
  if (clickTarget.closest("#ai-clear-button")) {
    if (aiState.busy) return;
    aiState.messages = [];
    if (aiState.model) aiState.chat = aiState.model.startChat();
    aiRenderMessages();
  }
  } catch (error) {
    console.error("FitCheck AI action failed:", error);
    aiUpdateVoiceStatus("That action couldn't complete. Please try again.");
  }
});

document.addEventListener("change", event => {
  if (event.target?.id === "ai-voice-replies") {
    aiState.voiceReplies = Boolean(event.target.checked);
    if (!aiState.voiceReplies) aiStopSpeaking();
  }
});

document.addEventListener("input", event => {
  if (event.target?.id !== "ai-message-input") return;
  const send = document.getElementById("ai-send-button");
  if (send) send.disabled = aiState.phase !== "ready" || aiState.busy || !event.target.value.trim();
});

window.FitCheckAI = { renderPage: aiRenderPage, send: aiSend, getStatus: () => ({ phase: aiState.phase, status: aiState.status }) };
aiState.initPromise = aiInitialise();
