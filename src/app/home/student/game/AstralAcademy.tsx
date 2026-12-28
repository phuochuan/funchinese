"use client";

import { apiPath, appPath } from "@/lib/app-url";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  ACADEMY_MAPS,
  advanceOpening,
  applyBattleVictory,
  applyClassroomResult,
  completeBroomTrial,
  normalizeAcademyProgress,
} from "@/lib/game/academy";
import {
  DEFAULT_GAME_PROGRESS,
  xpForLevel,
  type GameProgressState,
  type GameVocabulary,
  type MagicHouse,
  type OpeningStage,
} from "@/lib/game/types";
import type {
  AstralGameController,
  EnemyKind,
} from "./phaser/createAstralGame";
import styles from "./astral.module.css";

type Question = {
  word: GameVocabulary;
  mode: "meaning" | "hanzi" | "pinyin";
  prompt: string;
  expected: string;
  answers: string[];
};
type Enemy = {
  id: string;
  kind: EnemyKind;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  attack: number;
  xp: number;
  gold: number;
};
type Modal =
  | "letter"
  | "packing"
  | "trainStory"
  | "castleStory"
  | "sorting"
  | "spellbook"
  | "inventory"
  | "quests"
  | "worldmap"
  | "menu"
  | "classroom"
  | "result"
  | null;

type OpeningAction =
  | "letter"
  | "packed"
  | "station"
  | "train"
  | "castle"
  | "great_hall"
  | "sorting_hat";
const OPENING_SPAWNS = {
  station: { map: "kings_cross_station", x: 230, y: 700 },
  train: { map: "train_compartment", x: 250, y: 560 },
  castle: { map: "castle_grounds", x: 800, y: 820 },
  sorting: { map: "grand_hall", x: 800, y: 790 },
} as const;
const SORTING_QUESTIONS: Array<{
  prompt: string;
  answers: Array<{ label: string; house: MagicHouse }>;
}> = [
  {
    prompt: "Khi gặp một cánh cửa bị khóa, bản năng đầu tiên của bạn là…",
    answers: [
      { label: "Thử một câu thần chú táo bạo", house: "Gryffindor" },
      { label: "Tìm hiểu cơ chế của ổ khóa", house: "Ravenclaw" },
      { label: "Gọi bạn bè cùng giải quyết", house: "Hufflepuff" },
      { label: "Tìm một lối đi bí mật", house: "Slytherin" },
    ],
  },
  {
    prompt: "Loại phép thuật nào khiến bạn tò mò nhất?",
    answers: [
      { label: "Phòng vệ và quyết đấu", house: "Gryffindor" },
      { label: "Cổ ngữ và những bí mật", house: "Ravenclaw" },
      { label: "Chữa lành và bảo hộ", house: "Hufflepuff" },
      { label: "Biến hình và quyền năng", house: "Slytherin" },
    ],
  },
  {
    prompt: "Điều gì đáng quý nhất trong một cuộc phiêu lưu?",
    answers: [
      { label: "Lòng can đảm", house: "Gryffindor" },
      { label: "Tri thức", house: "Ravenclaw" },
      { label: "Tình bạn", house: "Hufflepuff" },
      { label: "Khát vọng", house: "Slytherin" },
    ],
  },
];

const FALLBACK: GameVocabulary[] = [
  {
    id: "local-fire",
    hanzi: "火",
    pinyin: "huǒ",
    meaningVi: "lửa",
    audioUrl: null,
    hskLevel: "HSK1",
  },
  {
    id: "local-water",
    hanzi: "水",
    pinyin: "shuǐ",
    meaningVi: "nước",
    audioUrl: null,
    hskLevel: "HSK1",
  },
  {
    id: "local-light",
    hanzi: "光",
    pinyin: "guāng",
    meaningVi: "ánh sáng",
    audioUrl: null,
    hskLevel: "HSK1",
  },
  {
    id: "local-moon",
    hanzi: "月",
    pinyin: "yuè",
    meaningVi: "mặt trăng",
    audioUrl: null,
    hskLevel: "HSK1",
  },
  {
    id: "local-learn",
    hanzi: "学习",
    pinyin: "xué xí",
    meaningVi: "học tập",
    audioUrl: null,
    hskLevel: "HSK1",
  },
  {
    id: "local-teacher",
    hanzi: "老师",
    pinyin: "lǎo shī",
    meaningVi: "giáo viên",
    audioUrl: null,
    hskLevel: "HSK1",
  },
];
const ENEMIES: Record<EnemyKind, Omit<Enemy, "id">> = {
  shadow_spider: {
    kind: "shadow_spider",
    name: "Nhện Bóng Đêm",
    level: 2,
    hp: 58,
    maxHp: 58,
    attack: 11,
    xp: 34,
    gold: 18,
  },
  moon_wraith: {
    kind: "moon_wraith",
    name: "Nguyệt Ảnh",
    level: 3,
    hp: 82,
    maxHp: 82,
    attack: 14,
    xp: 46,
    gold: 26,
  },
  forest_guardian: {
    kind: "forest_guardian",
    name: "Hộ Thần Hắc Nguyệt",
    level: 5,
    hp: 180,
    maxHp: 180,
    attack: 18,
    xp: 125,
    gold: 90,
  },
};
const SPELLS = {
  basic: {
    name: "Tinh Quang",
    hanzi: "星光",
    mp: 0,
    power: 1,
    rune: "星",
    note: "Phép cơ bản",
  },
  fire: {
    name: "Hỏa Tinh Thuật",
    hanzi: "火",
    mp: 8,
    power: 1.65,
    rune: "火",
    note: "Sát thương mạnh",
  },
  water: {
    name: "Thủy Liệu Thuật",
    hanzi: "水",
    mp: 10,
    power: 0,
    rune: "水",
    note: "Hồi phục sinh lực",
  },
  shield: {
    name: "Hộ Thuẫn Thuật",
    hanzi: "保护",
    mp: 7,
    power: 0.3,
    rune: "盾",
    note: "Giảm sát thương",
  },
  light: {
    name: "Quang Minh Thuật",
    hanzi: "光",
    mp: 6,
    power: 1.25,
    rune: "光",
    note: "Khắc chế bóng tối",
  },
  lightning: {
    name: "Lôi Kích Thuật",
    hanzi: "雷",
    mp: 13,
    power: 2,
    rune: "雷",
    note: "Phép cấp cao",
  },
} as const;
type SpellId = keyof typeof SPELLS;

