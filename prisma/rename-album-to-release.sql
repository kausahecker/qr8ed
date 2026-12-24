-- Migration: Rename Album → Release everywhere
-- Run this BEFORE `prisma db push` to preserve data

-- 1. Rename the Album table to Release
ALTER TABLE "Album" RENAME TO "Release";

-- 2. Rename the albumType column to releaseType on Release table
ALTER TABLE "Release" RENAME COLUMN "albumType" TO "releaseType";

-- 3. Rename albumId → releaseId on Track table
ALTER TABLE "Track" RENAME COLUMN "albumId" TO "releaseId";

-- 4. Rename album → release on Scrobble table
ALTER TABLE "Scrobble" RENAME COLUMN "album" TO "release";

-- 5. Rename album → release on PlaylistTrack table
ALTER TABLE "PlaylistTrack" RENAME COLUMN "album" TO "release";

-- 6. Update stored type strings: "album" → "release" in SavedItem.type
UPDATE "SavedItem" SET "type" = 'release' WHERE "type" = 'album';

-- 7. Update stored type strings: "album" → "release" in Message.entityType
UPDATE "Message" SET "entityType" = 'release' WHERE "entityType" = 'album';

-- 8. Update stored type strings: "album" → "release" in Report.entityType
UPDATE "Report" SET "entityType" = 'release' WHERE "entityType" = 'album';

-- 9. Update Report.field from "album" to "release"
UPDATE "Report" SET "field" = 'release' WHERE "field" = 'album';

-- 10. Rename indexes (Prisma will handle this on db push, but for safety)
-- ALTER INDEX "Album_slug_key" RENAME TO "Release_slug_key";
-- ALTER INDEX "Album_spotifyId_key" RENAME TO "Release_spotifyId_key";
-- etc. — prisma db push will reconcile these
