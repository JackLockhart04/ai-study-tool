CREATE TYPE "public"."note_type" AS ENUM('manual', 'attachment');--> statement-breakpoint
DROP TABLE "note_attachments" CASCADE;--> statement-breakpoint
ALTER TABLE "notes" ALTER COLUMN "content" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "notes" ADD COLUMN "type" "note_type" NOT NULL;--> statement-breakpoint
CREATE TABLE "note_attachments" (
	"note_id" uuid PRIMARY KEY NOT NULL,
	"filename" text NOT NULL,
	"media_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"storage_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "note_attachments_storage_key_unique" UNIQUE("storage_key")
);--> statement-breakpoint
ALTER TABLE "note_attachments" ADD CONSTRAINT "note_attachments_note_id_notes_id_fk" FOREIGN KEY ("note_id") REFERENCES "public"."notes"("id") ON DELETE cascade ON UPDATE no action;
