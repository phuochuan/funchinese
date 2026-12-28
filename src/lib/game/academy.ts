import type {
  AcademyMapId,
  AcademyStoryFlags,
  GameProgressState,
  MagicHouse,
  OpeningStage,
} from "./types";

export type AcademyMapDefinition = {
  id: AcademyMapId;
  name: string;
  subtitle: string;
  palette: {
    floor: number;
    floorAlt: number;
    wall: number;
    accent: number;
    glow: number;
  };
};

export const ACADEMY_MAPS: Record<AcademyMapId, AcademyMapDefinition> = {
  home_bedroom: {
    id: "home_bedroom",
    name: "Căn Phòng Nhỏ",
    subtitle: "Một buổi sáng không còn bình thường",
    palette: {
      floor: 0x72513a,
      floorAlt: 0x7d5b42,
      wall: 0x3b2b2b,
      accent: 0xc49a5a,
      glow: 0xffd98a,
    },
  },
  kings_cross_station: {
    id: "kings_cross_station",
    name: "Sân Ga King's Cross",
    subtitle: "Chuyến tàu đến thế giới phép thuật",
    palette: {
      floor: 0x625b56,
      floorAlt: 0x6d665f,
      wall: 0x373436,
      accent: 0xa63f3f,
      glow: 0xf3c46c,
    },
  },
  train_compartment: {
    id: "train_compartment",
    name: "Tàu Tốc Hành Hogwarts",
    subtitle: "Phong cảnh phương Bắc lướt qua cửa sổ",
    palette: {
      floor: 0x593a31,
      floorAlt: 0x654439,
      wall: 0x2d1e24,
      accent: 0x9b3138,
      glow: 0xf4c36a,
    },
  },
  castle_grounds: {
    id: "castle_grounds",
    name: "Khuôn Viên Hogwarts",
    subtitle: "Lâu đài hiện lên bên hồ đen",
    palette: {
      floor: 0x31513e,
      floorAlt: 0x395d47,
      wall: 0x202935,
      accent: 0x91723e,
      glow: 0xe9bf68,
    },
  },
  grand_hall: {
    id: "grand_hall",
    name: "Đại Sảnh Hogwarts",
    subtitle: "Lễ Phân Viện đầu năm",
    palette: {
      floor: 0x28304a,
      floorAlt: 0x303957,
      wall: 0x11182c,
      accent: 0xc99a43,
      glow: 0xffd06b,
    },
  },
  astral_corridor: {
    id: "astral_corridor",
    name: "Hành Lang Tinh Đồ",
    subtitle: "Những bức họa vẫn đang quan sát",
    palette: {
      floor: 0x252a3b,
      floorAlt: 0x30374c,
      wall: 0x161a29,
      accent: 0x7b63b8,
      glow: 0x66d9c6,
    },
  },
  charms_class: {
    id: "charms_class",
    name: "Lớp Bùa Chú",
    subtitle: "Giảng sư Lyra · Bài học Hỏa Tinh",
    palette: {
      floor: 0x49382e,
      floorAlt: 0x554135,
      wall: 0x241c22,
      accent: 0xb86d3d,
      glow: 0x50e3bd,
    },
  },
  academy_courtyard: {
    id: "academy_courtyard",
    name: "Sân Thiên Phong",
    subtitle: "Sân tập chổi và cổng phía Đông",
    palette: {
      floor: 0x3f714e,
      floorAlt: 0x477e56,
      wall: 0x263c38,
      accent: 0xc89442,
      glow: 0x80dfff,
    },
  },
  dark_moon_forest: {
    id: "dark_moon_forest",
    name: "Rừng Hắc Nguyệt",
    subtitle: "Khu rừng bên ngoài kết giới",
    palette: {
      floor: 0x162d2b,
      floorAlt: 0x1b3833,
      wall: 0x0b171b,
      accent: 0x64488f,
      glow: 0x56e0ce,
    },
  },
};

export const WORLD_GRAPH: Record<AcademyMapId, AcademyMapId[]> = {
  home_bedroom: ["kings_cross_station"],
  kings_cross_station: ["train_compartment"],
  train_compartment: ["castle_grounds"],
  castle_grounds: ["grand_hall"],
  grand_hall: ["astral_corridor"],
  astral_corridor: ["grand_hall", "charms_class", "academy_courtyard"],
  charms_class: ["astral_corridor"],
  academy_courtyard: ["astral_corridor", "dark_moon_forest"],
  dark_moon_forest: ["academy_courtyard"],
};

export function canEnterMap(target: AcademyMapId, flags: AcademyStoryFlags) {
  if (target === "dark_moon_forest") return flags.forestUnlocked;
  return true;
}

export const OPENING_ORDER: OpeningStage[] = [
  "home",
  "letter",
  "packed",
  "station",
  "train",
  "castle",
  "sorting",
  "complete",
];

