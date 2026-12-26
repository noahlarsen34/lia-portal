const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function isDemoMode() {
  return process.env.DEMO_MODE?.trim().toLowerCase() === "true";
}

export function isMutatingMethod(method: string) {
  return MUTATING_METHODS.has(method.toUpperCase());
}

export function assertDemoDatabaseConfiguration() {
  if (isDemoMode()) throw new Error("Supabase is disabled in the portfolio demo.");
}

