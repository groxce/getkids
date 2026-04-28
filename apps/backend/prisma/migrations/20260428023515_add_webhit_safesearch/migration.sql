-- CreateTable
CREATE TABLE "WebHit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "childId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "host" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Policy" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "childId" TEXT NOT NULL,
    "dailyMinutes" INTEGER NOT NULL DEFAULT 120,
    "bedtimeStart" TEXT NOT NULL DEFAULT '21:00',
    "bedtimeEnd" TEXT NOT NULL DEFAULT '06:00',
    "studyStart" TEXT,
    "studyEnd" TEXT,
    "webCategoriesJson" TEXT NOT NULL DEFAULT '{}',
    "blockedUrlsJson" TEXT NOT NULL DEFAULT '[]',
    "allowedUrlsJson" TEXT NOT NULL DEFAULT '[]',
    "keywordsJson" TEXT NOT NULL DEFAULT '[]',
    "speedAlertKmh" INTEGER NOT NULL DEFAULT 60,
    "batteryAlertPct" INTEGER NOT NULL DEFAULT 15,
    "safeSearch" BOOLEAN NOT NULL DEFAULT true,
    "youtubeRestricted" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "Policy_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Child" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Policy" ("allowedUrlsJson", "batteryAlertPct", "bedtimeEnd", "bedtimeStart", "blockedUrlsJson", "childId", "dailyMinutes", "id", "keywordsJson", "speedAlertKmh", "studyEnd", "studyStart", "webCategoriesJson") SELECT "allowedUrlsJson", "batteryAlertPct", "bedtimeEnd", "bedtimeStart", "blockedUrlsJson", "childId", "dailyMinutes", "id", "keywordsJson", "speedAlertKmh", "studyEnd", "studyStart", "webCategoriesJson" FROM "Policy";
DROP TABLE "Policy";
ALTER TABLE "new_Policy" RENAME TO "Policy";
CREATE UNIQUE INDEX "Policy_childId_key" ON "Policy"("childId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "WebHit_childId_createdAt_idx" ON "WebHit"("childId", "createdAt");

-- CreateIndex
CREATE INDEX "WebHit_host_action_idx" ON "WebHit"("host", "action");