export function advanceOpening(
  state: GameProgressState,
  stage: OpeningStage,
  house?: MagicHouse,
): GameProgressState {
  const currentIndex = OPENING_ORDER.indexOf(state.openingStage);
  const targetIndex = OPENING_ORDER.indexOf(stage);
  if (targetIndex > currentIndex + 1 || targetIndex < currentIndex)
    return state;
  if (stage === "complete" && !house && !state.house) return state;
  const maps: Record<OpeningStage, AcademyMapId> = {
    home: "home_bedroom",
    letter: "home_bedroom",
    packed: "home_bedroom",
    station: "kings_cross_station",
    train: "train_compartment",
    castle: "castle_grounds",
    sorting: "grand_hall",
    complete: "grand_hall",
  };
  const currentMap = maps[stage];
  const positions: Partial<
    Record<OpeningStage, { worldX: number; worldY: number }>
  > = {
    station: { worldX: 230, worldY: 700 },
    train: { worldX: 250, worldY: 560 },
    castle: { worldX: 800, worldY: 820 },
    sorting: { worldX: 800, worldY: 790 },
    complete: { worldX: 800, worldY: 790 },
  };
  return {
    ...state,
    openingStage: stage,
    house: stage === "complete" ? (house ?? state.house) : state.house,
    currentMap,
    ...positions[stage],
    discoveredMaps: [...new Set([...state.discoveredMaps, currentMap])],
  };
}

export function applyClassroomResult(
  state: GameProgressState,
  correct: number,
  attempted: number,
): GameProgressState {
  const passed = attempted >= 3 && correct >= 3;
  return {
    ...state,
    skills: passed
      ? [...new Set([...state.skills, "fire", "light"])]
      : state.skills,
    classroomProgress: {
      correct: Math.max(state.classroomProgress.correct, correct),
      attempted: Math.max(state.classroomProgress.attempted, attempted),
    },
    storyFlags: passed
      ? {
          ...state.storyFlags,
          metProfessor: true,
          classCompleted: true,
          forestUnlocked: true,
        }
      : { ...state.storyFlags, metProfessor: true },
  };
}

export function completeBroomTrial(
  state: GameProgressState,
  score: number,
): GameProgressState {
  if (score <= state.broomBestScore) return state;
  return {
    ...state,
    broomBestScore: score,
    gold: state.gold + Math.min(30, Math.floor(score / 100)),
  };
}

const ENEMY_REWARDS = {
  shadow_spider: { xp: 34, gold: 18 },
  moon_wraith: { xp: 46, gold: 26 },
  forest_guardian: { xp: 125, gold: 90 },
} as const;

export function applyBattleVictory(
  state: GameProgressState,
  enemyId: string,
  kind: keyof typeof ENEMY_REWARDS,
): GameProgressState {
  if (state.defeatedEnemies.includes(enemyId)) return state;
  const reward = ENEMY_REWARDS[kind];
  let level = state.level;
  let xp = state.xp + reward.xp;
  let maxHp = state.maxHp;
  let maxMp = state.maxMp;
  let attack = state.attack;
  let defense = state.defense;
  while (xp >= 70 + (level - 1) * 45) {
    xp -= 70 + (level - 1) * 45;
    level += 1;
    maxHp += 12;
    maxMp += 6;
    attack += 3;
    defense += 2;
  }
  return {
    ...state,
    level,
    xp,
    maxHp,
    maxMp,
    attack,
    defense,
    hp: level > state.level ? maxHp : state.hp,
    mp: level > state.level ? maxMp : state.mp,
    gold: state.gold + reward.gold,
    defeatedEnemies: [...state.defeatedEnemies, enemyId],
    storyFlags: {
      ...state.storyFlags,
      forestGuardianDefeated:
        state.storyFlags.forestGuardianDefeated || kind === "forest_guardian",
    },
  };
}

export function normalizeAcademyProgress(
  input: Partial<GameProgressState>,
): GameProgressState {
  return {
    ...input,
    level: input.level ?? 1,
    xp: input.xp ?? 0,
    gold: input.gold ?? 30,
    hp: input.hp ?? 100,
    maxHp: input.maxHp ?? 100,
    mp: input.mp ?? 40,
    maxMp: input.maxMp ?? 40,
    attack: input.attack ?? 14,
    defense: input.defense ?? 5,
    worldX: input.worldX ?? 640,
    worldY: input.worldY ?? 540,
    inventory: input.inventory ?? { potion: 2, ether: 1, bambooSeal: 0 },
    skills: [...new Set(["basic", ...(input.skills ?? [])])],
    questProgress: input.questProgress ?? { slimes: 0, words: 0, fireCasts: 0 },
    defeatedEnemies: input.defeatedEnemies ?? [],
    openedChests: input.openedChests ?? [],
    bossDefeated: input.bossDefeated ?? false,
    currentMap:
      input.currentMap && input.currentMap in ACADEMY_MAPS
        ? input.currentMap
        : "home_bedroom",
    discoveredMaps: input.discoveredMaps?.filter(
      (map): map is AcademyMapId => map in ACADEMY_MAPS,
    ) ?? ["home_bedroom"],
    storyFlags: { ...DEFAULT_FLAGS, ...input.storyFlags },
    classroomProgress: input.classroomProgress ?? { correct: 0, attempted: 0 },
    broomBestScore: input.broomBestScore ?? 0,
    openingStage: input.openingStage ?? "home",
    house: input.house ?? null,
  };
}

const DEFAULT_FLAGS: AcademyStoryFlags = {
  academyArrived: true,
  metProfessor: false,
  classCompleted: false,
  forestUnlocked: false,
  forestGuardianDefeated: false,
};
