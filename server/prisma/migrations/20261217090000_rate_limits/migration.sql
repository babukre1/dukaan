-- Fixed-window request counters shared by every API instance. Serverless
-- instances do not share memory, so login throttling must live in PostgreSQL.
CREATE TABLE "rate_limit_buckets" (
  "key" VARCHAR(200) PRIMARY KEY,
  "count" INTEGER NOT NULL,
  "resetAt" TIMESTAMPTZ(3) NOT NULL
);

CREATE INDEX "rate_limit_buckets_resetAt_idx" ON "rate_limit_buckets" ("resetAt");
