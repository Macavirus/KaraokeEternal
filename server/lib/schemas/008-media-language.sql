-- Up
ALTER TABLE "media" ADD COLUMN "language" text;

-- forget parser config fingerprints so the next scan re-parses every file
-- and picks up any language field already present in _kes.v2.json files
UPDATE "paths" SET "data" = json_remove("data", '$.scanner.configs');

-- Down
ALTER TABLE "media" DROP COLUMN "language";
