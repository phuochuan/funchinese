import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  advanceOpening,
  applyBattleVictory,
  applyClassroomResult,
  completeBroomTrial,
  normalizeAcademyProgress,
} from "@/lib/game/academy";
import type {
  AcademyMapId,
  AcademyStoryFlags,
  ClassroomProgress,
  GameInventory,
  GameProgressState,
  GameQuestProgress,
  MagicHouse,
  OpeningStage,
} from "@/lib/game/types";

const eventSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("classroom_complete"),
    correct: z.number().int().min(0).max(4),
    attempted: z.literal(4),
  }),
  z.object({
    action: z.literal("battle_victory"),
    enemyId: z.enum(["spider-1", "wraith-1", "guardian-1"]),
    enemyKind: z.enum(["shadow_spider", "moon_wraith", "forest_guardian"]),
  }),
  z.object({
    action: z.literal("broom_complete"),
    score: z.number().int().min(0).max(5000),
  }),
  z.object({
    action: z.literal("consume_item"),
    item: z.enum(["potion", "ether"]),
  }),
  z.object({
    action: z.literal("opening_advance"),
    stage: z.enum([
      "letter",
      "packed",
      "station",
      "train",
      "castle",
      "sorting",
      "complete",
    ]),
    house: z
      .enum(["Gryffindor", "Ravenclaw", "Hufflepuff", "Slytherin"])
      .optional(),
  }),
]);

function normalize(row: {
  inventory: unknown;
  questProgress: unknown;
  storyFlags: unknown;
  classroomProgress: unknown;
  [key: string]: unknown;
}) {
  return normalizeAcademyProgress({
    ...row,
    inventory: row.inventory as GameInventory,
    questProgress: row.questProgress as GameQuestProgress,
    storyFlags: row.storyFlags as AcademyStoryFlags,
    classroomProgress: row.classroomProgress as ClassroomProgress,
    currentMap: row.currentMap as AcademyMapId,
    discoveredMaps: row.discoveredMaps as AcademyMapId[],
    openingStage: row.openingStage as OpeningStage,
    house: row.house as MagicHouse | null,
  } as Partial<GameProgressState>);
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await prisma.user.findUnique({
    where: { id: session.user.id, enabled: true, role: "student" },
    select: { id: true },
  });
  if (!user)
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  const parsed = eventSchema.safeParse(await request.json());
  if (!parsed.success)
    return NextResponse.json(
      { error: "Sự kiện game không hợp lệ" },
      { status: 400 },
    );
  const existing = await prisma.gameProgress.findUnique({
    where: { userId: user.id },
  });
  const current = existing ? normalize(existing) : normalizeAcademyProgress({});
  const event = parsed.data;
  let next = current;
  if (event.action === "classroom_complete")
    next = applyClassroomResult(current, event.correct, event.attempted);
  if (event.action === "battle_victory")
    next = applyBattleVictory(current, event.enemyId, event.enemyKind);
  if (event.action === "broom_complete")
    next = completeBroomTrial(current, event.score);
  if (event.action === "opening_advance")
    next = advanceOpening(current, event.stage, event.house);
  if (event.action === "consume_item") {
    const count = current.inventory[event.item];
    if (count <= 0)
      return NextResponse.json({ error: "Vật phẩm đã hết" }, { status: 409 });
    next = {
      ...current,
      inventory: { ...current.inventory, [event.item]: count - 1 },
      ...(event.item === "potion"
        ? { hp: Math.min(current.maxHp, current.hp + 45) }
        : { mp: Math.min(current.maxMp, current.mp + 25) }),
    };
  }
  const data = {
    level: next.level,
    xp: next.xp,
    gold: next.gold,
    hp: next.hp,
    maxHp: next.maxHp,
    mp: next.mp,
    maxMp: next.maxMp,
    attack: next.attack,
    defense: next.defense,
    worldX: next.worldX,
    worldY: next.worldY,
    inventory: next.inventory,
    skills: next.skills,
    questProgress: next.questProgress,
    defeatedEnemies: next.defeatedEnemies,
    openedChests: next.openedChests,
    bossDefeated: next.bossDefeated,
    currentMap: next.currentMap,
    discoveredMaps: next.discoveredMaps,
    storyFlags: next.storyFlags,
    classroomProgress: next.classroomProgress,
    broomBestScore: next.broomBestScore,
    openingStage: next.openingStage,
    house: next.house,
  };
  const saved = await prisma.gameProgress.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...data },
    update: data,
  });
  return NextResponse.json({ progress: normalize(saved) });
}
