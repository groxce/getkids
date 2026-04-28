import "dotenv/config";

function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (!v) throw new Error(`Missing env var ${name}`);
  return v;
}

export const env = {
  DATABASE_URL: required("DATABASE_URL", "file:./dev.db"),
  JWT_SECRET: required("JWT_SECRET", "dev-only-jwt-secret-change-me"),
  JWT_REFRESH_SECRET: required("JWT_REFRESH_SECRET", "dev-only-refresh-secret-change-me"),
  DEVICE_TOKEN_SECRET: required("DEVICE_TOKEN_SECRET", "dev-only-device-secret-change-me"),
  PORT: Number(process.env.PORT ?? 4000),
  PARENT_ORIGIN: process.env.PARENT_ORIGIN ?? "http://localhost:5173",
  CHILD_ORIGIN: process.env.CHILD_ORIGIN ?? "http://localhost:5174",
};