function shuffled<T>(items: T[]) {
  return [...items].sort(() => Math.random() - 0.5);
}
function questionFrom(words: GameVocabulary[]): Question {
  const pool = words.length >= 4 ? words : FALLBACK;
  const word = pool[Math.floor(Math.random() * pool.length)];
  const modes = ["meaning", "hanzi", "pinyin"] as const;
  const mode = modes[Math.floor(Math.random() * modes.length)];
  const key = mode === "meaning" ? "meaningVi" : mode;
  const expected = word[key];
  const others = shuffled(pool.filter((item) => item.id !== word.id))
    .slice(0, 3)
    .map((item) => item[key]);
  return {
    word,
    mode,
    expected,
    prompt:
      mode === "meaning"
        ? `${word.hanzi} có nghĩa là gì?`
        : mode === "hanzi"
          ? `Chọn Hán tự cho “${word.meaningVi}”`
          : `Pinyin của ${word.hanzi} là gì?`,
    answers: shuffled([expected, ...others]),
  };
}
function sound(kind: "magic" | "wrong" | "heal" | "victory") {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass(),
      osc = context.createOscillator(),
      gain = context.createGain();
    const hz = { magic: 610, wrong: 115, heal: 430, victory: 780 }[kind];
    osc.type = kind === "wrong" ? "sawtooth" : "sine";
    osc.frequency.setValueAtTime(hz, context.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      kind === "wrong" ? 80 : hz * 1.55,
      context.currentTime + 0.2,
    );
    gain.gain.setValueAtTime(0.05, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.24);
    osc.connect(gain).connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + 0.25);
  } catch {}
}

