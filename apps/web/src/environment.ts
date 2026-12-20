export type AuthenticationMode = "development" | "clerk";

const configuredAuthenticationMode = import.meta.env.VITE_AUTH_MODE;

if (
  configuredAuthenticationMode !== undefined &&
  configuredAuthenticationMode !== "development" &&
  configuredAuthenticationMode !== "clerk"
) {
  throw new Error("VITE_AUTH_MODE must be development or clerk");
}

export const authenticationMode: AuthenticationMode =
  configuredAuthenticationMode ??
  (import.meta.env.PROD ? "clerk" : "development");

if (import.meta.env.PROD && authenticationMode !== "clerk") {
  throw new Error("VITE_AUTH_MODE must be clerk in production");
}

export const apiUrl = (import.meta.env.VITE_API_URL || "/api").replace(
  /\/$/,
  "",
);

if (import.meta.env.PROD && apiUrl !== "/api") {
  throw new Error("VITE_API_URL must be /api in production");
}

if (
  import.meta.env.PROD &&
  (import.meta.env.VITE_DEVELOPMENT_USER_ID ||
    import.meta.env.VITE_PROXY_TARGET)
) {
  throw new Error(
    "Development-only frontend settings are forbidden in production",
  );
}

export function getDevelopmentUserId(): string {
  const developmentUserId = import.meta.env.VITE_DEVELOPMENT_USER_ID;
  if (!developmentUserId) {
    throw new Error("VITE_DEVELOPMENT_USER_ID is required in development mode");
  }
  return developmentUserId;
}

export function getClerkPublishableKey(): string {
  const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
  if (!publishableKey) {
    throw new Error("VITE_CLERK_PUBLISHABLE_KEY is required in Clerk mode");
  }
  return publishableKey;
}
