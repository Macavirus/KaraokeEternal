-- Up
ALTER TABLE "media" ADD COLUMN "language" text;

-- force a full rescan so existing _kes.v2.json language fields are read
UPDATE "paths" SET "data" = json_remove("data", '$.scanner.configs');

-- Down
ALTER TABLE "media" DROP COLUMN "language";
