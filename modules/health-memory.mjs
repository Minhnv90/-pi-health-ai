const ALLOWED = Object.freeze({
  language: new Set(["vi", "en"]),
  responseStyle: new Set(["brief", "detailed"]),
  units: new Set(["metric", "imperial"]),
  textSize: new Set(["normal", "large"])
});
const TTL_SECONDS = 30 * 24 * 60 * 60;

function normalizePreferences(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Preferences must be an object.");
  }
  const output = {};
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(ALLOWED, key)) throw new TypeError("Unsupported preference.");
    if (!ALLOWED[key].has(value)) throw new TypeError("Invalid preference value.");
    output[key] = value;
  }
  return output;
}

function memoryKey(uid) {
  if (typeof uid !== "string" || !uid.trim() || uid.length > 256) {
    throw new TypeError("Verified user identity required.");
  }
  return "health:preferences:v1:" + encodeURIComponent(uid);
}

/** Stores presentation preferences only; never store symptoms, diagnoses, records or test results. */
export async function healthPreferenceMemory(env, uid, input) {
  if (!env?.MEMORY_KV) throw new Error("Memory unavailable.");
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Invalid memory request.");
  const key = memoryKey(uid);
  const action = input.action;
  if (!["read", "save", "delete"].includes(action)) throw new TypeError("Invalid memory action.");

  // Deletion is always available so users can withdraw consent and erase their preferences.
  if (action === "delete") {
    await env.MEMORY_KV.delete(key);
    return { deleted: true };
  }
  if (input.consent !== true) throw new TypeError("Explicit consent required.");

  if (action === "read") {
    const stored = await env.MEMORY_KV.get(key, "json");
    return { preferences: normalizePreferences(stored || {}) };
  }
  const preferences = normalizePreferences(input.preferences);
  await env.MEMORY_KV.put(key, JSON.stringify(preferences), { expirationTtl: TTL_SECONDS });
  return { saved: true, preferences, expires_in_seconds: TTL_SECONDS };
}
