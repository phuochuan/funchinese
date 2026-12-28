ALTER TABLE "game_progress"
ADD COLUMN "openingStage" TEXT NOT NULL DEFAULT 'home',
ADD COLUMN "house" TEXT;

ALTER TABLE "game_progress"
ALTER COLUMN "currentMap" SET DEFAULT 'home_bedroom',
ALTER COLUMN "discoveredMaps" SET DEFAULT ARRAY['home_bedroom']::TEXT[];

UPDATE "game_progress"
SET "currentMap" = 'home_bedroom',
    "worldX" = 760,
    "worldY" = 690,
    "openingStage" = 'home',
    "house" = NULL,
    "discoveredMaps" = ARRAY['home_bedroom']::TEXT[];
