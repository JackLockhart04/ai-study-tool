export function assertDevelopmentSeedAllowed(
  environment: NodeJS.ProcessEnv = process.env,
): void {
  if (environment.NODE_ENV === "production" || environment.RENDER === "true") {
    throw new Error(
      "Development users cannot be seeded in production or on Render",
    );
  }
}