export default function AstralAcademy() {
  const mountRef = useRef<HTMLDivElement>(null),
    controllerRef = useRef<AstralGameController | null>(null),
    progressRef = useRef<GameProgressState>(DEFAULT_GAME_PROGRESS),
    enemyRef = useRef<Enemy | null>(null),
    openingBusyRef = useRef(false);
  const [hydrated, setHydrated] = useState(false),
    [ready, setReady] = useState(false),
    [progress, setProgress] = useState<GameProgressState>(
      DEFAULT_GAME_PROGRESS,
    ),
    [vocabulary, setVocabulary] = useState<GameVocabulary[]>(FALLBACK),
    [modal, setModal] = useState<Modal>(null),
    [area, setArea] = useState({
      name: "Căn Phòng Nhỏ",
      subtitle: "Một buổi sáng không còn bình thường",
    }),
    [hint, setHint] = useState<string | null>(null),
    [dialog, setDialog] = useState<{
      speaker: string;
      text: string;
      portrait: string;
    } | null>(null),
    [saveLabel, setSaveLabel] = useState("Đang gọi tinh đồ…"),
    [muted, setMuted] = useState(false);
  const [classQuestions, setClassQuestions] = useState<Question[]>([]),
    [classIndex, setClassIndex] = useState(0),
    [classCorrect, setClassCorrect] = useState(0),
    [classFeedback, setClassFeedback] = useState("");
  const [enemy, setEnemy] = useState<Enemy | null>(null),
    [combatQuestion, setCombatQuestion] = useState<Question | null>(null),
    [selectedSpell, setSelectedSpell] = useState<SpellId | null>(null),
    [combatText, setCombatText] = useState("Yêu khí đang tụ lại…"),
    [busy, setBusy] = useState(false),
    [shielded, setShielded] = useState(false),
    [battleWon, setBattleWon] = useState(false);
  const [broom, setBroom] = useState({
    active: false,
    score: 0,
    seconds: 35,
    won: false,
    finished: false,
  });
  const [sortingAnswers, setSortingAnswers] = useState<MagicHouse[]>([]),
    [sortingResult, setSortingResult] = useState<MagicHouse | null>(null),
    [openingBusy, setOpeningBusy] = useState(false);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);
  useEffect(() => {
    enemyRef.current = enemy;
  }, [enemy]);

  const save = useCallback(async (next: GameProgressState) => {
    progressRef.current = next;
    setProgress(next);
    localStorage.setItem("funchinese-astral-academy", JSON.stringify(next));
    setSaveLabel("Đang lưu vào tinh đồ…");
    try {
      const response = await fetch(apiPath("/api/student/game"), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!response.ok) throw new Error();
      setSaveLabel("Đã lưu vào tài khoản");
    } catch {
      setSaveLabel("Đã lưu trên thiết bị");
    }
  }, []);
  const applyEvent = useCallback(
    async (body: Record<string, unknown>, fallback: GameProgressState) => {
      progressRef.current = fallback;
      setProgress(fallback);
      localStorage.setItem(
        "funchinese-astral-academy",
        JSON.stringify(fallback),
      );
      try {
        const response = await fetch(apiPath("/api/student/game/event"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!response.ok) throw new Error();
        const result = (await response.json()) as {
          progress: GameProgressState;
        };
        const authoritative = normalizeAcademyProgress(result.progress);
        progressRef.current = authoritative;
        setProgress(authoritative);
        localStorage.setItem(
          "funchinese-astral-academy",
          JSON.stringify(authoritative),
        );
        setSaveLabel("Phần thưởng đã xác nhận");
        return authoritative;
      } catch {
        setSaveLabel("Phần thưởng đang chờ đồng bộ");
        return fallback;
      }
    },
    [],
  );
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const response = await fetch(apiPath("/api/student/game"), {
          cache: "no-store",
        });
        if (!response.ok) throw new Error();
        const data = (await response.json()) as {
          progress: GameProgressState;
          vocabulary: GameVocabulary[];
        };
        if (!alive) return;
        const normalized = normalizeAcademyProgress(data.progress);
        setProgress(normalized);
        progressRef.current = normalized;
        if (data.vocabulary.length >= 4) setVocabulary(data.vocabulary);
        setModal(null);
        setSaveLabel("Tinh đồ đã đồng bộ");
      } catch {
        const cached = localStorage.getItem("funchinese-astral-academy");
        if (cached)
          try {
            const normalized = normalizeAcademyProgress(
              JSON.parse(cached) as GameProgressState,
            );
            setProgress(normalized);
            progressRef.current = normalized;
          } catch {}
        setSaveLabel("Chế độ ngoại tuyến");
      } finally {
        if (alive) setHydrated(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // The Phaser bridge is created once after hydration; callbacks read mutable refs for live game state.
  useEffect(() => {
    if (!hydrated || !mountRef.current || controllerRef.current) return;
    let disposed = false;
    (async () => {
      const { createAstralGame } = await import("./phaser/createAstralGame");
      if (disposed || !mountRef.current) return;
      controllerRef.current = createAstralGame(mountRef.current, {
        getProgress: () => progressRef.current,
        onReady: () => setReady(true),
        onPosition: (x, y) => {
          progressRef.current = {
            ...progressRef.current,
            worldX: x,
            worldY: y,
          };
        },
        onMapChanged: (map, x, y) => {
          const current = progressRef.current;
          const next = {
            ...current,
            currentMap: map,
            worldX: x,
            worldY: y,
            discoveredMaps: [...new Set([...current.discoveredMaps, map])],
          };
          void save(next);
        },
        onAreaLabel: (name, subtitle) => setArea({ name, subtitle }),
        onHint: setHint,
        onDialogue: (speaker, text, portrait) =>
          setDialog({ speaker, text, portrait }),
        onClassroom: () => openClassroom(),
        onEncounter: startEncounter,
        onLocked: (message) =>
          setDialog({
            speaker: "Kết giới Hogwarts",
            text: message,
            portrait: "封",
          }),
        onBroomStart: startBroom,
        onBroomTick: (score, seconds) =>
          setBroom((current) => ({ ...current, score, seconds })),
        onBroomEnd: finishBroom,
        onOpening: handleOpening,
      });
    })();
    return () => {
      disposed = true;
      controllerRef.current?.game.destroy(true);
      controllerRef.current = null;
    };
    // Phaser owns these callbacks for the lifetime of the scene and they read live refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, save]);

  async function advanceOpeningStage(stage: OpeningStage, house?: MagicHouse) {
    if (openingBusyRef.current) return;
    openingBusyRef.current = true;
    setOpeningBusy(true);
    const next = advanceOpening(progressRef.current, stage, house);
    const saved = await applyEvent(
      { action: "opening_advance", stage, ...(house ? { house } : {}) },
      next,
    );
    openingBusyRef.current = false;
    setOpeningBusy(false);
    return saved;
  }

  function handleOpening(action: OpeningAction) {
    const stage = progressRef.current.openingStage;
    if (action === "letter" && stage === "home") setModal("letter");
    if (action === "packed" && stage === "letter") setModal("packing");
    if (action === "station" && stage === "packed") void travelTo("station");
    if (action === "train" && stage === "station") void travelTo("train");
    if (action === "castle" && stage === "train") void travelTo("castle");
    if (action === "great_hall" && stage === "castle") void travelTo("sorting");
    if (action === "sorting_hat" && stage === "sorting") {
      setSortingAnswers([]);
      setSortingResult(null);
      setModal("sorting");
    }
  }

  async function travelTo(stage: "station" | "train" | "castle" | "sorting") {
    const destination = OPENING_SPAWNS[stage];
    const saved = await advanceOpeningStage(stage);
    if (!saved || saved.openingStage !== stage) return;
    controllerRef.current?.transitionTo(
      destination.map,
      destination.x,
      destination.y,
    );
  }

  async function chooseSortingAnswer(house: MagicHouse) {
    const answers = [...sortingAnswers, house];
    setSortingAnswers(answers);
    if (answers.length < SORTING_QUESTIONS.length) return;
    const scores = answers.reduce<Record<MagicHouse, number>>(
      (result, item) => ({ ...result, [item]: result[item] + 1 }),
      { Gryffindor: 0, Ravenclaw: 0, Hufflepuff: 0, Slytherin: 0 },
    );
    const selected = (Object.keys(scores) as MagicHouse[]).sort(
      (a, b) => scores[b] - scores[a],
    )[0];
    const saved = await advanceOpeningStage("complete", selected);
    if (saved?.openingStage === "complete") {
      setSortingResult(selected);
      if (!muted) sound("victory");
      window.setTimeout(() => {
        setModal(null);
        controllerRef.current?.transitionTo("grand_hall", 800, 790);
        setDialog({
          speaker: "Mũ Phân Viện",
          text: `${selected}! Chào mừng em đến với ngôi nhà mới. Hành trình phép thuật và tiếng Trung của em chính thức bắt đầu.`,
          portrait: "帽",
        });
      }, 2800);
    }
  }

  function openClassroom() {
    const questions = Array.from({ length: 4 }, () => questionFrom(vocabulary));
    setClassQuestions(questions);
    setClassIndex(0);
    setClassCorrect(0);
    setClassFeedback("");
    setModal("classroom");
  }
  async function record(question: Question, answer: string) {
    if (question.word.id.startsWith("local-"))
      return answer === question.expected;
    try {
      const response = await fetch(apiPath("/api/student/game/answer"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vocabularyId: question.word.id,
          mode: question.mode,
          answer,
        }),
      });
      if (response.ok)
        return Boolean(
          ((await response.json()) as { correct: boolean }).correct,
        );
    } catch {}
    return answer === question.expected;
  }
  async function answerClass(answer: string) {
    if (classFeedback) return;
    const question = classQuestions[classIndex];
    const correct = await record(question, answer);
    if (!muted) sound(correct ? "magic" : "wrong");
    const total = classCorrect + (correct ? 1 : 0);
    setClassCorrect(total);
    setClassFeedback(
      correct
        ? "Chính xác! Pháp trận phản hồi với Hán lực của bạn."
        : `Chưa đúng. ${question.word.hanzi} — ${question.word.pinyin}: ${question.word.meaningVi}.`,
    );
    window.setTimeout(() => {
      const nextIndex = classIndex + 1;
      if (nextIndex < classQuestions.length) {
        setClassIndex(nextIndex);
        setClassFeedback("");
        return;
      }
      const next = applyClassroomResult(
        progressRef.current,
        total,
        classQuestions.length,
      );
      void applyEvent(
        { action: "classroom_complete", correct: total, attempted: 4 },
        next,
      );
      setClassFeedback(
        total >= 3
          ? "Bạn đã lĩnh hội Hỏa Tinh Thuật và Quang Minh Thuật. Kết giới Rừng Hắc Nguyệt đã mở!"
          : "Bạn cần đúng ít nhất 3 câu. Hãy luyện lại cùng Giảng sư Lyra.",
      );
    }, 900);
  }
  function closeClassroom() {
    setModal(null);
    setClassFeedback("");
  }
  function startEncounter(data: { id: string; kind: EnemyKind }) {
    if (progressRef.current.defeatedEnemies.includes(data.id)) return;
    const base = ENEMIES[data.kind],
      bonus = (progressRef.current.level - 1) * 5;
    const target = {
      ...base,
      id: data.id,
      hp: base.hp + bonus,
      maxHp: base.maxHp + bonus,
    };
    setEnemy(target);
    enemyRef.current = target;
    setBusy(false);
    setCombatQuestion(null);
    setCombatText(`${base.name} trồi ra từ làn sương!`);
    controllerRef.current?.startBattle(data);
  }
  function cast(spellId: SpellId) {
    if (!enemy || busy) return;
    const spell = SPELLS[spellId];
    if (!progress.skills.includes(spellId) || progress.mp < spell.mp) return;
    setSelectedSpell(spellId);
    setCombatQuestion(questionFrom(vocabulary));
    setCombatText(`${spell.name} cần một ấn chú chính xác…`);
  }
  async function answerCombat(answer: string) {
    if (!combatQuestion || !selectedSpell || !enemyRef.current || busy) return;
    setBusy(true);
    const correct = await record(combatQuestion, answer),
      spell = SPELLS[selectedSpell];
    if (!muted)
      sound(correct ? (selectedSpell === "water" ? "heal" : "magic") : "wrong");
    let next = {
      ...progressRef.current,
      mp: Math.max(0, progressRef.current.mp - spell.mp),
      questProgress: {
        ...progressRef.current.questProgress,
        words: progressRef.current.questProgress.words + 1,
        fireCasts:
          progressRef.current.questProgress.fireCasts +
          (selectedSpell === "fire" ? 1 : 0),
      },
    };
    setCombatText(
      correct
        ? "Ấn chú chính xác — pháp lực bùng lên!"
        : `Ấn chú chệch nhịp. ${combatQuestion.word.hanzi} — ${combatQuestion.word.pinyin}: ${combatQuestion.word.meaningVi}.`,
    );
    if (selectedSpell === "water") {
      const amount = correct ? Math.round(next.maxHp * 0.3) : 7;
      next = { ...next, hp: Math.min(next.maxHp, next.hp + amount) };
      controllerRef.current?.battleHeal(amount);
    } else if (selectedSpell === "shield") {
      setShielded(correct);
      controllerRef.current?.battleShield();
    } else {
      const affinity =
        selectedSpell === "light" && enemyRef.current.kind !== "shadow_spider"
          ? 1.35
          : 1;
      const baseDamage = Math.max(
          3,
          Math.round(
            next.attack * spell.power * affinity * (0.9 + Math.random() * 0.2),
          ),
        ),
        damage = correct
          ? baseDamage
          : Math.max(2, Math.round(baseDamage * 0.25));
      const damaged = {
        ...enemyRef.current,
        hp: Math.max(0, enemyRef.current.hp - damage),
      };
      setEnemy(damaged);
      enemyRef.current = damaged;
      controllerRef.current?.battlePlayer(selectedSpell, damage);
      if (damaged.hp <= 0) {
        setCombatQuestion(null);
        window.setTimeout(() => winBattle(damaged, next), 750);
        return;
      }
    }
    setProgress(next);
    progressRef.current = next;
    setCombatQuestion(null);
    window.setTimeout(() => enemyTurn(next), 850);
  }
  function enemyTurn(base: GameProgressState) {
    const foe = enemyRef.current;
    if (!foe) return;
    const raw = Math.max(3, foe.attack - Math.floor(base.defense * 0.5)),
      damage = shielded ? Math.ceil(raw * 0.25) : raw;
    setShielded(false);
    controllerRef.current?.battleEnemy(damage);
    const next = { ...base, hp: Math.max(0, base.hp - damage) };
    setProgress(next);
    progressRef.current = next;
    setCombatText(
      shielded
        ? `Hộ Thuẫn hấp thụ phần lớn đòn đánh. Bạn mất ${damage} HP.`
        : `${foe.name} phản kích, gây ${damage} sát thương.`,
    );
    if (next.hp <= 0) {
      controllerRef.current?.battleEnd(false);
      setBattleWon(false);
      window.setTimeout(() => setModal("result"), 650);
    } else window.setTimeout(() => setBusy(false), 600);
  }
  async function winBattle(foe: Enemy, base: GameProgressState) {
    controllerRef.current?.battleEnd(true);
    if (!muted) sound("victory");
    await save(base);
    const next = applyBattleVictory(base, foe.id, foe.kind);
    await applyEvent(
      { action: "battle_victory", enemyId: foe.id, enemyKind: foe.kind },
      next,
    );
    setBattleWon(true);
    window.setTimeout(() => setModal("result"), 650);
  }
  function returnWorld(defeated = false) {
    let next = progressRef.current;
    if (defeated) {
      next = {
        ...next,
        hp: next.maxHp,
        mp: next.maxMp,
        currentMap: "academy_courtyard",
        worldX: 250,
        worldY: 500,
      };
      void save(next);
      controllerRef.current?.returnToWorld();
      controllerRef.current?.transitionTo("academy_courtyard", 250, 500);
    } else controllerRef.current?.returnToWorld();
    setModal(null);
    setEnemy(null);
    enemyRef.current = null;
    setCombatQuestion(null);
    setBusy(false);
  }
  function startBroom() {
    setBroom({
      active: true,
      score: 0,
      seconds: 35,
      won: false,
      finished: false,
    });
    controllerRef.current?.startBroom();
  }
  function finishBroom(score: number, won: boolean) {
    setBroom({ active: true, score, seconds: 0, won, finished: true });
    const next = completeBroomTrial(progressRef.current, score);
    if (next !== progressRef.current)
      void applyEvent({ action: "broom_complete", score }, next);
    setModal("result");
  }
  function closeBroom() {
    controllerRef.current?.returnToWorld();
    setBroom({
      active: false,
      score: 0,
      seconds: 35,
      won: false,
      finished: false,
    });
    setModal(null);
  }
  function consume(item: "potion" | "ether") {
    const count = progress.inventory[item];
    if (!count) return;
    const next = {
      ...progress,
      inventory: { ...progress.inventory, [item]: count - 1 },
      ...(item === "potion"
        ? { hp: Math.min(progress.maxHp, progress.hp + 45) }
        : { mp: Math.min(progress.maxMp, progress.mp + 25) }),
    };
    void applyEvent({ action: "consume_item", item }, next);
    if (!muted) sound("heal");
  }
  const xpNeeded = xpForLevel(progress.level),
    questStage = progress.storyFlags.forestGuardianDefeated
      ? 4
      : progress.storyFlags.forestUnlocked
        ? 3
        : progress.storyFlags.metProfessor
          ? 2
          : 1;
  const missionGuide =
    progress.openingStage !== "complete"
      ? {
          home: "Đợi cú mèo đáp xuống, đi tới phong thư sáng trên bàn và nhấn E.",
          letter:
            "Đi tới chiếc rương ở góc dưới bên phải và nhấn E để chuẩn bị hành lý.",
          packed: "Đi xuống cửa ở giữa cuối phòng và nhấn E để đến sân ga.",
          station: "Đi tới cửa toa tàu đang mở ở phía trên bên phải và nhấn E.",
          train:
            "Đi dọc lối giữa toa tới cánh cửa ngoài cùng bên phải và nhấn E.",
          castle:
            "Theo con đường đá lên cổng lâu đài rồi nhấn E để vào Đại Sảnh.",
          sorting: "Tiến đến gần Mũ Phân Viện ở cuối thảm xanh và nhấn E.",
        }[progress.openingStage]
      : questStage === 1
        ? "Nói chuyện với Hiệu trưởng tại Đại Sảnh."
        : questStage === 2
          ? "Qua hành lang và vào Lớp Bùa Chú để học phép."
          : "Theo hành lang ra sân trường và điều tra Rừng Hắc Nguyệt.";

  const modalBody = useMemo(() => {
    if (modal === "letter")
      return (
        <div className={`${styles.panelBody} ${styles.letterScene}`}>
          <div className={styles.waxSeal}>H</div>
          <span className={styles.eyebrow}>
            CHƯƠNG I · LÁ THƯ TỪ THẾ GIỚI PHÉP THUẬT
          </span>
          <h2>Học Viện Phép Thuật Hogwarts</h2>
          <p>Kính gửi tân học viên,</p>
          <p>
            Chúng tôi hân hạnh thông báo rằng bạn đã được nhận vào năm học đầu
            tiên. Hãy mang theo đũa phép, hành lý và một trái tim sẵn sàng khám
            phá. Chuyến tàu khởi hành từ sân ga King&apos;s Cross.
          </p>
          <p className={styles.signature}>Phòng Tuyển Sinh Hogwarts</p>
          <button
            className={styles.primary}
            disabled={openingBusy}
            onClick={async () => {
              const saved = await advanceOpeningStage("letter");
              if (saved?.openingStage === "letter") {
                setModal(null);
                controllerRef.current?.transitionTo("home_bedroom", 760, 690);
                setDialog({
                  speaker: "Lá thư nhập học",
                  text: "Hãy đến chiếc rương cạnh bàn và chuẩn bị hành lý. Dùng WASD hoặc các phím mũi tên để di chuyển.",
                  portrait: "✉",
                });
              }
            }}
          >
            Nhận lời nhập học
          </button>
        </div>
      );
    if (modal === "packing")
      return (
        <div className={`${styles.panelBody} ${styles.packingScene}`}>
          <span className={styles.eyebrow}>CHUẨN BỊ NHẬP HỌC</span>
          <h2>Chiếc rương đầu tiên</h2>
          <div className={styles.packList}>
            <span>✓ Áo choàng học viên</span>
            <span>✓ Đũa phép tập sự</span>
            <span>✓ Sách nhập môn bùa chú</span>
            <span>✓ Vở luyện Hán tự</span>
          </div>
          <p>
            Mọi thứ đã sẵn sàng. Cánh cửa căn phòng giờ dẫn tới chuyến đi lớn
            nhất của bạn.
          </p>
          <button
            className={styles.primary}
            disabled={openingBusy}
            onClick={async () => {
              const saved = await advanceOpeningStage("packed");
              if (saved?.openingStage === "packed") {
                setModal(null);
                controllerRef.current?.transitionTo("home_bedroom", 760, 690);
              }
            }}
          >
            Đóng rương hành lý
          </button>
        </div>
      );
    if (modal === "trainStory")
      return (
        <div className={`${styles.panelBody} ${styles.cinematic}`}>
          <div className={styles.trainWindow} />
          <span className={styles.eyebrow}>CHUYẾN TÀU VỀ PHƯƠNG BẮC</span>
          <h2>Một thế giới khác đang mở ra</h2>
          <p>
            Những mái nhà lùi dần sau khung cửa. Đồng cỏ, núi cao và hồ nước nối
            tiếp nhau trong ánh chiều. Trên hành lang, những học viên mới rì rầm
            kể về phép thuật.
          </p>
          <button className={styles.primary} onClick={() => setModal(null)}>
            Khám phá toa tàu
          </button>
        </div>
      );
    if (modal === "castleStory")
      return (
        <div className={`${styles.panelBody} ${styles.cinematic}`}>
          <div className={styles.castleVista} />
          <span className={styles.eyebrow}>LẦN ĐẦU NHÌN THẤY HOGWARTS</span>
          <h2>Lâu đài bên hồ đen</h2>
          <p>
            Hàng trăm ô cửa sáng vàng phản chiếu trên mặt nước. Những ngọn tháp
            vươn lên giữa trời sao, còn con đường đá dẫn thẳng tới cánh cửa Đại
            Sảnh.
          </p>
          <button className={styles.primary} onClick={() => setModal(null)}>
            Bước xuống sân trường
          </button>
        </div>
      );
    if (modal === "sorting") {
      const question = SORTING_QUESTIONS[sortingAnswers.length];
      return (
        <div className={`${styles.panelBody} ${styles.sortingScene}`}>
          <div className={styles.hatPortrait} />
          <span className={styles.eyebrow}>LỄ PHÂN VIỆN</span>
          <h2>
            {sortingResult
              ? "Chiếc mũ đã quyết định…"
              : "“Ta nhìn thấy rất nhiều điều trong đầu con…”"}
          </h2>
          {sortingResult && (
            <div
              className={`${styles.houseReveal} ${styles[sortingResult.toLowerCase()]}`}
            >
              <small>NGÔI NHÀ CỦA BẠN</small>
              <strong>{sortingResult}</strong>
              <span>
                Ánh nến bùng sáng, cả bàn tiệc vang lên tiếng chào mừng.
              </span>
            </div>
          )}
          {question && (
            <>
              <p className={styles.sortingCount}>
                CÂU HỎI {sortingAnswers.length + 1}/{SORTING_QUESTIONS.length}
              </p>
              <div className={styles.prompt}>{question.prompt}</div>
              <div className={styles.sortingAnswers}>
                {question.answers.map((answer) => (
                  <button
                    key={answer.house}
                    disabled={openingBusy}
                    onClick={() => void chooseSortingAnswer(answer.house)}
                  >
                    {answer.label}
                  </button>
                ))}
              </div>
            </>
          )}
          {openingBusy && (
            <p className={styles.hatThinking}>Chiếc mũ đang cân nhắc…</p>
          )}
        </div>
      );
    }
    if (modal === "classroom") {
      const q = classQuestions[classIndex],
        finished =
          classIndex === classQuestions.length - 1 &&
          Boolean(classFeedback) &&
          progressRef.current.storyFlags.classCompleted;
      return (
        <>
          <div className={styles.panelHead}>
            <h2>Tiết Bùa Chú · Hỏa Tinh</h2>
            <button className={styles.close} onClick={closeClassroom}>
              ×
            </button>
          </div>
          <div className={`${styles.panelBody} ${styles.classroom}`}>
            <div className={styles.professorCard}>
              <div className={styles.professorGlyph}>璃</div>
              <h3>Giảng sư Lyra</h3>
              <p>
                “Đừng đọc như một mật mã. Hãy để âm, nghĩa và hình của chữ cùng
                hội tụ.”
              </p>
            </div>
            <div>
              {q && (
                <>
                  <div className={styles.lessonProgress}>
                    <span
                      style={{
                        width: `${((classIndex + 1) / classQuestions.length) * 100}%`,
                      }}
                    />
                  </div>
                  <p className={styles.questionLabel}>
                    ẤN CHÚ {classIndex + 1}/{classQuestions.length}
                  </p>
                  <div className={styles.prompt}>{q.prompt}</div>
                  <div className={styles.answers}>
                    {q.answers.map((answer) => (
                      <button
                        key={answer}
                        className={styles.answer}
                        disabled={Boolean(classFeedback)}
                        onClick={() => void answerClass(answer)}
                      >
                        {answer}
                      </button>
                    ))}
                  </div>
                  <div
                    className={`${styles.feedback} ${classFeedback.startsWith("Chính") ? styles.correct : classFeedback ? styles.wrong : ""}`}
                  >
                    {classFeedback}
                  </div>
                </>
              )}
              {finished && (
                <button className={styles.primary} onClick={closeClassroom}>
                  Nhận Spellbook
                </button>
              )}
            </div>
          </div>
        </>
      );
    }
    if (modal === "spellbook")
      return (
        <>
          <div className={styles.panelHead}>
            <h2>Spellbook Hogwarts</h2>
            <button className={styles.close} onClick={() => setModal(null)}>
              ×
            </button>
          </div>
          <div className={`${styles.panelBody} ${styles.grid}`}>
            {(Object.keys(SPELLS) as SpellId[]).map((id) => {
              const spell = SPELLS[id],
                unlocked = progress.skills.includes(id);
              return (
                <div
                  key={id}
                  className={`${styles.card} ${unlocked ? styles.unlocked : styles.locked}`}
                >
                  <div className={styles.rune}>{spell.rune}</div>
                  <strong>{spell.name}</strong>
                  <small>
                    {spell.hanzi} · {spell.mp} MP
                    <br />
                    {spell.note}
                    <br />
                    {unlocked ? "Đã lĩnh hội" : "Chưa mở khóa"}
                  </small>
                </div>
              );
            })}
          </div>
        </>
      );
    if (modal === "inventory")
      return (
        <>
          <div className={styles.panelHead}>
            <h2>Hòm Pháp Cụ</h2>
            <button className={styles.close} onClick={() => setModal(null)}>
              ×
            </button>
          </div>
          <div className={`${styles.panelBody} ${styles.grid}`}>
            <div className={styles.card}>
              <div className={styles.rune}>药</div>
              <strong>Dược hồi sinh ×{progress.inventory.potion}</strong>
              <small>Hồi 45 HP</small>
              <button
                className={styles.primary}
                onClick={() => consume("potion")}
              >
                Dùng
              </button>
            </div>
            <div className={styles.card}>
              <div className={styles.rune}>露</div>
              <strong>Tinh lộ ×{progress.inventory.ether}</strong>
              <small>Hồi 25 MP</small>
              <button
                className={styles.primary}
                onClick={() => consume("ether")}
              >
                Dùng
              </button>
            </div>
            <div className={styles.card}>
              <div className={styles.rune}>印</div>
              <strong>Cổ ấn ×{progress.inventory.bambooSeal}</strong>
              <small>Di vật được bảo toàn từ hành trình trước.</small>
            </div>
          </div>
        </>
      );
    if (modal === "quests")
      return (
        <>
          <div className={styles.panelHead}>
            <h2>Nhật Ký Hogwarts</h2>
            <button className={styles.close} onClick={() => setModal(null)}>
              ×
            </button>
          </div>
          <div className={`${styles.panelBody} ${styles.grid}`}>
            <div
              className={`${styles.card} ${questStage > 1 ? styles.unlocked : ""}`}
            >
              <strong>① Lời chào nhập học</strong>
              <small>Gặp Hiệu trưởng Seraphine tại Đại Sảnh.</small>
            </div>
            <div
              className={`${styles.card} ${questStage > 2 ? styles.unlocked : ""}`}
            >
              <strong>② Tiết Bùa Chú</strong>
              <small>Đạt ít nhất 3/4 ấn chú cùng Giảng sư Lyra.</small>
            </div>
            <div
              className={`${styles.card} ${questStage > 3 ? styles.unlocked : ""}`}
            >
              <strong>③ Dao động Hắc Nguyệt</strong>
              <small>
                Qua sân trường, vào rừng và điều tra sinh vật bóng tối.
              </small>
            </div>
            <div
              className={`${styles.card} ${progress.storyFlags.forestGuardianDefeated ? styles.unlocked : ""}`}
            >
              <strong>④ Hộ Thần Cổ</strong>
              <small>
                {progress.storyFlags.forestGuardianDefeated
                  ? "Đã hóa giải lời nguyền của Hộ Thần."
                  : "Đánh bại Hộ Thần tại cuối đường rừng."}
              </small>
            </div>
          </div>
        </>
      );
    if (modal === "worldmap")
      return (
        <>
          <div className={styles.panelHead}>
            <h2>Tinh Đồ Học Viện</h2>
            <button className={styles.close} onClick={() => setModal(null)}>
              ×
            </button>
          </div>
          <div className={`${styles.panelBody} ${styles.mapGrid}`}>
            {Object.values(ACADEMY_MAPS).map((map) => {
              const known = progress.discoveredMaps.includes(map.id),
                current = progress.currentMap === map.id;
              return (
                <div
                  key={map.id}
                  className={`${styles.mapNode} ${known ? "" : styles.locked} ${current ? styles.current : ""}`}
                >
                  {known ? map.name : "Chưa khám phá"}
                </div>
              );
            })}
          </div>
        </>
      );
    if (modal === "menu")
      return (
        <>
          <div className={styles.panelHead}>
            <h2>Tạm Dừng</h2>
            <button className={styles.close} onClick={() => setModal(null)}>
              ×
            </button>
          </div>
          <div className={`${styles.panelBody} ${styles.grid}`}>
            <div className={styles.card}>
              <strong>Tiếp tục</strong>
              <small>Quay lại hành trình hiện tại.</small>
              <button className={styles.primary} onClick={() => setModal(null)}>
                Tiếp tục
              </button>
            </div>
            <div className={styles.card}>
              <strong>Âm thanh</strong>
              <small>Hiệu ứng đang {muted ? "tắt" : "bật"}.</small>
              <button
                className={styles.primary}
                onClick={() => setMuted(!muted)}
              >
                {muted ? "Bật" : "Tắt"}
              </button>
            </div>
            <div className={styles.card}>
              <strong>Lưu tiến độ</strong>
              <small>{saveLabel}</small>
              <button
                className={styles.primary}
                onClick={() => void save(progressRef.current)}
              >
                Lưu ngay
              </button>
            </div>
            <div className={styles.card}>
              <strong>Thoát học viện</strong>
              <small>Trở về không gian học tập.</small>
              <button
                className={styles.primary}
                onClick={() => {
                  void save(progressRef.current);
                  window.location.href = appPath("/home/student");
                }}
              >
                Thoát game
              </button>
            </div>
          </div>
        </>
      );
    if (modal === "result" && broom.active)
      return (
        <div className={`${styles.panelBody} ${styles.result}`}>
          <div className={styles.resultRune}>{broom.won ? "翔" : "练"}</div>
          <h2>{broom.won ? "Hoàn thành Phi Cầu!" : "Hãy thử lại đường bay"}</h2>
          <p>
            Điểm của bạn: <b>{broom.score}</b> · Kỷ lục:{" "}
            <b>{progress.broomBestScore}</b>
          </p>
          <button className={styles.primary} onClick={closeBroom}>
            Trở lại sân tập
          </button>
        </div>
      );
    if (modal === "result" && enemy)
      return (
        <div className={`${styles.panelBody} ${styles.result}`}>
          <div className={styles.resultRune}>{battleWon ? "勝" : "醒"}</div>
          <h2>{battleWon ? "Đấu phép thắng lợi" : "Pháp lực đã cạn"}</h2>
          <p>
            {battleWon
              ? `${enemy.name} tan vào làn sương. Bạn nhận được tri thức và phần thưởng.`
              : "Bạn được đưa về Sân Thiên Phong để hồi phục. Không mất vàng hoặc EXP."}
          </p>
          {battleWon && (
            <div className={styles.rewards}>
              <span>+{enemy.xp} EXP</span>
              <span>+{enemy.gold} vàng</span>
            </div>
          )}
          <button
            className={styles.primary}
            onClick={() => returnWorld(!battleWon)}
          >
            {battleWon ? "Tiếp tục khám phá" : "Tỉnh lại tại học viện"}
          </button>
        </div>
      );
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    modal,
    progress,
    classQuestions,
    classIndex,
    classCorrect,
    classFeedback,
    enemy,
    battleWon,
    broom,
    muted,
    saveLabel,
    sortingAnswers,
    sortingResult,
    openingBusy,
  ]);

  return (
    <div
      className={styles.page}
      style={{
        "--astral-hall-image": `url("${appPath("/game/magic-school/maps/grand-hall.webp")}")`,
        "--astral-student-image": `url("${appPath("/game/magic-school/characters/student-sheet.png")}")`,
        "--astral-hat-image": `url("${appPath("/game/magic-school/characters/sorting-hat.png")}")`,
      } as CSSProperties}
    >
      <div className={styles.frame}>
        <div ref={mountRef} className={styles.canvas} />
        {(!hydrated || !ready) && (
          <div className={styles.loading}>
            <div className={styles.loadingInner}>
              <div className={styles.crest}>H</div>
              <h1>Học Viện Phép Thuật</h1>
              <p>ĐANG MỞ CÁNH CỬA PHÉP THUẬT</p>
            </div>
          </div>
        )}
        <div className={styles.hud}>
          <div className={styles.status}>
            <div className={styles.avatar} aria-label="Chân dung học viên" />
            <div className={styles.identity}>
              Tân Học Viên{" "}
              <span className={styles.badge}>LV {progress.level}</span>
              {progress.house && (
                <span
                  className={`${styles.houseBadge} ${styles[progress.house.toLowerCase()]}`}
                >
                  {progress.house}
                </span>
              )}
            </div>
            <div className={styles.gold}>◇ {progress.gold}</div>
            <div className={styles.bars}>
              <div className={styles.bar}>
                <div
                  className={`${styles.fill} ${styles.hp}`}
                  style={{ width: `${(progress.hp / progress.maxHp) * 100}%` }}
                />
                <span className={styles.barText}>
                  HP {progress.hp}/{progress.maxHp}
                </span>
              </div>
              <div className={styles.bar}>
                <div
                  className={`${styles.fill} ${styles.mp}`}
                  style={{ width: `${(progress.mp / progress.maxMp) * 100}%` }}
                />
                <span className={styles.barText}>
                  MP {progress.mp}/{progress.maxMp}
                </span>
              </div>
              <div className={styles.bar}>
                <div
                  className={`${styles.fill} ${styles.xp}`}
                  style={{ width: `${(progress.xp / xpNeeded) * 100}%` }}
                />
                <span className={styles.barText}>
                  EXP {progress.xp}/{xpNeeded}
                </span>
              </div>
            </div>
          </div>
          {!enemy && !broom.active && (
            <>
              <div className={styles.area}>
                <strong>{area.name}</strong>
                <small>{area.subtitle}</small>
              </div>
              <div className={styles.tools}>
                <button
                  className={styles.tool}
                  title="Nhiệm vụ"
                  onClick={() => setModal("quests")}
                >
                  卷
                </button>
                <button
                  className={styles.tool}
                  title="Spellbook"
                  onClick={() => setModal("spellbook")}
                >
                  术
                </button>
                <button
                  className={styles.tool}
                  title="Tinh đồ"
                  onClick={() => setModal("worldmap")}
                >
                  图
                </button>
                <button
                  className={styles.tool}
                  title="Inventory"
                  onClick={() => setModal("inventory")}
                >
                  箱
                </button>
                <button
                  className={styles.tool}
                  title="Menu"
                  onClick={() => setModal("menu")}
                >
                  ☰
                </button>
              </div>
              <div className={styles.quest}>
                <div className={styles.questTitle}>NHIỆM VỤ CHÍNH</div>
                {progress.openingStage !== "complete" ? (
                  <>
                    <strong>
                      {
                        (
                          {
                            home: "Lá Thư Bất Ngờ",
                            letter: "Chuẩn Bị Nhập Học",
                            packed: "Đến Sân Ga",
                            station: "Lên Tàu Hogwarts",
                            train: "Hành Trình Phương Bắc",
                            castle: "Bước Vào Đại Sảnh",
                            sorting: "Mũ Phân Viện",
                          } as Record<string, string>
                        )[progress.openingStage]
                      }
                    </strong>
                    <div
                      className={`${styles.objective} ${["station", "train", "castle", "sorting"].includes(progress.openingStage) ? styles.done : ""}`}
                    >
                      <span className={styles.diamond}>◆</span> Nhận thư và
                      chuẩn bị
                    </div>
                    <div
                      className={`${styles.objective} ${["castle", "sorting"].includes(progress.openingStage) ? styles.done : ""}`}
                    >
                      <span className={styles.diamond}>◆</span> Đi tàu đến
                      Hogwarts
                    </div>
                    <div
                      className={`${styles.objective} ${progress.openingStage === "sorting" ? styles.done : ""}`}
                    >
                      <span className={styles.diamond}>◆</span> Tham dự Lễ Phân
                      Viện
                    </div>
                  </>
                ) : (
                  <>
                    <strong>
                      {questStage === 1
                        ? "Lời Chào Nhập Học"
                        : questStage === 2
                          ? "Tiết Bùa Chú"
                          : questStage === 3
                            ? "Dao Động Hắc Nguyệt"
                            : "Hộ Thần Đã Thức Tỉnh"}
                    </strong>
                    <div
                      className={`${styles.objective} ${questStage > 1 ? styles.done : ""}`}
                    >
                      <span className={styles.diamond}>◆</span> Gặp Hiệu trưởng
                    </div>
                    <div
                      className={`${styles.objective} ${questStage > 2 ? styles.done : ""}`}
                    >
                      <span className={styles.diamond}>◆</span> Học phép cùng
                      Lyra
                    </div>
                    <div
                      className={`${styles.objective} ${questStage > 3 ? styles.done : ""}`}
                    >
                      <span className={styles.diamond}>◆</span> Điều tra khu
                      rừng
                    </div>
                  </>
                )}
              </div>
              <div className={styles.missionGuide}>
                <span>CHỈ DẪN NHIỆM VỤ</span>
                <p>{missionGuide}</p>
                <small>
                  WASD / phím mũi tên để đi · E hoặc Space để tương tác
                </small>
              </div>
              {hint && <div className={styles.hint}>{hint}</div>}
              <div className={styles.joystick}>
                <button
                  className={`${styles.joy} ${styles.up}`}
                  onPointerDown={() => controllerRef.current?.move(0, -1)}
                  onPointerUp={() => controllerRef.current?.move(0, 0)}
                >
                  ▲
                </button>
                <button
                  className={`${styles.joy} ${styles.left}`}
                  onPointerDown={() => controllerRef.current?.move(-1, 0)}
                  onPointerUp={() => controllerRef.current?.move(0, 0)}
                >
                  ◀
                </button>
                <button
                  className={`${styles.joy} ${styles.down}`}
                  onPointerDown={() => controllerRef.current?.move(0, 1)}
                  onPointerUp={() => controllerRef.current?.move(0, 0)}
                >
                  ▼
                </button>
                <button
                  className={`${styles.joy} ${styles.right}`}
                  onPointerDown={() => controllerRef.current?.move(1, 0)}
                  onPointerUp={() => controllerRef.current?.move(0, 0)}
                >
                  ▶
                </button>
              </div>
              <button
                className={styles.interact}
                onClick={() => controllerRef.current?.interact()}
              >
                E
              </button>
            </>
          )}
          {dialog && (
            <div className={styles.dialog}>
              <div className={styles.portrait}>{dialog.portrait}</div>
              <div>
                <div className={styles.speaker}>{dialog.speaker}</div>
                <p>{dialog.text}</p>
                <button
                  className={styles.next}
                  onClick={() => {
                    setDialog(null);
                    if (
                      dialog.speaker === "Hiệu trưởng Seraphine" &&
                      !progressRef.current.storyFlags.metProfessor
                    ) {
                      const next = {
                        ...progressRef.current,
                        storyFlags: {
                          ...progressRef.current.storyFlags,
                          metProfessor: true,
                        },
                      };
                      void save(next);
                    }
                  }}
                >
                  Tiếp tục ▸
                </button>
              </div>
            </div>
          )}
          {enemy && modal !== "result" && (
            <div className={styles.battle}>
              <div className={styles.enemy}>
                <div className={styles.enemyName}>
                  <span>{enemy.name}</span>
                  <span>Lv.{enemy.level}</span>
                </div>
                <div
                  className={styles.bar}
                  style={{ marginTop: 7, height: 13 }}
                >
                  <div
                    className={`${styles.fill} ${styles.hp}`}
                    style={{ width: `${(enemy.hp / enemy.maxHp) * 100}%` }}
                  />
                  <span className={styles.barText}>
                    {enemy.hp}/{enemy.maxHp}
                  </span>
                </div>
              </div>
              <div className={styles.combatPanel}>
                <div className={styles.combatLog}>
                  <span className={styles.turn}>
                    {busy ? "PHÁP THUẬT ĐANG THI TRIỂN" : "LƯỢT CỦA BẠN"}
                  </span>
                  <p>{combatText}</p>
                  <div className={styles.stats}>
                    ATK {progress.attack} · DEF {progress.defense}{" "}
                    {shielded ? "· HỘ THUẪN" : ""}
                  </div>
                </div>
                {combatQuestion ? (
                  <div className={styles.combatQuestion}>
                    <div className={styles.prompt}>{combatQuestion.prompt}</div>
                    <div className={styles.answers}>
                      {combatQuestion.answers.map((answer) => (
                        <button
                          key={answer}
                          className={styles.answer}
                          disabled={busy}
                          onClick={() => void answerCombat(answer)}
                        >
                          {answer}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className={styles.spellGrid}>
                    {(
                      [
                        "basic",
                        "fire",
                        "light",
                        "water",
                        "shield",
                        "lightning",
                      ] as SpellId[]
                    ).map((id) => {
                      const spell = SPELLS[id];
                      return (
                        <button
                          key={id}
                          className={styles.spell}
                          disabled={
                            busy ||
                            !progress.skills.includes(id) ||
                            progress.mp < spell.mp
                          }
                          onClick={() => cast(id)}
                        >
                          {spell.rune} {spell.name}
                          <small>
                            {spell.mp} MP · {spell.note}
                          </small>
                        </button>
                      );
                    })}
                    <button
                      className={styles.spell}
                      onClick={() => setModal("inventory")}
                    >
                      箱 Pháp cụ<small>Dược phẩm và vật phẩm</small>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
          {broom.active && !broom.finished && (
            <div className={styles.broomHud}>
              <div className={styles.broomScore}>
                <span>ĐIỂM {broom.score}</span>
                <span>{broom.seconds}s</span>
              </div>
              <div className={styles.broomHelp}>
                W/S hoặc ▲/▼ · Bay qua vòng, thu tinh cầu, né chướng ngại · Mục
                tiêu 600
              </div>
              <div className={styles.joystick}>
                <button
                  className={`${styles.joy} ${styles.up}`}
                  onPointerDown={() => controllerRef.current?.broomMove(-1)}
                  onPointerUp={() => controllerRef.current?.broomMove(0)}
                >
                  ▲
                </button>
                <button
                  className={`${styles.joy} ${styles.down}`}
                  onPointerDown={() => controllerRef.current?.broomMove(1)}
                  onPointerUp={() => controllerRef.current?.broomMove(0)}
                >
                  ▼
                </button>
              </div>
            </div>
          )}
          {modal && (
            <div className={styles.overlay}>
              <div className={styles.panel}>{modalBody}</div>
            </div>
          )}
          <div className={styles.save}>{saveLabel}</div>
        </div>
      </div>
    </div>
  );
}
