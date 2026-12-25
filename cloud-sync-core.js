(function attachFitCheckCloudCore(root) {
  "use strict";

  const MISSING = Symbol("missing");

  function clone(value) {
    if (value === MISSING) return MISSING;
    if (value === undefined) return undefined;
    return JSON.parse(JSON.stringify(value));
  }

  function stableStringify(value) {
    if (value === MISSING) return "__FITCHECK_MISSING__";
    if (value === undefined) return "__FITCHECK_UNDEFINED__";
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
    return "{" + Object.keys(value).sort().map(key =>
      JSON.stringify(key) + ":" + stableStringify(value[key])
    ).join(",") + "}";
  }

  function same(a, b) {
    return stableStringify(a) === stableStringify(b);
  }

  function isPlainObject(value) {
    return Boolean(value && typeof value === "object" && !Array.isArray(value));
  }

  function mergeArray(base, local, remote) {
    const lists = [base || [], local || [], remote || []];
    const positional = lists.every(list => list.every(item => !item || item.id == null)) &&
      lists[0].length === lists[1].length && lists[1].length === lists[2].length;
    const keyOf = (item, index) => item && item.id != null
      ? "id:" + String(item.id)
      : (positional ? "index:" + index : "value:" + stableStringify(item));
    const toMap = list => new Map((list || []).map((item, index) => [keyOf(item, index), item]));
    const baseMap = toMap(base), localMap = toMap(local), remoteMap = toMap(remote);
    const orderedKeys = [
      ...remoteMap.keys(),
      ...localMap.keys(),
      ...baseMap.keys()
    ];
    const seen = new Set(), result = [];

    for (const key of orderedKeys) {
      if (seen.has(key)) continue;
      seen.add(key);
      const b = baseMap.has(key) ? baseMap.get(key) : MISSING;
      const l = localMap.has(key) ? localMap.get(key) : MISSING;
      const r = remoteMap.has(key) ? remoteMap.get(key) : MISSING;
      const localChanged = !same(l, b);
      const remoteChanged = !same(r, b);
      let chosen;

      if (!localChanged) chosen = r;
      else if (!remoteChanged) chosen = l;
      else if (isPlainObject(b) && isPlainObject(l) && isPlainObject(r)) chosen = mergeThreeWay(b, l, r);
      else chosen = l; // Local wins only for the same field changed on both devices.

      if (chosen !== MISSING) result.push(clone(chosen));
    }
    return result;
  }

  function mergeThreeWay(base, local, remote) {
    const b = base === undefined ? MISSING : base;
    const l = local === undefined ? MISSING : local;
    const r = remote === undefined ? MISSING : remote;

    if (Array.isArray(b) || Array.isArray(l) || Array.isArray(r)) {
      if (Array.isArray(l) && Array.isArray(r)) {
        return mergeArray(Array.isArray(b) ? b : [], l, r);
      }
      const localChanged = !same(l, b), remoteChanged = !same(r, b);
      if (!localChanged) return clone(r);
      if (!remoteChanged) return clone(l);
      return clone(l);
    }

    if (isPlainObject(b) || isPlainObject(l) || isPlainObject(r)) {
      const baseObject = isPlainObject(b) ? b : {};
      const localObject = isPlainObject(l) ? l : {};
      const remoteObject = isPlainObject(r) ? r : {};
      const keys = new Set([
        ...Object.keys(baseObject),
        ...Object.keys(localObject),
        ...Object.keys(remoteObject)
      ]);
      const out = {};
      for (const key of keys) {
        const bv = Object.prototype.hasOwnProperty.call(baseObject, key) ? baseObject[key] : MISSING;
        const lv = Object.prototype.hasOwnProperty.call(localObject, key) ? localObject[key] : MISSING;
        const rv = Object.prototype.hasOwnProperty.call(remoteObject, key) ? remoteObject[key] : MISSING;
        const merged = mergeThreeWay(bv, lv, rv);
        if (merged !== MISSING) out[key] = merged;
      }
      return out;
    }

    const localChanged = !same(l, b);
    const remoteChanged = !same(r, b);
    if (!localChanged) return clone(r);
    if (!remoteChanged) return clone(l);
    return clone(l);
  }

  root.FitCheckCloudCore = { mergeThreeWay, stableStringify };
})(window);