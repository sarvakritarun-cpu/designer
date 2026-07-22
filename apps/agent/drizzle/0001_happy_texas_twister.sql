CREATE TABLE "agent_bridge_request" (
	"request_id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"method" text NOT NULL,
	"params" jsonb,
	"state" text NOT NULL,
	"response" jsonb,
	"delivery_attempts" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"delivered_at" timestamp,
	"completed_at" timestamp,
	"expires_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_bridge_session" (
	"session_id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"client_name" text NOT NULL,
	"protocol_version" text NOT NULL,
	"status" text NOT NULL,
	"active_slot" integer,
	"generation" integer DEFAULT 1 NOT NULL,
	"connected_at" timestamp NOT NULL,
	"last_seen_at" timestamp NOT NULL,
	"heartbeat_deadline" timestamp NOT NULL,
	"stream_lease_id" text,
	"stream_lease_expires_at" timestamp,
	"replaced_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_mcp_rate_limit" (
	"client_key" text NOT NULL,
	"bucket_start" timestamp NOT NULL,
	"protocol_requests" integer DEFAULT 0 NOT NULL,
	"tool_calls" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "agent_mcp_rate_limit_client_key_bucket_start_pk" PRIMARY KEY("client_key","bucket_start")
);
--> statement-breakpoint
ALTER TABLE "agent_bridge_request" ADD CONSTRAINT "agent_bridge_request_session_id_agent_bridge_session_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."agent_bridge_session"("session_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_bridge_session" ADD CONSTRAINT "agent_bridge_session_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agent_bridge_request_pending_idx" ON "agent_bridge_request" USING btree ("session_id","state","created_at");--> statement-breakpoint
CREATE INDEX "agent_bridge_request_expiry_idx" ON "agent_bridge_request" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "agent_bridge_session_active_slot_uidx" ON "agent_bridge_session" USING btree ("active_slot");--> statement-breakpoint
CREATE INDEX "agent_bridge_session_owner_idx" ON "agent_bridge_session" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "agent_bridge_session_heartbeat_idx" ON "agent_bridge_session" USING btree ("heartbeat_deadline");--> statement-breakpoint
CREATE INDEX "agent_mcp_rate_limit_updated_idx" ON "agent_mcp_rate_limit" USING btree ("updated_at");