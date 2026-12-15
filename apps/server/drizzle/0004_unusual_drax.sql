CREATE TABLE "collections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"is_general" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "collections_name_not_blank" CHECK (length(btrim("collections"."name")) > 0),
	CONSTRAINT "collections_general_name" CHECK (("collections"."is_general" = true AND "collections"."name" = 'General') OR ("collections"."is_general" = false AND lower("collections"."name") <> 'general'))
);
--> statement-breakpoint
CREATE TABLE "note_collections" (
	"note_id" uuid NOT NULL,
	"collection_id" uuid NOT NULL,
	CONSTRAINT "note_collections_note_id_collection_id_pk" PRIMARY KEY("note_id","collection_id")
);
--> statement-breakpoint
ALTER TABLE "collections" ADD CONSTRAINT "collections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note_collections" ADD CONSTRAINT "note_collections_note_id_notes_id_fk" FOREIGN KEY ("note_id") REFERENCES "public"."notes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note_collections" ADD CONSTRAINT "note_collections_collection_id_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "collections_user_name_unique" ON "collections" USING btree ("user_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "collections_one_general_per_user" ON "collections" USING btree ("user_id") WHERE "collections"."is_general" = true;--> statement-breakpoint
CREATE INDEX "note_collections_collection_id_index" ON "note_collections" USING btree ("collection_id");--> statement-breakpoint
INSERT INTO "collections" ("user_id", "name", "is_general")
SELECT "id", 'General', true FROM "users";--> statement-breakpoint
INSERT INTO "note_collections" ("note_id", "collection_id")
SELECT "notes"."id", "collections"."id"
FROM "notes"
INNER JOIN "collections" ON "collections"."user_id" = "notes"."user_id"
WHERE "collections"."is_general" = true;
