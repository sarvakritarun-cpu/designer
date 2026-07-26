CREATE TABLE "designer_asset" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"kind" text NOT NULL,
	"status" text NOT NULL,
	"name" text NOT NULL,
	"content_type" text,
	"byte_length" bigint,
	"width" integer,
	"height" integer,
	"path_count" integer,
	"quarantine_key" text,
	"content_key" text,
	"thumbnail_key" text,
	"source" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "designer_document" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"title" text DEFAULT 'Untitled' NOT NULL,
	"room_id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"current_version_id" uuid,
	"revision" bigint DEFAULT 0 NOT NULL,
	"view_state" jsonb DEFAULT '{"activePageId":"","activePageIndex":0,"panX":0,"panY":0,"zoom":1}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "designer_document_edit_lease" (
	"document_id" uuid PRIMARY KEY NOT NULL,
	"client_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"acquired_at" timestamp with time zone DEFAULT now() NOT NULL,
	"heartbeat_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "designer_document_import" (
	"owner_id" text NOT NULL,
	"fingerprint" text NOT NULL,
	"document_id" uuid NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "designer_document_import_owner_id_fingerprint_pk" PRIMARY KEY("owner_id","fingerprint")
);
--> statement-breakpoint
CREATE TABLE "designer_document_version" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"revision" bigint,
	"client_save_id" uuid NOT NULL,
	"base_revision" bigint NOT NULL,
	"status" text NOT NULL,
	"r2_key" text NOT NULL,
	"byte_length" bigint NOT NULL,
	"sha256" text NOT NULL,
	"etag" text,
	"codec" text NOT NULL,
	"source" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"committed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "designer_asset" ADD CONSTRAINT "designer_asset_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "designer_document" ADD CONSTRAINT "designer_document_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "designer_document_edit_lease" ADD CONSTRAINT "designer_document_edit_lease_document_id_designer_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."designer_document"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "designer_document_import" ADD CONSTRAINT "designer_document_import_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "designer_document_import" ADD CONSTRAINT "designer_document_import_document_id_designer_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."designer_document"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "designer_document_version" ADD CONSTRAINT "designer_document_version_document_id_designer_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."designer_document"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "designer_asset_owner_created_idx" ON "designer_asset" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "designer_asset_status_updated_idx" ON "designer_asset" USING btree ("status","updated_at");--> statement-breakpoint
CREATE UNIQUE INDEX "designer_document_room_uidx" ON "designer_document" USING btree ("room_id");--> statement-breakpoint
CREATE INDEX "designer_document_owner_updated_idx" ON "designer_document" USING btree ("owner_id","updated_at");--> statement-breakpoint
CREATE INDEX "designer_document_deleted_idx" ON "designer_document" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "designer_document_lease_expiry_idx" ON "designer_document_edit_lease" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "designer_document_import_document_uidx" ON "designer_document_import" USING btree ("document_id");--> statement-breakpoint
CREATE UNIQUE INDEX "designer_document_version_client_uidx" ON "designer_document_version" USING btree ("document_id","client_save_id");--> statement-breakpoint
CREATE UNIQUE INDEX "designer_document_version_revision_uidx" ON "designer_document_version" USING btree ("document_id","revision");--> statement-breakpoint
CREATE UNIQUE INDEX "designer_document_version_r2_key_uidx" ON "designer_document_version" USING btree ("r2_key");--> statement-breakpoint
CREATE INDEX "designer_document_version_status_created_idx" ON "designer_document_version" USING btree ("status","created_at");
