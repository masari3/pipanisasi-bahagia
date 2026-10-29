-- Additive proposal versioning and RAB snapshot support.
-- Existing proposals are assigned a deterministic version per activity.
ALTER TABLE "proposals"
  ADD COLUMN "versi" INTEGER,
  ADD COLUMN "revisiDariId" UUID,
  ADD COLUMN "rabId" UUID,
  ADD COLUMN "rabSnapshot" JSONB,
  ADD COLUMN "reviewNote" TEXT;

WITH ranked AS (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "kegiatanId" ORDER BY "createdAt" ASC, "id" ASC
  )::INTEGER AS "versi"
  FROM "proposals"
)
UPDATE "proposals" AS p
SET "versi" = ranked."versi"
FROM ranked
WHERE p."id" = ranked."id";

ALTER TABLE "proposals"
  ALTER COLUMN "versi" SET DEFAULT 1,
  ALTER COLUMN "versi" SET NOT NULL;

CREATE UNIQUE INDEX "proposals_kegiatanId_versi_key"
  ON "proposals"("kegiatanId", "versi");
CREATE UNIQUE INDEX "proposals_revisiDariId_key" ON "proposals"("revisiDariId");
CREATE INDEX "proposals_revisiDariId_idx" ON "proposals"("revisiDariId");
CREATE INDEX "proposals_rabId_idx" ON "proposals"("rabId");

ALTER TABLE "proposals"
  ADD CONSTRAINT "proposals_revisiDariId_fkey"
    FOREIGN KEY ("revisiDariId") REFERENCES "proposals"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "proposals_rabId_fkey"
    FOREIGN KEY ("rabId") REFERENCES "rabs"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
