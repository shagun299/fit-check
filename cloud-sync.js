/* Firebase Google sign-in, offline-aware sync, conflict resolution and backup metadata.
   Firestore stores one private state document per Google account. Changes are also
   persisted locally first; cloud sync is a retryable layer on top of that local copy. */
const FITCHECK_FIREBASE_VERSION = "13.1.0";
const CLOUD_OWNER_KEY = "fitcheck-cloud-owner";
const CLOUD_QUEUE_KEY = "fitcheck-cloud-pending";
const CLOUD_BASE_KEY = "fitcheck-cloud-base";
const CLOUD_LAST_SYNC_KEY = "fitcheck-cloud-last-synced";
const CLOUD_CLIENT_KEY = "fitcheck-cloud-client";
const CONFIG = window.FITCHECK_FIREBASE_CONFIG || {};
const REQUIRED = ["apiKey","authDomain","projectId","appId"];
const isConfigured = REQUIRED.every(key => {
  const value = String(CONFIG[key] || "");
  return value && !/PASTE_|YOUR_PROJECT|REPLACE_ME/i.test(value);
});
const bridge = window.FitCheckBridge;
const cloudCore = window.FitCheckCloudCore;
let auth, db, storage, currentUser, dataRef, unsubscribeSnapshot;
let queueTimer = null;
let isWriting = false;
let isBootstrapping = false;
let syncReady = false;
let dirty = false;
let applyingRemote = false;
let lastFingerprint = "";
let lastRemoteState = null;
let lastSyncedAt = 0;
let pendingPhotoUploads = 0;
let syncError = "";
let uiStatus = { title: "Checking cloud setup…", description: "Preparing your private FitCheck account.", mode: "local" };

