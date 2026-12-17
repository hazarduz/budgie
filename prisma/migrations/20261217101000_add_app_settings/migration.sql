-- CreateTable
CREATE TABLE "AppSettings" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "updateRepo" TEXT NOT NULL DEFAULT 'hazarduz/budgie',
    "autoCheckUpdates" BOOLEAN NOT NULL DEFAULT true,
    "updateGithubToken" TEXT,
    "lastUpdateResult" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppSettings_pkey" PRIMARY KEY ("id")
);
