-- CreateTable
CREATE TABLE "Department" (
    "id" TEXT NOT NULL,
    "universityId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Department_universityId_name_key" ON "Department"("universityId", "name");

-- AddForeignKey
ALTER TABLE "Department" ADD CONSTRAINT "Department_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill: every department already used by an alumnus or managed by an admin
-- becomes a real Department row, so nothing existing is orphaned.
INSERT INTO "Department" ("id", "universityId", "name")
SELECT gen_random_uuid()::text, p."universityId", p."department"
FROM "AlumniProfile" p JOIN "User" u ON u."id" = p."userId"
WHERE u."role" = 'ALUMNI'
GROUP BY p."universityId", p."department"
ON CONFLICT DO NOTHING;

INSERT INTO "Department" ("id", "universityId", "name")
SELECT gen_random_uuid()::text, u."universityId", u."managedDepartment"
FROM "User" u WHERE u."managedDepartment" IS NOT NULL
GROUP BY u."universityId", u."managedDepartment"
ON CONFLICT DO NOTHING;
