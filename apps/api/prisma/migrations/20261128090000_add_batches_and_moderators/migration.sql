-- Batches inside departments ("51st batch") and batch moderators.
--
-- Schema changes AND the data move live in this one file, so anyone who pulls
-- the repo and runs `npm run db:migrate` gets both, in order, exactly once
-- (Prisma records applied migrations in the _prisma_migrations table).

-- 1. New tables -------------------------------------------------------------

CREATE TABLE "Batch" (
    "id" TEXT NOT NULL,
    "universityId" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "graduationYear" INTEGER,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Batch_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Batch_universityId_department_number_key" ON "Batch"("universityId", "department", "number");
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "BatchModerator" (
    "batchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "assignedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BatchModerator_pkey" PRIMARY KEY ("batchId","userId")
);
CREATE INDEX "BatchModerator_userId_idx" ON "BatchModerator"("userId");
ALTER TABLE "BatchModerator" ADD CONSTRAINT "BatchModerator_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BatchModerator" ADD CONSTRAINT "BatchModerator_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BatchModerator" ADD CONSTRAINT "BatchModerator_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 2. New columns --------------------------------------------------------------

ALTER TABLE "AlumniProfile" ADD COLUMN "batchId" TEXT;
CREATE INDEX "AlumniProfile_batchId_idx" ON "AlumniProfile"("batchId");
ALTER TABLE "AlumniProfile" ADD CONSTRAINT "AlumniProfile_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Community" ADD COLUMN "batchId" TEXT;
CREATE UNIQUE INDEX "Community_batchId_key" ON "Community"("batchId");
ALTER TABLE "Community" ADD CONSTRAINT "Community_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Post" ADD COLUMN "pinnedAt" TIMESTAMP(3);
ALTER TABLE "Comment" ADD COLUMN "deletedAt" TIMESTAMP(3);

ALTER TABLE "AdminAuditLog" ADD COLUMN "department" TEXT;
CREATE INDEX "AdminAuditLog_department_createdAt_idx" ON "AdminAuditLog"("department", "createdAt" DESC);

ALTER TYPE "NotificationType" ADD VALUE 'MODERATOR_UPDATE';

-- 3. Data: the old free-text "batch" field -> real batches -------------------
-- If a member had typed something with a number ("51", "51st", "Batch 51"),
-- create that batch in their department and place them in it. Anyone else
-- stays without a batch; they pick it in their profile, or their department
-- admin places them.

INSERT INTO "Batch" ("id", "universityId", "department", "number")
SELECT gen_random_uuid()::text, s."universityId", s."department", s."number"
FROM (
    SELECT DISTINCT "universityId", "department", (substring("batch" from '[0-9]{1,4}'))::int AS "number"
    FROM "AlumniProfile"
    WHERE "batch" ~ '[0-9]'
) s
WHERE s."number" > 0
ON CONFLICT DO NOTHING;

UPDATE "AlumniProfile" p
SET "batchId" = b."id"
FROM "Batch" b
WHERE p."batch" ~ '[0-9]'
  AND b."universityId" = p."universityId"
  AND b."department" = p."department"
  AND b."number" = (substring(p."batch" from '[0-9]{1,4}'))::int;

ALTER TABLE "AlumniProfile" DROP COLUMN "batch";

-- 4. Data: retire the old university-wide "Batch <year>" feeds ---------------
-- They mixed every department together. Their posts move into the author's
-- own department feed (comments, likes, polls and reports move with them),
-- then the old feeds are removed. Nothing is lost.

INSERT INTO "Community" ("id", "universityId", "kind", "key", "department")
SELECT gen_random_uuid()::text, d."universityId", 'DEPARTMENT', 'DEPT:' || d."department", d."department"
FROM (
    SELECT DISTINCT p."universityId", p."department"
    FROM "Post" po
    JOIN "Community" c ON c."id" = po."communityId" AND c."kind" = 'BATCH' AND c."batchId" IS NULL
    JOIN "AlumniProfile" p ON p."userId" = po."authorId"
) d
ON CONFLICT ("universityId", "key") DO NOTHING;

UPDATE "Post" po
SET "communityId" = dept."id"
FROM "Community" old, "AlumniProfile" p, "Community" dept
WHERE po."communityId" = old."id"
  AND old."kind" = 'BATCH' AND old."batchId" IS NULL
  AND p."userId" = po."authorId"
  AND dept."universityId" = p."universityId"
  AND dept."key" = 'DEPT:' || p."department";

DELETE FROM "Community" WHERE "kind" = 'BATCH' AND "batchId" IS NULL;
