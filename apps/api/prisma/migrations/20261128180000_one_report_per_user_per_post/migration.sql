-- Keep the earliest report for each (post, reporter) pair, drop later duplicates.
DELETE FROM "Report" AS r
USING "Report" AS older
WHERE r."postId" = older."postId"
  AND r."reporterId" = older."reporterId"
  AND r."createdAt" > older."createdAt";

-- One member may report a given post only once.
CREATE UNIQUE INDEX "Report_postId_reporterId_key" ON "Report"("postId", "reporterId");
