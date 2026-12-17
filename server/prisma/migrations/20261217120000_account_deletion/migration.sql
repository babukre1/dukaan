-- Owners can ask, from the app, for their shop and its data to be erased
-- (an App Store and Play Store requirement). A request outlives the shop it
-- refers to, so it keeps a snapshot of the shop name for the admin record.
CREATE TABLE "account_deletion_requests" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "shopId" UUID REFERENCES "shops"("id") ON DELETE SET NULL,
  "shopNameSnapshot" VARCHAR(160) NOT NULL,
  "requestedByUserId" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "reason" VARCHAR(500),
  "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING', 'COMPLETED', 'CANCELLED')),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMPTZ(3),
  "resolvedByUserId" UUID REFERENCES "users"("id") ON DELETE SET NULL
);

-- At most one open request per shop.
CREATE UNIQUE INDEX "account_deletion_requests_one_pending" ON "account_deletion_requests" ("shopId") WHERE "status" = 'PENDING';
CREATE INDEX "account_deletion_requests_status_created" ON "account_deletion_requests" ("status", "createdAt" DESC);
