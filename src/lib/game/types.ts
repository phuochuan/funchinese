export type GameInventory = {
  potion: number;
  ether: number;
  bambooSeal: number;
};

export type GameQuestProgress = {
  slimes: number;
  words: number;
  fireCasts: number;
};

export type AcademyMapId =
  | "home_bedroom"
  | "kings_cross_station"
  | "train_compartment"
  | "castle_grounds"
  | "grand_hall"
  | "astral_corridor"
  | "charms_class"
  | "academy_courtyard"
  | "dark_moon_forest";
export type OpeningStage =
  | "home"
  | "letter"
  | "packed"
  | "station"
  | "train"
  | "castle"
  | "sorting"
  | "complete";
export type MagicHouse =
  "Gryffindor" | "Ravenclaw" | "Hufflepuff" | "Slytherin";

export type AcademyStoryFlags = {
  academyArrived: boolean;
  metProfessor: boolean;
  classCompleted: boolean;
  forestUnlocked: boolean;
  forestGuardianDefeated: boolean;
};

export type ClassroomProgress = { correct: number; attempted: number };

export type GameProgressState = {
  level: number;
  xp: number;
  gold: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  attack: number;
  defense: number;
  worldX: number;
  worldY: number;
  inventory: GameInventory;
  skills: string[];
  questProgress: GameQuestProgress;
  defeatedEnemies: string[];
  openedChests: string[];
  bossDefeated: boolean;
  currentMap: AcademyMapId;
  discoveredMaps: AcademyMapId[];
  storyFlags: AcademyStoryFlags;
  classroomProgress: ClassroomProgress;
  broomBestScore: number;
  openingStage: OpeningStage;
  house: MagicHouse | null;
};

export type GameVocabulary = {
  id: string;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  audioUrl: string | null;
  hskLevel: string;
};

export const DEFAULT_GAME_PROGRESS: GameProgressState = {
  level: 1,
  xp: 0,
  gold: 30,
  hp: 100,
  maxHp: 100,
  mp: 40,
  maxMp: 40,
  attack: 14,
  defense: 5,
  worldX: 448,
  worldY: 672,
  inventory: { potion: 2, ether: 1, bambooSeal: 0 },
  skills: ["basic", "fire"],
  questProgress: { slimes: 0, words: 0, fireCasts: 0 },
  defeatedEnemies: [],
  openedChests: [],
  bossDefeated: false,
  currentMap: "home_bedroom",
  discoveredMaps: ["home_bedroom"],
  storyFlags: {
    academyArrived: true,
    metProfessor: false,
    classCompleted: false,
    forestUnlocked: false,
    forestGuardianDefeated: false,
  },
  classroomProgress: { correct: 0, attempted: 0 },
  broomBestScore: 0,
  openingStage: "home",
  house: null,
};

export function xpForLevel(level: number) {
  return 70 + (level - 1) * 45;
}
