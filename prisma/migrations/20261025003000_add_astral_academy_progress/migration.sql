ALTER TABLE "game_progress"
ADD COLUMN "currentMap" TEXT NOT NULL DEFAULT 'grand_hall',
ADD COLUMN "discoveredMaps" TEXT[] DEFAULT ARRAY['grand_hall']::TEXT[],
ADD COLUMN "storyFlags" JSONB NOT NULL DEFAULT '{"academyArrived":true,"metProfessor":false,"classCompleted":false,"forestUnlocked":false,"forestGuardianDefeated":false}',
ADD COLUMN "classroomProgress" JSONB NOT NULL DEFAULT '{"correct":0,"attempted":0}',
ADD COLUMN "broomBestScore" INTEGER NOT NULL DEFAULT 0;

-- Existing Bamboo Adventure saves keep all combat rewards and vocabulary mastery.
-- Their unlocked elemental skills map directly to the new spellbook.
UPDATE "game_progress"
SET "currentMap" = 'grand_hall',
    "discoveredMaps" = ARRAY['grand_hall']::TEXT[]
WHERE "currentMap" IS NULL OR "currentMap" = '';
