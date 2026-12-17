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

export function getClerkPublishableKey(): string {
  const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
  if (!publishableKey) {
    throw new Error("VITE_CLERK_PUBLISHABLE_KEY is required in Clerk mode");
  }
  return publishableKey;
}
