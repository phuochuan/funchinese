CREATE TABLE "game_progress" (
    "userId" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "gold" INTEGER NOT NULL DEFAULT 0,
    "hp" INTEGER NOT NULL DEFAULT 100,
    "maxHp" INTEGER NOT NULL DEFAULT 100,
    "mp" INTEGER NOT NULL DEFAULT 40,
    "maxMp" INTEGER NOT NULL DEFAULT 40,
    "attack" INTEGER NOT NULL DEFAULT 14,
    "defense" INTEGER NOT NULL DEFAULT 5,
    "worldX" INTEGER NOT NULL DEFAULT 448,
    "worldY" INTEGER NOT NULL DEFAULT 672,
    "inventory" JSONB NOT NULL DEFAULT '{"potion":2,"ether":1,"bambooSeal":0}',
    "skills" TEXT[] DEFAULT ARRAY['basic', 'fire']::TEXT[],
    "questProgress" JSONB NOT NULL DEFAULT '{"slimes":0,"words":0,"fireCasts":0}',
    "defeatedEnemies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "openedChests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "bossDefeated" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "game_progress_pkey" PRIMARY KEY ("userId")
);

ALTER TABLE "game_progress" ADD CONSTRAINT "game_progress_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
