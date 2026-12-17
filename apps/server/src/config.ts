import { z } from "zod";

export const defaultAttachmentMaximumSizeBytes = 25 * 1024 * 1024;

const optionalNonEmptyString = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().min(1).optional(),
);

const configSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    HOST: z.string().min(1).default("0.0.0.0"),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    DATABASE_URL: z.string().url(),
    ATTACHMENT_STORAGE_PATH: z.string().min(1).default("./data/attachments"),
    ATTACHMENT_MAX_SIZE_BYTES: z.coerce
      .number()
      .int()
      .positive()
      .max(2_147_483_647)
      .default(defaultAttachmentMaximumSizeBytes),
    AUTH_MODE: z.enum(["development", "clerk"]).optional(),
    CLERK_PUBLISHABLE_KEY: optionalNonEmptyString,
    CLERK_SECRET_KEY: optionalNonEmptyString,
    CLERK_AUTHORIZED_PARTIES: z.string().optional(),
    HOSTED_AUTH_ALLOWED_EMAILS: z.string().optional(),
  })
  .transform((config, context) => {
    const authMode =
      config.AUTH_MODE ??
      (config.NODE_ENV === "production" ? "clerk" : "development");
    const authorizedParties = parseList(config.CLERK_AUTHORIZED_PARTIES);
    const allowedEmails = parseList(config.HOSTED_AUTH_ALLOWED_EMAILS).map(
      (email) => email.toLowerCase(),
    );

    if (config.NODE_ENV === "production" && authMode !== "clerk") {
      context.addIssue({
        code: "custom",
        path: ["AUTH_MODE"],
        message: "must be clerk in production",
      });
    }
    if (authMode === "clerk") {
      for (const key of [
        "CLERK_PUBLISHABLE_KEY",
        "CLERK_SECRET_KEY",
      ] as const) {
        if (!config[key]) {
          context.addIssue({
            code: "custom",
            path: [key],
            message: "is required",
          });
        }
      }
      if (authorizedParties.length === 0) {
        context.addIssue({
          code: "custom",
          path: ["CLERK_AUTHORIZED_PARTIES"],
          message: "must contain at least one origin",
        });
      }
      if (allowedEmails.length === 0) {
        context.addIssue({
          code: "custom",
          path: ["HOSTED_AUTH_ALLOWED_EMAILS"],
          message: "must contain at least one email",
        });
      }
      for (const email of allowedEmails) {
        if (!z.email().safeParse(email).success) {
          context.addIssue({
            code: "custom",
            path: ["HOSTED_AUTH_ALLOWED_EMAILS"],
            message: `contains an invalid email: ${email}`,
          });
        }
      }
      for (const party of authorizedParties) {
        if (!z.url().safeParse(party).success) {
          context.addIssue({
            code: "custom",
            path: ["CLERK_AUTHORIZED_PARTIES"],
            message: `contains an invalid URL: ${party}`,
          });
        }
      }
    }

    return {
      ...config,
      AUTH_MODE: authMode,
      CLERK_AUTHORIZED_PARTIES: authorizedParties,
      HOSTED_AUTH_ALLOWED_EMAILS: allowedEmails,
    };
  });

function parseList(value: string | undefined): string[] {
  return value
    ? [
        ...new Set(
          value
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
        ),
      ]
    : [];
}

export type ServerConfig = z.infer<typeof configSchema>;

export function loadConfig(
  environment: NodeJS.ProcessEnv = process.env,
): ServerConfig {
  const result = configSchema.safeParse(environment);

  if (!result.success) {
    const details = result.error.issues
      .map(
        (issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`,
      )
      .join("; ");

    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return result.data;
}
