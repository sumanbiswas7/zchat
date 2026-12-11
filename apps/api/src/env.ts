// Settings come from the .env file in the repo root (see .env.example).
// Each part of the app reads only the settings it needs, when it needs them,
// so e.g. listing documents works even before S3 is configured.

/** Returns a setting, or throws a clear error if it's missing or empty. */
export function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing ${name}. Add it to the .env file in the repo root.`);
  }
  return value;
}

export const port = Number(process.env.PORT ?? 4000);

/** The web app's address. Sign-in emails link here; its /api proxy forwards API calls to this server. */
export const webUrl = process.env.WEB_URL?.trim() || "http://localhost:3000";
