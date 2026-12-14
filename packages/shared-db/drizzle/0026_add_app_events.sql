-- Product events from the dealer app: screen views and a few outcomes (deal_saved, ...).
CREATE TABLE IF NOT EXISTS "app_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "name" varchar(64) NOT NULL,
  "screen" varchar(200),
  "props" jsonb,
  "session_id" varchar(40),
  "platform" varchar(10),
  "app_version" varchar(20),
  "occurred_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_app_events_user_time" ON "app_events" ("user_id", "occurred_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_app_events_name_time" ON "app_events" ("name", "occurred_at");
