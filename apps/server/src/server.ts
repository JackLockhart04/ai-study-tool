import { eq, sql } from "drizzle-orm";
import { createClerkClient } from "@clerk/fastify";
import { buildApp } from "./app.js";
import {
  createLocalAttachmentStorage,
  createS3AttachmentStorage,
} from "./attachments/storage.js";
import { loadConfig } from "./config.js";
import { createCollectionService } from "./collections/service.js";
import { createDatabase } from "./db/client.js";
import { users } from "./db/schema.js";
import { createHostedUserService } from "./hosted-users.js";
import { createNoteService } from "./notes/service.js";

const config = loadConfig();
const database = createDatabase(config.DATABASE_URL);
function required(value: string | undefined, name: string): string {
  if (!value) throw new Error(`${name} is required`);
  return value;
}

const attachmentStorage =
  config.ATTACHMENT_STORAGE_PROVIDER === "s3"
    ? createS3AttachmentStorage(
        {
          endpoint: required(config.AWS_ENDPOINT_URL_S3, "AWS_ENDPOINT_URL_S3"),
          region: required(config.AWS_REGION, "AWS_REGION"),
          accessKeyId: required(config.AWS_ACCESS_KEY_ID, "AWS_ACCESS_KEY_ID"),
          secretAccessKey: required(
            config.AWS_SECRET_ACCESS_KEY,
            "AWS_SECRET_ACCESS_KEY",
          ),
          bucket: required(
            config.ATTACHMENT_STORAGE_BUCKET,
            "ATTACHMENT_STORAGE_BUCKET",
          ),
        },
        config.ATTACHMENT_MAX_SIZE_BYTES,
      )
    : createLocalAttachmentStorage(
        config.ATTACHMENT_STORAGE_PATH,
        config.ATTACHMENT_MAX_SIZE_BYTES,
      );

const clerkPublishableKey =
  config.AUTH_MODE === "clerk"
    ? required(config.CLERK_PUBLISHABLE_KEY, "CLERK_PUBLISHABLE_KEY")
    : undefined;
const clerkSecretKey =
  config.AUTH_MODE === "clerk"
    ? required(config.CLERK_SECRET_KEY, "CLERK_SECRET_KEY")
    : undefined;
const clerkClient =
  clerkPublishableKey && clerkSecretKey
    ? createClerkClient({
        publishableKey: clerkPublishableKey,
        secretKey: clerkSecretKey,
      })
    : undefined;
const hostedUsers = clerkClient
  ? createHostedUserService(database.db, {
      provider: "clerk",
      getProfile: async (subject) => {
        const profile = await clerkClient.users.getUser(subject);
        const primaryEmail = profile.emailAddresses.find(
          (email) => email.id === profile.primaryEmailAddressId,
        );
        return {
          subject: profile.id,
          displayName:
            [profile.firstName, profile.lastName].filter(Boolean).join(" ") ||
            primaryEmail?.emailAddress ||
            "Preview user",
        };
      },
    })
  : undefined;
const app = buildApp({
  currentUserContext:
    config.AUTH_MODE === "clerk" && hostedUsers
      ? {
          mode: "clerk",
          resolveHostedUser: (subject) => hostedUsers.resolve(subject),
          authorizedParties: config.CLERK_AUTHORIZED_PARTIES,
        }
      : {
          mode: "development",
          findUserById: async (id) => {
            const [user] = await database.db
              .select({ id: users.id, displayName: users.displayName })
              .from(users)
              .where(eq(users.id, id))
              .limit(1);

            return user;
          },
        },
  ...(clerkClient && clerkPublishableKey && clerkSecretKey
    ? {
        clerk: {
          publishableKey: clerkPublishableKey,
          secretKey: clerkSecretKey,
          __internal_enableHandshake: false,
        },
      }
    : {}),
  noteService: createNoteService(database.db, attachmentStorage),
  collectionService: createCollectionService(database.db, attachmentStorage),
  attachmentMaximumSizeBytes: config.ATTACHMENT_MAX_SIZE_BYTES,
});

try {
  app.addHook("onClose", async () => {
    await database.close();
  });

  await database.db.execute(sql`select 1`);
  await app.listen({ host: config.HOST, port: config.PORT });
} catch (error) {
  app.log.error({ err: error }, "Server failed to start");
  process.exitCode = 1;
  await app.close();
}
