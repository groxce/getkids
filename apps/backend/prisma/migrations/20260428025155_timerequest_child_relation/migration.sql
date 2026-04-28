-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_TimeRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "childId" TEXT NOT NULL,
    "deviceId" TEXT,
    "minutes" INTEGER NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "decidedBy" TEXT,
    "decidedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TimeRequest_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Child" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_TimeRequest" ("childId", "createdAt", "decidedAt", "decidedBy", "deviceId", "id", "minutes", "reason", "status") SELECT "childId", "createdAt", "decidedAt", "decidedBy", "deviceId", "id", "minutes", "reason", "status" FROM "TimeRequest";
DROP TABLE "TimeRequest";
ALTER TABLE "new_TimeRequest" RENAME TO "TimeRequest";
CREATE INDEX "TimeRequest_childId_createdAt_idx" ON "TimeRequest"("childId", "createdAt");
CREATE INDEX "TimeRequest_status_createdAt_idx" ON "TimeRequest"("status", "createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