function cloneData(value) { return JSON.parse(JSON.stringify(value)); }
function fingerprint(value) {
  const copy = cloneData(value || {});
  copy.progressPhotos = (copy.progressPhotos || []).map(photo => ({
    id: photo.id, date: photo.date, label: photo.label, url: photo.url || ""
  }));
  return cloudCore ? cloudCore.stableStringify(copy) : JSON.stringify(copy);
}
function safeRead(key) {
  try { return localStorage.getItem(key); } catch (_) { return null; }
}
function safeWrite(key, value) {
  try { localStorage.setItem(key, value); return true; }
  catch (error) { console.warn("FitCheck could not persist sync metadata:", error); return false; }
}
function readJson(key) {
  try { return JSON.parse(safeRead(key) || "null"); } catch (_) { return null; }
}
function getClientId() {
  let id = safeRead(CLOUD_CLIENT_KEY);
  if (!id) {
    id = window.crypto?.randomUUID?.() || ("fc-" + Date.now().toString(36) + Math.random().toString(36).slice(2));
    safeWrite(CLOUD_CLIENT_KEY, id);
  }
  return id;
}
const clientId = getClientId();
function formatTime(timestamp) {
  if (!timestamp) return "Not synced yet";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Not synced yet";
  return date.toLocaleString("en-IN", { day:"numeric", month:"short", year:"numeric", hour:"numeric", minute:"2-digit" });
}
function loadLastSync(uid) {
  const saved = readJson(CLOUD_LAST_SYNC_KEY);
  lastSyncedAt = saved && saved.uid === uid ? Number(saved.at) || 0 : 0;
}
function saveLastSync(uid, timestamp = Date.now()) {
  lastSyncedAt = timestamp;
  safeWrite(CLOUD_LAST_SYNC_KEY, JSON.stringify({ uid, at: timestamp }));
}
function loadQueue(uid) {
  const saved = readJson(CLOUD_QUEUE_KEY);
  return saved && saved.uid === uid ? saved : null;
}
function persistQueue(reason = "local-change") {
  if (!currentUser) return;
  safeWrite(CLOUD_QUEUE_KEY, JSON.stringify({
    uid: currentUser.uid,
    queuedAt: Date.now(),
    reason,
    clientId
  }));
}
function clearQueue(uid = currentUser?.uid) {
  const saved = readJson(CLOUD_QUEUE_KEY);
  if (!saved || !uid || saved.uid === uid) {
    try { localStorage.removeItem(CLOUD_QUEUE_KEY); } catch (_) {}
  }
}
function stripPhotoData(value) {
  const copy = cloneData(value || {});
  copy.progressPhotos = (copy.progressPhotos || []).map(photo => ({
    id: photo.id, date: photo.date, label: photo.label, url: photo.url || ""
  }));
  return copy;
}
function saveBaseline(value, uid = currentUser?.uid) {
  if (!uid) return;
  try {
    const snapshot = stripPhotoData(value);
    safeWrite(CLOUD_BASE_KEY, JSON.stringify({ uid, state: snapshot }));
  } catch (error) {
    console.warn("FitCheck could not save the local merge baseline:", error);
  }
}
function loadBaseline(uid) {
  const saved = readJson(CLOUD_BASE_KEY);
  return saved && saved.uid === uid && saved.state ? saved.state : null;
}
function hasLocalData(value) {
  const d = value || {};
  return Boolean(
    (d.profile && (d.profile.name || d.profile.height || d.profile.currentWeight)) ||
    ["meals","workouts","weighIns","reminders","routines","savedMeals","customFoods","plannedMeals","measurements","progressPhotos"]
      .some(key => Array.isArray(d[key]) && d[key].length) ||
    (d.waterByDate && Object.keys(d.waterByDate).length) ||
    (d.habitChecks && Object.keys(d.habitChecks).length)
  );
}
function mergeLists(localList, cloudList) {
  const result = [], seen = new Set();
  [...(cloudList || []), ...(localList || [])].forEach(item => {
    const key = item && item.id ? String(item.id) : JSON.stringify(item);
    if (!seen.has(key)) { seen.add(key); result.push(item); }
  });
  return result;
}
function mergeStates(local, cloud) {
  const a = local || {}, b = cloud || {};
  const result = { ...bridge.getEmptyState(), ...a, ...b,
    profile: (() => {
      const localProfile = a.profile || {}, cloudProfile = b.profile || {};
      const cloudHasIdentity = Boolean(cloudProfile.name || cloudProfile.height || cloudProfile.currentWeight);
      return { ...localProfile, ...(cloudHasIdentity ? cloudProfile : {}) };
    })(),
    targets: { ...(a.targets || {}), ...(b.targets || {}) },
    waterByDate: { ...(a.waterByDate || {}), ...(b.waterByDate || {}) },
    habitChecks: Object.keys({ ...(a.habitChecks || {}), ...(b.habitChecks || {}) }).reduce((out, day) => {
      out[day] = { ...((a.habitChecks || {})[day] || {}), ...((b.habitChecks || {})[day] || {}) };
      return out;
    }, {})
  };
  ["meals","workouts","weighIns","reminders","routines","savedMeals","customFoods","plannedMeals","measurements","progressPhotos"]
    .forEach(key => { result[key] = mergeLists(a[key], b[key]); });
  return result;
}
function mergeAgainstBaseline(base, local, cloud) {
  if (!cloudCore || !base) return mergeStates(local, cloud);
  return cloudCore.mergeThreeWay(base, local || {}, cloud || {});
}
function hydrateCloudState(value) {
  const state = { ...bridge.getEmptyState(), ...(value || {}) };
  state.progressPhotos = (state.progressPhotos || []).map(photo => ({
    ...photo, url: photo.url || "", data: photo.url || photo.data || ""
  }));
  return state;
}
function pendingForCurrentUser() {
  return Boolean(currentUser && (dirty || loadQueue(currentUser.uid) || pendingPhotoUploads > 0));
}
function updateMeta() {
  const lastNode = document.getElementById("cloud-last-synced");
  const pendingNode = document.getElementById("cloud-pending-state");
  const backupNode = document.getElementById("backup-last-exported");
  if (lastNode) lastNode.textContent = "Last synced: " + formatTime(lastSyncedAt);
  if (pendingNode) {
    pendingNode.textContent = pendingPhotoUploads > 0
      ? pendingPhotoUploads + " progress photo(s) waiting for cloud storage"
      : (pendingForCurrentUser()
        ? (navigator.onLine === false ? "Offline · changes queued on this device" : "Changes waiting to sync")
        : (currentUser ? "All changes synced" : "Local copy is active"));
  }
  if (backupNode) {
    const backupAt = Number(safeRead("fitcheck-last-backup") || 0);
    backupNode.textContent = backupAt ? "Last backup exported: " + formatTime(backupAt) : "No backup exported on this device yet.";
  }
}
function paintStatus(title, description, mode = "local") {
  uiStatus = { title, description, mode };
  const titleNode = document.getElementById("cloud-status-title");
  const descriptionNode = document.getElementById("cloud-status-copy");
  const dot = document.getElementById("cloud-status-dot");
  if (titleNode) titleNode.textContent = title;
  if (descriptionNode) descriptionNode.textContent = description;
  if (dot) dot.dataset.mode = mode;
  const top = document.getElementById("cloud-top-btn");
  if (top) {
    top.textContent = currentUser ? (pendingForCurrentUser() ? (navigator.onLine === false ? "Offline" : "Sync pending") : "✓ Synced") : (isConfigured ? "Connect Google" : "Set up sync");
    top.dataset.cloudAction = currentUser ? "sync-now" : "login";
    top.title = currentUser ? "Sync your FitCheck data" : "Connect your Google account";
  }
  document.querySelectorAll("[data-cloud-action='logout']").forEach(node => node.hidden = !currentUser);
  document.querySelectorAll("[data-cloud-action='sync-now']").forEach(node => {
    if (node.id !== "cloud-top-btn") node.hidden = !currentUser;
  });
  document.querySelectorAll("[data-cloud-action='login']").forEach(node => {
    if (node.id !== "cloud-top-btn") {
      node.textContent = currentUser ? "Connected" : (isConfigured ? "Continue with Google" : "Firebase setup required");
      node.disabled = Boolean(currentUser) || !isConfigured;
    }
  });
  updateMeta();
}
function notify(message) { if (bridge && bridge.notify) bridge.notify(message); }
function stopSnapshot() {
  if (unsubscribeSnapshot) unsubscribeSnapshot();
  unsubscribeSnapshot = null;
}
function photoDataToBlob(dataUrl) {
  const parts = dataUrl.split(",");
  const match = parts[0].match(/data:(.*?);base64/);
  const mime = match ? match[1] : "image/jpeg";
  const binary = atob(parts[1] || "");
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: mime });
}
async function prepareForCloud(snapshot) {
  const copy = cloneData(snapshot);
  const photos = [];
  pendingPhotoUploads = 0;
  for (const photo of copy.progressPhotos || []) {
    try {
      let url = photo.url || "";
      if (!url && photo.data && (photo.data.startsWith("http://") || photo.data.startsWith("https://"))) url = photo.data;
      if (!url && photo.data && photo.data.startsWith("data:")) {
        const { getStorage, ref: storageRef, uploadBytes, getDownloadURL } = await import("https://www.gstatic.com/firebasejs/" + FITCHECK_FIREBASE_VERSION + "/firebase-storage.js");
        storage = storage || getStorage(auth.app);
        const objectRef = storageRef(storage, "users/" + currentUser.uid + "/progress-photos/" + encodeURIComponent(photo.id) + ".jpg");
        await uploadBytes(objectRef, photoDataToBlob(photo.data), { contentType: "image/jpeg" });
        url = await getDownloadURL(objectRef);
        photo.url = url;
      }
      if (url) photos.push({ id: photo.id, date: photo.date, label: photo.label, url });
      else pendingPhotoUploads++;
    } catch (error) {
      console.warn("Progress photo remains on this device until Firebase Storage is available:", error);
      pendingPhotoUploads++;
    }
  }
  copy.progressPhotos = photos;
  const localPhotoState = (snapshot.progressPhotos || []).map(photo => ({
    id: photo.id, date: photo.date, label: photo.label, url: photo.url || ""
  }));
  if (JSON.stringify(photos) !== JSON.stringify(localPhotoState)) {
    const localCopy = cloneData(snapshot);
    localCopy.progressPhotos = (localCopy.progressPhotos || []).map(photo => {
      const found = photos.find(item => item.id === photo.id);
      return found ? { ...photo, url: found.url } : photo;
    });
    applyingRemote = true;
    bridge.applyCloudState(localCopy);
    applyingRemote = false;
  }
  return copy;
}
async function writeCloudState() {
  if (!currentUser || !dataRef || isWriting || !dirty || !syncReady) return;
  if (navigator.onLine === false) {
    persistQueue("offline");
    paintStatus("Offline · changes saved locally", "Your entries are safe on this device. FitCheck will retry when the connection returns.", "offline");
    return;
  }
  isWriting = true;
  const uid = currentUser.uid;
  const starting = bridge.getState();
  try {
    const cloudState = await prepareForCloud(starting);
    await window.FitCheckFirebase.setDoc(dataRef, {
      schemaVersion: 2,
      state: cloudState,
      updatedAt: window.FitCheckFirebase.serverTimestamp(),
      updatedBy: uid,
      clientId
    });
    const currentState = bridge.getState();
    const startingHash = fingerprint(starting);
    const uploadedHash = fingerprint(cloudState);
    lastFingerprint = uploadedHash;
    lastRemoteState = hydrateCloudState(cloudState);
    saveBaseline(lastRemoteState, uid);
    saveLastSync(uid);
    syncError = "";
    const stillChanged = fingerprint(currentState) !== startingHash;
    if (stillChanged) {
      dirty = true;
      persistQueue("changed-during-upload");
    } else {
      dirty = false;
      clearQueue(uid);
    }
    paintStatus(
      pendingPhotoUploads ? "Fitness data synced · photos waiting" : (stillChanged ? "New changes waiting to sync" : "Cloud sync is up to date"),
      pendingPhotoUploads
        ? "Your profile, food and workouts are saved. " + pendingPhotoUploads + " progress photo(s) remain on this device until Firebase Storage is available."
        : (stillChanged ? "Another change was made while syncing. It is queued for the next upload." : "Signed in as " + currentUser.email + " · Last sync " + formatTime(lastSyncedAt) + "."),
      pendingPhotoUploads ? "warning" : (stillChanged ? "syncing" : "online")
    );
    if (stillChanged) queueSync(250);
  } catch (error) {
    syncError = error?.message || "Connection issue";
    dirty = true;
    persistQueue("upload-failed");
    console.error("FitCheck cloud sync failed:", error);
    paintStatus("Cloud sync paused · local copy safe", syncError + ". Your changes are queued and will retry when the connection is available.", "warning");
  } finally {
    isWriting = false;
  }
}
function queueSync(delay = 850) {
  if (!currentUser || applyingRemote) return;
  dirty = true;
  if (!syncReady) {
    persistQueue("change-during-account-check");
    paintStatus("Preparing sync queue…", "Your changes are saved locally while FitCheck checks the latest cloud copy.", "syncing");
    return;
  }
  persistQueue(navigator.onLine === false ? "offline" : "local-change");
  if (navigator.onLine === false) {
    paintStatus("Offline · changes saved locally", "Your changes are queued on this device and will sync automatically after reconnecting.", "offline");
    return;
  }
  paintStatus("Syncing your changes…", "Your latest entries are queued for secure upload.", "syncing");
  clearTimeout(queueTimer);
  queueTimer = setTimeout(writeCloudState, Math.max(0, delay));
}
function preserveLocalPhotos(local, merged) {
  const localOnlyPhotos = (local.progressPhotos || []).filter(photo =>
    !photo.url && typeof photo.data === "string" && photo.data.startsWith("data:")
  );
  if (!localOnlyPhotos.length) return merged;
  return {
    ...merged,
    progressPhotos: mergeLists(localOnlyPhotos, merged.progressPhotos || [])
  };
}
async function attachRemoteListener() {
  if (!dataRef || !currentUser) return;
  stopSnapshot();
  const { onSnapshot } = window.FitCheckFirebase;
  unsubscribeSnapshot = onSnapshot(dataRef, snapshot => {
    if (!snapshot.exists()) return;
    const snapshotData = snapshot.data() || {};
    const remote = hydrateCloudState(snapshotData.state);
    const remoteTimestamp = snapshotData.updatedAt?.toMillis?.();
    if (remoteTimestamp && remoteTimestamp > lastSyncedAt) saveLastSync(currentUser.uid, remoteTimestamp);
    const local = bridge.getState();
    const remoteHash = fingerprint(remote);
    if (remoteHash === fingerprint(local)) {
      lastFingerprint = remoteHash;
      lastRemoteState = remote;
      saveBaseline(remote);
      dirty = false;
      clearQueue();
      if (!lastSyncedAt) saveLastSync(currentUser.uid);
      paintStatus("Cloud sync is up to date", "Latest records are saved to your Google account.", "online");
      return;
    }
    if (remoteHash === lastFingerprint) return;

    const base = lastRemoteState || loadBaseline(currentUser.uid);
    const merged = preserveLocalPhotos(local, mergeAgainstBaseline(base, local, remote));
    const needsUpload = fingerprint(merged) !== remoteHash;
    applyingRemote = true;
    bridge.applyCloudState(merged);
    applyingRemote = false;

    lastRemoteState = remote;
    lastFingerprint = remoteHash;
    saveBaseline(remote);
    if (needsUpload) {
      dirty = true;
      persistQueue("conflict-merge");
      paintStatus("Changes from your devices merged", "Different-device updates were combined. Where the same field changed on both devices, this device's edit was kept and queued.", "syncing");
      queueSync(350);
    } else {
      dirty = false;
      clearQueue();
      if (!lastSyncedAt) saveLastSync(currentUser.uid);
      paintStatus("Latest changes received", "Your other device's updates are now available here.", "online");
    }
  }, error => {
    syncError = error?.message || "Connection interrupted";
    dirty = true;
    persistQueue("listener-error");
    paintStatus("Sync connection interrupted", syncError + " · Your local data is still available and queued.", "warning");
  });
}
async function runUserSync(user) {
  stopSnapshot();
  currentUser = user;
  syncReady = false;
  dirty = false;
  loadLastSync(user.uid);
  paintStatus("Connecting your account…", "Checking local changes and your latest cloud backup.", "syncing");

  const previousOwner = safeRead(CLOUD_OWNER_KEY);
  const differentOwner = Boolean(previousOwner && previousOwner !== user.uid);
  if (differentOwner) {
    clearQueue(previousOwner);
    try { localStorage.removeItem(CLOUD_BASE_KEY); localStorage.removeItem(CLOUD_LAST_SYNC_KEY); } catch (_) {}
    lastSyncedAt = 0;
  }

  const { doc, getDoc } = window.FitCheckFirebase;
  dataRef = doc(db, "users", user.uid, "fitcheck", "main");
  const snap = await getDoc(dataRef);
  const localState = differentOwner ? bridge.getEmptyState() : bridge.getState();
  const remote = snap.exists()
    ? hydrateCloudState((snap.data() || {}).state)
    : bridge.getEmptyState();
  const baseline = loadBaseline(user.uid);
  const pending = loadQueue(user.uid);
  const nextState = snap.exists()
    ? mergeAgainstBaseline(baseline, localState, remote)
    : localState;

  applyingRemote = true;
  bridge.applyCloudState(preserveLocalPhotos(localState, nextState));
  applyingRemote = false;
  safeWrite(CLOUD_OWNER_KEY, user.uid);

  lastRemoteState = remote;
  if (snap.exists()) {
    lastFingerprint = fingerprint(remote);
    saveBaseline(remote, user.uid);
    const timestamp = snap.data()?.updatedAt?.toMillis?.();
    if (timestamp && timestamp > lastSyncedAt) saveLastSync(user.uid, timestamp);
  } else {
    lastFingerprint = "";
  }

  syncReady = true;
  const mergedHash = fingerprint(bridge.getState());
  const remoteHash = fingerprint(remote);
  const needsUpload = !snap.exists() || mergedHash !== remoteHash || Boolean(pending);
  if (needsUpload) {
    dirty = true;
    persistQueue("account-reconcile");
    await writeCloudState();
  } else {
    dirty = false;
    clearQueue(user.uid);
    paintStatus("Cloud sync is up to date", "Signed in as " + user.email + " · Last sync " + formatTime(lastSyncedAt) + ".", "online");
  }
  await attachRemoteListener();
}
async function beginUserSync(user) {
  if (isBootstrapping) return;
  isBootstrapping = true;
  try {
    await runUserSync(user);
  } finally {
    isBootstrapping = false;
  }
}
async function bootCloud() {
  if (!bridge) return;
  if (!cloudCore) {
    paintStatus("Cloud sync needs an update", "The sync merge engine did not load. Refresh FitCheck to continue safely.", "warning");
    return;
  }
  if (!isConfigured) {
    paintStatus("Google sync needs setup", "Add your Firebase Web App config in firebase-config.js, then enable Google sign-in and deploy the security rules.", "local");
    return;
  }
  try {
    const base = "https://www.gstatic.com/firebasejs/" + FITCHECK_FIREBASE_VERSION + "/";
    const [appSdk, authSdk, dbSdk, appCheckSdk] = await Promise.all([
      import(base + "firebase-app.js"),
      import(base + "firebase-auth.js"),
      import(base + "firebase-firestore.js"),
      import(base + "firebase-app-check.js")
    ]);
    const app = appSdk.initializeApp(CONFIG);
    window.FitCheckFirebaseApp = app;
    window.FitCheckAppCheckReady = false;
    window.FitCheckAppCheckError = "";
    const recaptchaSiteKey = window.FITCHECK_AI_CONFIG?.recaptchaEnterpriseSiteKey?.trim();
    if (recaptchaSiteKey) {
      try {
        window.FitCheckAppCheck = appCheckSdk.initializeAppCheck(app, {
          provider: new appCheckSdk.ReCaptchaEnterpriseProvider(recaptchaSiteKey),
          isTokenAutoRefreshEnabled: true
        });
        window.FitCheckAppCheckReady = true;
      } catch (appCheckError) {
        window.FitCheckAppCheckError = appCheckError?.message || String(appCheckError);
        console.error("FitCheck App Check initialisation:", appCheckError);
      }
    }
    window.FitCheckAuth = authSdk;
    auth = authSdk.getAuth(app);
    db = dbSdk.getFirestore(app);
    window.FitCheckFirebase = { ...dbSdk, serverTimestamp: dbSdk.serverTimestamp };
    await authSdk.setPersistence(auth, authSdk.browserLocalPersistence);
    await authSdk.getRedirectResult(auth).catch(() => null);
    authSdk.onAuthStateChanged(auth, async user => {
      if (!user) {
        stopSnapshot();
        currentUser = null;
        dataRef = null;
        syncReady = false;
        dirty = false;
        lastRemoteState = null;
        paintStatus("Not connected", "Sign in with the same Google account on each device to sync your data. Your local copy remains available.", "local");
        return;
      }
      try {
        await beginUserSync(user);
      } catch (error) {
        syncReady = false;
        dirty = true;
        persistQueue("bootstrap-failed");
        syncError = error?.message || "Could not reach the cloud";
        console.error("FitCheck sign-in sync:", error);
        paintStatus("Cloud unavailable · local copy safe", syncError + ". Reconnect and FitCheck will retry without discarding local changes.", "warning");
      }
    });
  } catch (error) {
    console.error("FitCheck Firebase initialisation:", error);
    paintStatus("Firebase setup error", error.message || "Check firebase-config.js and your project settings.", "warning");
  }
}
async function signIn() {
  if (!isConfigured || !auth) {
    notify("Google sync is not active yet. Complete the Firebase setup in the FitCheck README first.");
    if (bridge.openSettings) bridge.openSettings();
    return;
  }
  const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = window.FitCheckAuth;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try { await signInWithPopup(auth, provider); }
  catch (error) {
    if (["auth/popup-blocked","auth/operation-not-supported-in-this-environment"].includes(error.code)) {
      try { await signInWithRedirect(auth, provider); }
      catch (redirectError) { notify("Google sign-in could not open: " + redirectError.message); }
    } else notify("Google sign-in failed: " + error.message);
  }
}
document.addEventListener("click", async event => {
  const clickTarget = event.target && event.target.nodeType === 1 ? event.target : event.target?.parentElement;
  if (!clickTarget) return;
  try {
  const button = clickTarget.closest("[data-cloud-action]");
  if (!button) return;
  const action = button.dataset.cloudAction;
  if (action === "login") await signIn();
  if (action === "sync-now" && currentUser) {
    if (!syncReady) beginUserSync(currentUser).catch(error => notify("Could not resume sync: " + error.message));
    else { queueSync(0); notify("Sync requested."); }
  }
  if (action === "logout" && auth && currentUser) {
    if (!confirm("Sign out of FitCheck on this device? Your cloud records will remain in your Google account.")) return;
    try { await window.FitCheckAuth.signOut(auth); notify("Signed out. Your local copy remains on this device."); }
    catch (error) { notify("Could not sign out: " + error.message); }
  }
  } catch (error) {
    const failedAction = clickTarget.closest("[data-cloud-action]")?.dataset?.cloudAction || "that action";
    console.error("FitCheck cloud action failed:", failedAction, error);
    notify("Cloud action couldn't complete: " + String(error && error.message || "Please try again.").slice(0,120));
  }
});
window.addEventListener("online", () => {
  if (!currentUser) return;
  if (!syncReady) beginUserSync(currentUser).catch(error => console.error("FitCheck reconnect:", error));
  else if (dirty || loadQueue(currentUser.uid) || pendingPhotoUploads > 0) queueSync(250);
  else paintStatus("Cloud sync is up to date", "Connection restored. All saved changes are already synced.", "online");
});
window.addEventListener("focus", () => {
  if (!currentUser) return;
  if (!syncReady) beginUserSync(currentUser).catch(error => console.error("FitCheck focus sync:", error));
  else if (dirty || loadQueue(currentUser.uid)) queueSync(250);
});
window.FitCheckCloud = {
  queueSync,
  signIn,
  getUser: () => currentUser ? { uid: currentUser.uid, email: currentUser.email, displayName: currentUser.displayName } : null,
  isConfigured: () => isConfigured,
  getStatus: () => ({
    connected: Boolean(currentUser),
    ready: syncReady,
    pending: pendingForCurrentUser(),
    offline: navigator.onLine === false,
    lastSyncedAt,
    pendingPhotos: pendingPhotoUploads,
    error: syncError
  }),
  refreshStatus: () => paintStatus(uiStatus.title, uiStatus.description, uiStatus.mode)
};
window.FitCheckCloudReady = bootCloud();