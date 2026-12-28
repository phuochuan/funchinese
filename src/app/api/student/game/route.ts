import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  buildEligibleVocabularyWhere,
  getEligibleFlashcardVocabularyIds,
} from "@/lib/flashcard-server";
import {
  DEFAULT_GAME_PROGRESS,
  type AcademyMapId,
  type AcademyStoryFlags,
  type ClassroomProgress,
  type GameInventory,
  type GameProgressState,
  type GameQuestProgress,
  type MagicHouse,
  type OpeningStage,
} from "@/lib/game/types";
import { normalizeAcademyProgress } from "@/lib/game/academy";

const mapIdSchema = z.enum([
  "home_bedroom",
  "kings_cross_station",
  "train_compartment",
  "castle_grounds",
  "grand_hall",
  "astral_corridor",
  "charms_class",
  "academy_courtyard",
  "dark_moon_forest",
]);

const progressSchema = z.object({
  level: z.number().int().min(1).max(99),
  xp: z.number().int().min(0).max(10_000_000),
  gold: z.number().int().min(0).max(10_000_000),
  hp: z.number().int().min(0).max(100_000),
  maxHp: z.number().int().min(1).max(100_000),
  mp: z.number().int().min(0).max(100_000),
  maxMp: z.number().int().min(1).max(100_000),
  attack: z.number().int().min(1).max(10_000),
  defense: z.number().int().min(0).max(10_000),
  worldX: z.number().finite().min(32).max(2016),
  worldY: z.number().finite().min(32).max(1504),
  inventory: z.object({
    potion: z.number().int().min(0).max(999),
    ether: z.number().int().min(0).max(999),
    bambooSeal: z.number().int().min(0).max(99),
  }),
  skills: z
    .array(
      z.enum([
        "basic",
        "fire",
        "water",
        "shield",
        "light",
        "lightning",
        "reveal",
        "unseal",
      ]),
    )
    .max(8),
  questProgress: z.object({
    slimes: z.number().int().min(0).max(999),
    words: z.number().int().min(0).max(99999),
    fireCasts: z.number().int().min(0).max(999),
  }),
  defeatedEnemies: z.array(z.string().max(80)).max(500),
  openedChests: z.array(z.string().max(80)).max(50),
  bossDefeated: z.boolean(),
  currentMap: mapIdSchema,
  discoveredMaps: z.array(mapIdSchema).max(30),
  storyFlags: z.object({
    academyArrived: z.boolean(),
    metProfessor: z.boolean(),
    classCompleted: z.boolean(),
    forestUnlocked: z.boolean(),
    forestGuardianDefeated: z.boolean(),
  }),
  classroomProgress: z.object({
    correct: z.number().int().min(0).max(999),
    attempted: z.number().int().min(0).max(999),
  }),
  broomBestScore: z.number().int().min(0).max(10_000_000),
  openingStage: z.enum([
    "home",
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
    .nullable(),
});

async function getStudent() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return prisma.user.findUnique({
    where: { id: session.user.id, enabled: true, role: "student" },
    select: { id: true },
  });
}

function normalizeProgress(progress: {
  inventory: unknown;
  questProgress: unknown;
  storyFlags?: unknown;
  classroomProgress?: unknown;
  [key: string]: unknown;
}) {
  return normalizeAcademyProgress({
    ...progress,
    inventory: progress.inventory as GameInventory,
    questProgress: progress.questProgress as GameQuestProgress,
    storyFlags: progress.storyFlags as AcademyStoryFlags | undefined,
    classroomProgress: progress.classroomProgress as
      ClassroomProgress | undefined,
    currentMap: progress.currentMap as AcademyMapId | undefined,
    discoveredMaps: progress.discoveredMaps as AcademyMapId[] | undefined,
    openingStage: progress.openingStage as OpeningStage | undefined,
    house: progress.house as MagicHouse | null | undefined,
  } as Partial<GameProgressState>);
}

export async function GET() {
  const user = await getStudent();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const eligibleIds = await getEligibleFlashcardVocabularyIds(user.id);
  const vocabularyWhere = buildEligibleVocabularyWhere(eligibleIds);
  const [saved, weakWords, generalWords] = await Promise.all([
    prisma.gameProgress.findUnique({ where: { userId: user.id } }),
    prisma.userVocabulary.findMany({
      where: {
        userId: user.id,
        vocabularyId: eligibleIds.length ? { in: eligibleIds } : undefined,
        OR: [{ nextReviewAt: { lte: new Date() } }, { timesWrong: { gt: 0 } }],
      },
      orderBy: [{ timesWrong: "desc" }, { nextReviewAt: "asc" }],
      take: 16,
      select: { vocabularyId: true },
    }),
    prisma.vocabulary.findMany({
      where: vocabularyWhere,
      orderBy: [{ hskLevel: "asc" }, { hanzi: "asc" }],
      take: 48,
      select: {
        id: true,
        hanzi: true,
        pinyin: true,
        meaningVi: true,
        audioUrl: true,
        hskLevel: true,
      },
    }),
  ]);

  const weakIds = new Set(weakWords.map((item) => item.vocabularyId));
  const vocabulary = [...generalWords]
    .sort((a, b) => Number(weakIds.has(b.id)) - Number(weakIds.has(a.id)))
    .slice(0, 28);

  return NextResponse.json({
    progress: saved
      ? normalizeProgress(saved)
      : normalizeAcademyProgress(DEFAULT_GAME_PROGRESS),
    vocabulary,
  });
}

export async function PATCH(request: NextRequest) {
  const user = await getStudent();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = progressSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu tiến độ game không hợp lệ" },
      { status: 400 },
    );
  }

  const state = parsed.data;
  state.hp = Math.min(state.hp, state.maxHp);
  state.mp = Math.min(state.mp, state.maxMp);
  const existing = await prisma.gameProgress.findUnique({
    where: { userId: user.id },
  });
  const trusted = existing
    ? normalizeProgress(existing)
    : normalizeAcademyProgress(DEFAULT_GAME_PROGRESS);
  const safeState = {
    ...state,
    level: trusted.level,
    xp: trusted.xp,
    gold: trusted.gold,
    maxHp: trusted.maxHp,
    maxMp: trusted.maxMp,
    attack: trusted.attack,
    defense: trusted.defense,
    inventory: trusted.inventory,
    skills: trusted.skills,
    defeatedEnemies: trusted.defeatedEnemies,
    openedChests: trusted.openedChests,
    bossDefeated: trusted.bossDefeated,
    broomBestScore: trusted.broomBestScore,
    classroomProgress: trusted.classroomProgress,
    openingStage: trusted.openingStage,
    house: trusted.house,
    storyFlags: {
      ...trusted.storyFlags,
      academyArrived: state.storyFlags.academyArrived,
      metProfessor: state.storyFlags.metProfessor,
    },
  };
  safeState.hp = Math.min(safeState.hp, safeState.maxHp);
  safeState.mp = Math.min(safeState.mp, safeState.maxMp);
  const data = {
    ...safeState,
    inventory: safeState.inventory,
    questProgress: safeState.questProgress,
  };
  const saved = await prisma.gameProgress.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...data },
    update: data,
  });

  return NextResponse.json({
    progress: normalizeProgress(saved),
    savedAt: saved.updatedAt,
  });
}
