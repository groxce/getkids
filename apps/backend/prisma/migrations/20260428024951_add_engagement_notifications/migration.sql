-- CreateTable
CREATE TABLE "NotificationPref" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "parentId" TEXT NOT NULL,
    "pushEnabled" BOOLEAN NOT NULL DEFAULT true,
    "emailEnabled" BOOLEAN NOT NULL DEFAULT false,
    "smsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "emailAddress" TEXT,
    "smsNumber" TEXT,
    "topicsJson" TEXT NOT NULL DEFAULT '{"geofence":true,"lowBattery":true,"sos":true,"webBlock":true,"screenTime":true,"request":true,"chat":true}',
    "quietHoursStart" TEXT,
    "quietHoursEnd" TEXT
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "familyId" TEXT NOT NULL,
    "parentId" TEXT,
    "topic" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "payloadJson" TEXT NOT NULL DEFAULT '{}',
    "channels" TEXT NOT NULL DEFAULT 'in_app',
    "readAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "TimeRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "childId" TEXT NOT NULL,
    "deviceId" TEXT,
    "minutes" INTEGER NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "decidedBy" TEXT,
    "decidedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "familyId" TEXT NOT NULL,
    "childId" TEXT,
    "senderKind" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Badge" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "childId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "awardedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "payloadJson" TEXT NOT NULL DEFAULT '{}'
);

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPref_parentId_key" ON "NotificationPref"("parentId");

-- CreateIndex
CREATE INDEX "Notification_familyId_createdAt_idx" ON "Notification"("familyId", "createdAt");

-- CreateIndex
CREATE INDEX "TimeRequest_childId_createdAt_idx" ON "TimeRequest"("childId", "createdAt");

-- CreateIndex
CREATE INDEX "TimeRequest_status_createdAt_idx" ON "TimeRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ChatMessage_familyId_createdAt_idx" ON "ChatMessage"("familyId", "createdAt");

-- CreateIndex
CREATE INDEX "ChatMessage_childId_createdAt_idx" ON "ChatMessage"("childId", "createdAt");

-- CreateIndex
CREATE INDEX "Badge_childId_awardedAt_idx" ON "Badge"("childId", "awardedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Badge_childId_code_key" ON "Badge"("childId", "code");
