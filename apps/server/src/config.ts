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
    DATABASE_URL: z
      .string()
      .url()
      .refine(
        (value) =>
          URL.canParse(value) &&
          ["postgres:", "postgresql:"].includes(new URL(value).protocol),
        "must use the postgres or postgresql protocol",
      ),
    ATTACHMENT_STORAGE_PROVIDER: z.enum(["local", "s3"]).default("local"),
    ATTACHMENT_STORAGE_PATH: z.string().min(1).default("./data/attachments"),
    ATTACHMENT_MAX_SIZE_BYTES: z.coerce
      .number()
      .int()
      .positive()
      .max(2_147_483_647)
      .default(defaultAttachmentMaximumSizeBytes),
    ATTACHMENT_STORAGE_BUCKET: optionalNonEmptyString,
    AWS_ENDPOINT_URL_S3: optionalNonEmptyString,
    AWS_REGION: optionalNonEmptyString,
    AWS_ACCESS_KEY_ID: optionalNonEmptyString,
    AWS_SECRET_ACCESS_KEY: optionalNonEmptyString,
    AUTH_MODE: z.enum(["development", "clerk"]).optional(),
    CLERK_PUBLISHABLE_KEY: optionalNonEmptyString,
    CLERK_SECRET_KEY: optionalNonEmptyString,
    CLERK_AUTHORIZED_PARTIES: z.string().optional(),
  })
  .transform((config, context) => {
    const authMode =
      config.AUTH_MODE ??
      (config.NODE_ENV === "production" ? "clerk" : "development");
    const authorizedParties = parseList(config.CLERK_AUTHORIZED_PARTIES);
    const databaseUrl = URL.canParse(config.DATABASE_URL)
      ? new URL(config.DATABASE_URL)
      : undefined;

    if (
      config.NODE_ENV === "production" &&
      databaseUrl &&
      !["require", "verify-ca", "verify-full"].includes(
        databaseUrl.searchParams.get("sslmode") ?? "",
      )
    ) {
      context.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message: "must require TLS in production",
      });
    }

    if (config.NODE_ENV === "production" && authMode !== "clerk") {
      context.addIssue({
        code: "custom",
        path: ["AUTH_MODE"],
        message: "must be clerk in production",
      });
    }
    if (
      config.NODE_ENV === "production" &&
      config.ATTACHMENT_STORAGE_PROVIDER !== "s3"
    ) {
      context.addIssue({
        code: "custom",
        path: ["ATTACHMENT_STORAGE_PROVIDER"],
        message: "must be s3 in production",
      });
    }
    if (config.ATTACHMENT_STORAGE_PROVIDER === "s3") {
      for (const key of [
        "ATTACHMENT_STORAGE_BUCKET",
        "AWS_ENDPOINT_URL_S3",
        "AWS_REGION",
        "AWS_ACCESS_KEY_ID",
        "AWS_SECRET_ACCESS_KEY",
      ] as const) {
        if (!config[key]) {
          context.addIssue({
            code: "custom",
            path: [key],
            message: "is required when attachment storage uses s3",
          });
        }
      }
      if (
        config.AWS_ENDPOINT_URL_S3 &&
        !z.url().safeParse(config.AWS_ENDPOINT_URL_S3).success
      ) {
        context.addIssue({
          code: "custom",
          path: ["AWS_ENDPOINT_URL_S3"],
          message: "must be a valid URL",
        });
      } else if (
        config.NODE_ENV === "production" &&
        config.AWS_ENDPOINT_URL_S3 &&
        new URL(config.AWS_ENDPOINT_URL_S3).protocol !== "https:"
      ) {
        context.addIssue({
          code: "custom",
          path: ["AWS_ENDPOINT_URL_S3"],
          message: "must use HTTPS in production",
        });
      }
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
      for (const party of authorizedParties) {
        const parsedParty = z.url().safeParse(party);
        if (!parsedParty.success) {
          context.addIssue({
            code: "custom",
            path: ["CLERK_AUTHORIZED_PARTIES"],
            message: `contains an invalid URL: ${party}`,
          });
          continue;
        }

        const partyUrl = new URL(party);
        if (partyUrl.origin !== party) {
          context.addIssue({
            code: "custom",
            path: ["CLERK_AUTHORIZED_PARTIES"],
            message: `must contain origins without paths: ${party}`,
          });
        } else if (
          config.NODE_ENV === "production" &&
          partyUrl.protocol !== "https:"
        ) {
          context.addIssue({
            code: "custom",
            path: ["CLERK_AUTHORIZED_PARTIES"],
            message: `must use HTTPS in production: ${party}`,
          });
        }
      }
    }

    return {
      ...config,
      AUTH_MODE: authMode,
      CLERK_AUTHORIZED_PARTIES: authorizedParties,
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
