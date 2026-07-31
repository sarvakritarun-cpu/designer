CREATE TABLE "admin_impersonation_audit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_user_id" text NOT NULL,
	"admin_user_email" text NOT NULL,
	"target_user_id" text NOT NULL,
	"target_user_email" text NOT NULL,
	"reason" text NOT NULL,
	"status" text DEFAULT 'attempted' NOT NULL,
	"impersonation_session_id" text,
	"ip_address" text,
	"user_agent" text,
	"failure_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"stopped_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "admin_impersonation_audit" ADD CONSTRAINT "admin_impersonation_audit_admin_user_id_user_id_fk" FOREIGN KEY ("admin_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_impersonation_audit" ADD CONSTRAINT "admin_impersonation_audit_target_user_id_user_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_impersonation_audit_admin_created_idx" ON "admin_impersonation_audit" USING btree ("admin_user_id","created_at");--> statement-breakpoint
CREATE INDEX "admin_impersonation_audit_target_created_idx" ON "admin_impersonation_audit" USING btree ("target_user_id","created_at");--> statement-breakpoint
CREATE INDEX "admin_impersonation_audit_session_idx" ON "admin_impersonation_audit" USING btree ("impersonation_session_id");--> statement-breakpoint
CREATE INDEX "admin_impersonation_audit_status_idx" ON "admin_impersonation_audit" USING btree ("status");