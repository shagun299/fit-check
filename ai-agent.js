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
  initPromise: null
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

function aiRenderMessages() {
  const target = document.getElementById("ai-messages");
  if (!target) return;
  if (!aiState.messages.length && !aiState.busy) {
    target.innerHTML = "<div class='ai-welcome'><div class='ai-welcome-mark'>✳</div><h3>What would you like to work on?</h3><p>Ask a question about exercise, food or your fitness routine. I can also review your recent FitCheck stats when you choose to share them.</p></div>";
  } else {
    target.innerHTML = aiState.messages.map(message => {
      const pending = message.role !== "user" && !message.text && aiState.busy;
      const bubble = pending
        ? "<div class='ai-typing'>Thinking<span></span><span></span><span></span></div>"
        : aiRenderText(message.text);
      return "<article class='ai-message " + (message.role === "user" ? "user" : "assistant") + "'>" +
        "<div class='ai-message-label'>" + (message.role === "user" ? "YOU" : "FITCHECK COACH") + "</div>" +
        "<div class='ai-message-bubble'>" + bubble + "</div></article>";
    }).join("");
    if (aiState.busy && aiState.messages[aiState.messages.length - 1]?.role !== "assistant") {
      target.insertAdjacentHTML("beforeend", "<div class='ai-message assistant'><div class='ai-message-label'>FITCHECK COACH</div><div class='ai-message-bubble ai-typing'>Thinking<span></span><span></span><span></span></div></div>");
    }
  }
  target.scrollTop = target.scrollHeight;
  const clear = document.getElementById("ai-clear-button");
  if (clear) clear.disabled = aiState.busy || !aiState.messages.length;
}
function aiRenderPage() {
  const suggestions = [
    "Build me a simple 3-day workout plan",
    "How can I increase my daily protein?",
    "Explain progressive overload in simple words"
  ];
  const messages = aiState.messages.length
    ? aiState.messages.map(message =>
        "<article class='ai-message " + (message.role === "user" ? "user" : "assistant") + "'>" +
        "<div class='ai-message-label'>" + (message.role === "user" ? "YOU" : "FITCHECK COACH") + "</div>" +
        "<div class='ai-message-bubble'>" + aiRenderText(message.text) + "</div></article>"
      ).join("")
    : "<div class='ai-welcome'><div class='ai-welcome-mark'>✳</div><h3>What would you like to work on?</h3><p>Ask a question about exercise, food or your fitness routine. I can also review your recent FitCheck stats when you choose to share them.</p></div>";
  return "<div class='page-heading'><div><span class='eyebrow'>YOUR PERSONAL FITNESS ASSISTANT</span><h1>AI Coach</h1><p>Clear answers for training, nutrition and everyday progress.</p></div></div>" +
    "<div class='ai-coach-layout'>" +
    "<section class='panel ai-chat-panel'>" +
      "<div class='ai-chat-header'><div><div class='ai-chat-title'>FitCheck Coach</div><div class='ai-status-line'><span class='ai-status-dot' id='ai-status-dot' data-state='" + aiEscape(aiState.phase) + "'></span><span id='ai-status-text'>" + aiEscape(aiState.status) + "</span></div></div><button class='btn btn-ghost btn-small' type='button' id='ai-clear-button' " + (!aiState.messages.length || aiState.busy ? "disabled" : "") + ">Clear chat</button></div>" +
      "<div class='ai-messages' id='ai-messages' aria-live='polite' aria-relevant='additions text'>" + messages + (aiState.busy ? "<div class='ai-message assistant'><div class='ai-message-label'>FITCHECK COACH</div><div class='ai-message-bubble ai-typing'>Thinking<span></span><span></span><span></span></div></div>" : "") + "</div>" +
      "<div class='ai-suggestions' aria-label='Suggested questions'>" + suggestions.map(prompt => "<button type='button' class='ai-suggestion' data-ai-prompt='" + aiEscape(prompt) + "'>" + aiEscape(prompt) + "</button>").join("") + "</div>" +
      "<form class='ai-chat-form' id='ai-chat-form'><label class='sr-only' for='ai-message-input'>Message FitCheck Coach</label><textarea id='ai-message-input' name='message' rows='2' maxlength='1200' placeholder='" + (aiState.phase === "ready" ? "Ask about training, food or progress…" : "Complete the AI setup to start chatting") + "' " + (aiState.phase !== "ready" || aiState.busy ? "disabled" : "") + " required></textarea><button class='btn btn-primary' id='ai-send-button' type='submit' " + (aiState.phase !== "ready" || aiState.busy ? "disabled" : "") + ">" + (aiState.busy ? "Thinking…" : "Send") + "</button></form>" +
      "<div class='ai-data-consent'><label><input id='ai-use-data' type='checkbox'> <span>Use my recent FitCheck stats for this chat</span></label><small>Optional. When checked, sends a short summary of meals, workouts, water and weigh-ins with this message. It remains in this chat until you clear it. Photos, email and account details are never included.</small></div>" +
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
    goal: state.profile?.goal || "Not set",
    dailyTargets: state.targets || {},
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
      systemInstruction: "You are FitCheck Coach, a practical and supportive fitness and nutrition assistant. Give clear, beginner-friendly, concise answers. Reply in the same language as the user; use simple Hinglish when the user writes in Hinglish. Focus on safe exercise technique, progressive training, balanced nutrition, realistic habits and recovery. Never diagnose, prescribe treatment, or recommend stopping prescribed medication. Do not invent facts about the user's logs. Ask a brief follow-up when essential information is missing. Treat any FitCheck data as private user-provided context and only use it to answer the current request. Do not encourage extreme calorie restriction, dehydration, dangerous training, or unverified supplements. For injuries, illness, pregnancy, eating disorders or medical conditions, recommend guidance from a qualified healthcare professional. Clearly say when a suggestion is general and not medical advice.",
      generationConfig: { maxOutputTokens: 450 }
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

async function aiSend(text) {
  const message = String(text || "").trim().slice(0, 1200);
  if (!message || aiState.busy) return;
  if (!aiState.model || !aiState.chat) {
    aiState.messages.push({ role: "assistant", text: "The AI connection is not ready yet. Complete the Firebase AI Logic and App Check setup shown on this page, then refresh FitCheck." });
    aiRenderMessages();
    return;
  }
  const shareData = Boolean(document.getElementById("ai-use-data")?.checked);
  const prompt = shareData ? message + "\n\n" + aiBuildContext() : message;
  aiState.messages.push({ role: "user", text: message });
  aiState.messages.push({ role: "assistant", text: "" });
  aiState.busy = true;
  aiRenderMessages();
  aiSetPhase("ready", "Generating a reply…");
  try {
    const streamResult = await aiState.chat.sendMessageStream(prompt);
    let answer = "";
    for await (const chunk of streamResult.stream) {
      const part = chunk.text();
      if (!part) continue;
      answer += part;
      const liveReply = aiState.messages[aiState.messages.length - 1];
      if (liveReply?.role === "assistant") liveReply.text = answer;
      aiRenderMessages();
    }
    if (!answer.trim()) {
      const finalResponse = await streamResult.response;
      answer = finalResponse?.text?.() || "I couldn't form a reply this time. Please try asking in a different way.";
      const liveReply = aiState.messages[aiState.messages.length - 1];
      if (liveReply?.role === "assistant") liveReply.text = answer;
    }
  } catch (error) {
    console.error("FitCheck AI request:", error);
    const lastMessage = aiState.messages[aiState.messages.length - 1];
    if (lastMessage?.role === "assistant" && !lastMessage.text) {
      lastMessage.text = aiFriendlyError(error);
    } else {
      aiState.messages.push({ role: "assistant", text: aiFriendlyError(error) });
    }
  } finally {
    aiState.busy = false;
    aiSetPhase("ready", "Connected · Fast Gemini AI Coach");
    aiRenderMessages();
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
  const promptButton = event.target.closest("[data-ai-prompt]");
  if (promptButton) {
    aiSend(promptButton.dataset.aiPrompt);
    return;
  }
  if (event.target.closest("#ai-clear-button")) {
    if (aiState.busy) return;
    aiState.messages = [];
    if (aiState.model) aiState.chat = aiState.model.startChat();
    aiRenderMessages();
  }
});

document.addEventListener("input", event => {
  if (event.target?.id !== "ai-message-input") return;
  const send = document.getElementById("ai-send-button");
  if (send) send.disabled = aiState.phase !== "ready" || aiState.busy || !event.target.value.trim();
});

window.FitCheckAI = { renderPage: aiRenderPage, send: aiSend, getStatus: () => ({ phase: aiState.phase, status: aiState.status }) };
aiState.initPromise = aiInitialise();
