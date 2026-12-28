"use client";

import { apiPath, appPath } from "@/lib/app-url";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./game.module.css";
import {
  DEFAULT_GAME_PROGRESS,
  xpForLevel,
  type GameProgressState,
  type GameVocabulary,
} from "@/lib/game/types";

type EnemyKind = "slime" | "wolf" | "spirit" | "boss";
type Enemy = { id: string; kind: EnemyKind; name: string; level: number; hp: number; maxHp: number; attack: number; gold: number; xp: number };
type Modal = "inventory" | "skills" | "quests" | "menu" | "victory" | "defeat" | null;
type Question = { word: GameVocabulary; mode: "meaning" | "hanzi" | "pinyin"; prompt: string; answers: string[]; expected: string };
type PhaserGame = import("phaser").Game;

const FALLBACK_VOCABULARY: GameVocabulary[] = [
  { id: "local-fire", hanzi: "火", pinyin: "huǒ", meaningVi: "lửa", audioUrl: null, hskLevel: "HSK1" },
  { id: "local-water", hanzi: "水", pinyin: "shuǐ", meaningVi: "nước", audioUrl: null, hskLevel: "HSK1" },
  { id: "local-tree", hanzi: "树", pinyin: "shù", meaningVi: "cây", audioUrl: null, hskLevel: "HSK1" },
  { id: "local-moon", hanzi: "月", pinyin: "yuè", meaningVi: "mặt trăng", audioUrl: null, hskLevel: "HSK1" },
  { id: "local-mountain", hanzi: "山", pinyin: "shān", meaningVi: "núi", audioUrl: null, hskLevel: "HSK1" },
  { id: "local-person", hanzi: "人", pinyin: "rén", meaningVi: "người", audioUrl: null, hskLevel: "HSK1" },
];

const ENEMIES: Record<EnemyKind, Omit<Enemy, "id">> = {
  slime: { kind: "slime", name: "Trúc Diệp Slime", level: 1, hp: 44, maxHp: 44, attack: 9, gold: 12, xp: 25 },
  wolf: { kind: "wolf", name: "Sói Linh", level: 2, hp: 62, maxHp: 62, attack: 12, gold: 18, xp: 34 },
  spirit: { kind: "spirit", name: "Yêu Tinh Trúc", level: 3, hp: 78, maxHp: 78, attack: 14, gold: 24, xp: 42 },
  boss: { kind: "boss", name: "Trúc Lâm Yêu Vương", level: 5, hp: 190, maxHp: 190, attack: 18, gold: 120, xp: 130 },
};

const SKILLS = {
  basic: { name: "普通攻击", vi: "Đánh thường", mp: 0, multiplier: 1, icon: "⚔" },
  fire: { name: "火球术", vi: "Hỏa Cầu Thuật", mp: 8, multiplier: 1.65, icon: "火" },
  water: { name: "水疗术", vi: "Thủy Liệu Thuật", mp: 10, multiplier: 0, icon: "水" },
  shield: { name: "铁壁术", vi: "Thiết Bích Thuật", mp: 7, multiplier: .35, icon: "盾" },
} as const;

function shuffled<T>(items: T[]) { return [...items].sort(() => Math.random() - .5); }

function buildQuestion(vocabulary: GameVocabulary[]): Question {
  const pool = vocabulary.length >= 4 ? vocabulary : FALLBACK_VOCABULARY;
  const word = pool[Math.floor(Math.random() * pool.length)];
  const mode = (["meaning", "hanzi", "pinyin"] as const)[Math.floor(Math.random() * 3)];
  const field = mode === "meaning" ? "meaningVi" : mode === "hanzi" ? "hanzi" : "pinyin";
  const expected = word[field];
  const distractors = shuffled(pool.filter((item) => item.id !== word.id)).slice(0, 3).map((item) => item[field]);
  return {
    word,
    mode,
    expected,
    prompt: mode === "meaning" ? `${word.hanzi} có nghĩa là gì?` : mode === "hanzi" ? `Chọn Hán tự: “${word.meaningVi}”` : `Pinyin của ${word.hanzi} là gì?`,
    answers: shuffled([expected, ...distractors]),
  };
}

function synthSound(kind: "hit" | "correct" | "wrong" | "heal" | "victory") {
  try {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const frequencies = { hit: 130, correct: 620, wrong: 115, heal: 440, victory: 780 };
    oscillator.frequency.setValueAtTime(frequencies[kind], context.currentTime);
    if (kind === "correct" || kind === "victory") oscillator.frequency.exponentialRampToValueAtTime(frequencies[kind] * 1.5, context.currentTime + .18);
    gain.gain.setValueAtTime(.055, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .22);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(); oscillator.stop(context.currentTime + .23);
  } catch {}
}

export default function BambooAdventure() {
  const mountRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<PhaserGame | null>(null);
  const progressRef = useRef(DEFAULT_GAME_PROGRESS);
  const [ready, setReady] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [progress, setProgress] = useState<GameProgressState>(DEFAULT_GAME_PROGRESS);
  const [vocabulary, setVocabulary] = useState<GameVocabulary[]>(FALLBACK_VOCABULARY);
  const [enemy, setEnemy] = useState<Enemy | null>(null);
  const enemyRef = useRef<Enemy | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [dialog, setDialog] = useState<{ name: string; text: string } | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [selectedSkill, setSelectedSkill] = useState<keyof typeof SKILLS | null>(null);
  const [combatText, setCombatText] = useState("Một luồng yêu khí đang tới gần…");
  const [busy, setBusy] = useState(false);
  const [shielded, setShielded] = useState(false);
  const [saveLabel, setSaveLabel] = useState("Đang tải hành trình…");
  const [muted, setMuted] = useState(false);
  const [levelUp, setLevelUp] = useState(false);

  useEffect(() => { progressRef.current = progress; }, [progress]);
  useEffect(() => { enemyRef.current = enemy; }, [enemy]);

  const saveProgress = useCallback(async (next: GameProgressState) => {
    progressRef.current = next;
    setProgress(next);
    localStorage.setItem("funchinese-bamboo-adventure", JSON.stringify(next));
    setSaveLabel("Đang lưu…");
    try {
      const response = await fetch(apiPath("/api/student/game"), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
      if (!response.ok) throw new Error();
      setSaveLabel("Đã lưu vào tài khoản");
    } catch { setSaveLabel("Đã lưu trên thiết bị"); }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const response = await fetch(apiPath("/api/student/game"), { cache: "no-store" });
        if (!response.ok) throw new Error();
        const data = await response.json() as { progress: GameProgressState; vocabulary: GameVocabulary[] };
        if (!alive) return;
        setProgress(data.progress); progressRef.current = data.progress;
        if (data.vocabulary.length >= 4) setVocabulary(data.vocabulary);
        setSaveLabel("Tiến độ đã đồng bộ");
      } catch {
        const cached = localStorage.getItem("funchinese-bamboo-adventure");
        if (cached) try { const parsed = JSON.parse(cached) as GameProgressState; setProgress(parsed); progressRef.current = parsed; } catch {}
        setSaveLabel("Chế độ ngoại tuyến");
      } finally {
        if (alive) setHydrated(true);
      }
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!hydrated || !mountRef.current || gameRef.current) return;
    let destroyed = false;
    (async () => {
      const Phaser = (await import("phaser")).default;
      if (destroyed || !mountRef.current) return;

      const makeTexture = (scene: import("phaser").Scene, key: string, draw: (g: import("phaser").GameObjects.Graphics) => void, w = 48, h = 56) => {
        const g = scene.add.graphics(); draw(g); g.generateTexture(key, w, h); g.destroy();
      };

      class BootScene extends Phaser.Scene {
        constructor() { super("boot"); }
        preload() { this.load.image("battle-bg", "/game/bamboo-battle.png"); }
        create() {
          makeTexture(this, "hero-0", (g) => { g.fillStyle(0x0a1410).fillEllipse(24, 51, 28, 9); g.fillStyle(0x16251d).fillCircle(24, 15, 10); g.fillStyle(0xf0c39c).fillRect(17, 13, 14, 13); g.fillStyle(0x17664c).fillRoundedRect(13, 25, 22, 22, 5); g.fillStyle(0xe7bd5c).fillRect(13, 37, 22, 4); g.fillStyle(0x244336).fillRect(15, 45, 7, 8).fillRect(27, 45, 7, 8); g.lineStyle(3, 0xe8e0c7).lineBetween(34, 31, 44, 15); });
          makeTexture(this, "hero-1", (g) => { g.fillStyle(0x0a1410).fillEllipse(24, 51, 28, 9); g.fillStyle(0x16251d).fillCircle(24, 15, 10); g.fillStyle(0xf0c39c).fillRect(17, 13, 14, 13); g.fillStyle(0x1b795a).fillRoundedRect(13, 25, 22, 22, 5); g.fillStyle(0xe7bd5c).fillRect(13, 37, 22, 4); g.fillStyle(0x244336).fillRect(11, 45, 8, 8).fillRect(30, 43, 7, 10); g.lineStyle(3, 0xe8e0c7).lineBetween(34, 31, 44, 15); });
          makeTexture(this, "slime", (g) => { g.fillStyle(0x102019).fillEllipse(24, 45, 35, 10); g.fillStyle(0x55c36f).fillRoundedRect(6, 14, 36, 31, 14); g.fillStyle(0x91e58b).fillCircle(16, 14, 8); g.fillStyle(0xffffff).fillCircle(17, 28, 5).fillCircle(31, 28, 5); g.fillStyle(0x172a20).fillCircle(18, 29, 2).fillCircle(30, 29, 2); });
          makeTexture(this, "wolf", (g) => { g.fillStyle(0x122019).fillEllipse(25, 48, 41, 8); g.fillStyle(0x405068).fillEllipse(25, 31, 34, 23); g.fillStyle(0x63728c).fillTriangle(10, 23, 13, 5, 23, 20).fillTriangle(27, 19, 39, 5, 40, 25); g.fillStyle(0xb7d7ef).fillCircle(17, 28, 3).fillCircle(34, 27, 3); g.fillStyle(0x67e8f9).fillCircle(17, 28, 1).fillCircle(34, 27, 1); g.fillStyle(0x303c4d).fillRect(10, 39, 8, 12).fillRect(31, 39, 8, 12); });
          makeTexture(this, "spirit", (g) => { g.fillStyle(0x102019).fillEllipse(24, 49, 34, 8); g.fillStyle(0x2a8558).fillRoundedRect(10, 17, 28, 31, 8); g.fillStyle(0xa3e68e).fillCircle(24, 17, 12); g.fillStyle(0x17492e).fillTriangle(7, 14, 17, 4, 17, 22).fillTriangle(31, 20, 32, 3, 42, 14); g.fillStyle(0xfff0bc).fillCircle(20, 18, 3).fillCircle(29, 18, 3); g.fillStyle(0x5a351b).fillRect(38, 23, 4, 27); });
          makeTexture(this, "boss", (g) => { g.fillStyle(0x12151a).fillEllipse(40, 87, 70, 14); g.fillStyle(0x24573a).fillRoundedRect(10, 25, 60, 61, 18); g.fillStyle(0x542d70).fillCircle(40, 34, 27); g.fillStyle(0x51ba78).fillTriangle(6, 26, 21, 3, 27, 29).fillTriangle(54, 28, 62, 2, 75, 27); g.fillStyle(0xe9d0ff).fillCircle(29, 34, 6).fillCircle(52, 34, 6); g.fillStyle(0xb75cff).fillCircle(29, 34, 3).fillCircle(52, 34, 3); g.lineStyle(5, 0x7e4aa5).strokeCircle(40, 48, 31); }, 80, 96);
          makeTexture(this, "npc", (g) => { g.fillStyle(0x0b1711).fillEllipse(24, 51, 30, 8); g.fillStyle(0xe8b990).fillCircle(24, 16, 10); g.fillStyle(0xe7e0cf).fillTriangle(16, 20, 24, 37, 32, 20); g.fillStyle(0x4f3427).fillRoundedRect(13, 25, 22, 25, 5); g.fillStyle(0xd7b657).fillRect(12, 36, 24, 4); });
          this.scene.start("world");
        }
      }

      class WorldScene extends Phaser.Scene {
        player!: import("phaser").Types.Physics.Arcade.SpriteWithDynamicBody;
        keys!: Record<string, import("phaser").Input.Keyboard.Key>;
        mobile = { x: 0, y: 0 };
        nearby: { type: string; id: string } | null = null;
        constructor() { super("world"); }
        create() {
          const worldWidth = 2048, worldHeight = 1536;
          this.physics.world.setBounds(0, 0, worldWidth, worldHeight);
          const ground = this.add.graphics();
          ground.fillStyle(0x397044).fillRect(0, 0, worldWidth, worldHeight);
          for (let y = 0; y < worldHeight; y += 64) for (let x = 0; x < worldWidth; x += 64) {
            ground.fillStyle((x / 64 + y / 64) % 2 ? 0x3c7848 : 0x437f4c, 1).fillRect(x, y, 64, 64);
            if ((x * 3 + y) % 256 === 0) ground.fillStyle(0x70a45b).fillCircle(x + 16, y + 19, 3);
          }
          ground.fillStyle(0xa98755).fillRoundedRect(320, 0, 260, 1536, 80).fillRoundedRect(320, 610, 1320, 230, 70);
          ground.fillStyle(0x2a87a2).fillRect(1020, 0, 210, 600).fillRect(1020, 850, 210, 686);
          ground.fillStyle(0x8c5c31).fillRect(1010, 650, 230, 135);
          for (let x = 1015; x < 1240; x += 24) ground.lineStyle(3, 0x4e321d).lineBetween(x, 650, x, 785);
          const walls = this.physics.add.staticGroup();
          const addBamboo = (x: number, y: number) => {
            const shade = Phaser.Display.Color.GetColor(23 + (x % 3) * 6, 86 + (y % 4) * 7, 49);
            const stalk = this.add.rectangle(x, y, 13, 90, shade).setStrokeStyle(2, 0x153c25);
            this.add.ellipse(x - 13, y - 28, 34, 10, 0x317744).setAngle(-25);
            this.add.ellipse(x + 15, y - 8, 35, 10, 0x4a9957).setAngle(25);
            walls.add(stalk); (stalk.body as import("phaser").Physics.Arcade.StaticBody).setSize(20, 35).setOffset(-3, 50);
            stalk.setDepth(y);
          };
          for (let y = 50; y < worldHeight; y += 72) { addBamboo(45 + (y % 3) * 13, y); addBamboo(1950 - (y % 4) * 14, y); }
          for (let x = 120; x < 1950; x += 78) { if (x < 290 || x > 620) addBamboo(x, 50 + (x % 4) * 5); if (x < 280 || x > 1650) addBamboo(x, 1480 - (x % 3) * 7); }
          [[760,380],[870,990],[1470,330],[1650,1020],[760,1160],[1510,1180]].forEach(([x,y]) => { const r=this.add.ellipse(x,y,70,46,0x526257).setStrokeStyle(4,0x263b30).setDepth(y); walls.add(r); });
          for (let y = 0; y < 560; y += 50) walls.add(this.add.rectangle(1015, y, 18, 50, 0x256a78).setAlpha(.15));
          for (let y = 875; y < 1536; y += 50) walls.add(this.add.rectangle(1015, y, 18, 50, 0x256a78).setAlpha(.15));

          this.player = this.physics.add.sprite(progressRef.current.worldX, progressRef.current.worldY, "hero-0").setDepth(9999).setCollideWorldBounds(true);
          this.player.body.setSize(24, 24).setOffset(12, 30);
          this.physics.add.collider(this.player, walls);
          this.anims.create({ key: "hero-walk", frames: [{ key: "hero-0" }, { key: "hero-1" }], frameRate: 7, repeat: -1 });
          this.cameras.main.setBounds(0, 0, worldWidth, worldHeight).startFollow(this.player, true, .11, .11).setZoom(1.15);

          const npc = this.physics.add.staticSprite(550, 560, "npc").setDepth(560);
          npc.setData("interaction", { type: "npc", id: "master" });
          this.add.text(550, 520, "!", { fontFamily: "serif", fontSize: "22px", color: "#ffe073", stroke: "#5a2c12", strokeThickness: 4 }).setOrigin(.5).setDepth(700);
          const chest = this.add.rectangle(760, 700, 34, 25, progressRef.current.openedChests.includes("bamboo-chest") ? 0x6d5735 : 0xbd7a27).setStrokeStyle(4, 0x4b2c13).setDepth(700);
          this.physics.add.existing(chest, true); chest.setData("interaction", { type: "chest", id: "bamboo-chest" });
          const gate = this.add.circle(1520, 690, 58, 0x692d32, .8).setStrokeStyle(12, 0xd0493e).setDepth(690);
          this.physics.add.existing(gate, true); (gate.body as import("phaser").Physics.Arcade.StaticBody).setCircle(58); gate.setData("interaction", { type: "gate", id: "boss-gate" });
          this.add.text(1520, 690, "封", { fontFamily: "serif", fontSize: "34px", color: "#ffd17a" }).setOrigin(.5).setDepth(700);
          const interactables = this.physics.add.staticGroup(); interactables.add(npc).add(chest).add(gate);

          const enemyGroup = this.physics.add.group({ immovable: true, allowGravity: false });
          const placements: Array<[string,EnemyKind,number,number]> = [["slime-a","slime",820,600],["slime-b","slime",680,920],["slime-c","slime",1350,540],["wolf-a","wolf",1420,920],["spirit-a","spirit",530,1180]];
          placements.filter(([id]) => !progressRef.current.defeatedEnemies.includes(id)).forEach(([id,kind,x,y]) => {
            const mob = enemyGroup.create(x,y,kind) as import("phaser").Types.Physics.Arcade.SpriteWithDynamicBody;
            mob.setData("enemy", { id, kind }).setDepth(y); mob.body.setSize(34,28).setOffset(7,22);
            this.tweens.add({ targets: mob, y: y - 9, duration: 900 + Math.random()*300, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
          });
          this.physics.add.overlap(this.player, enemyGroup, (_, target) => {
            const mob = target as import("phaser").Physics.Arcade.Sprite;
            const data = mob.getData("enemy") as { id:string; kind:EnemyKind };
            if (!data || this.scene.isSleeping()) return;
            this.player.setVelocity(0); game.events.emit("encounter", data); this.scene.sleep(); this.scene.launch("battle", data);
          });

          this.keys = this.input.keyboard!.addKeys("W,A,S,D,UP,DOWN,LEFT,RIGHT,E,SPACE") as Record<string, import("phaser").Input.Keyboard.Key>;
          const checkNearby = () => {
            const entries = [npc, chest, gate]; let closestData: { type:string; id:string } | null = null; let distance = 82;
            entries.forEach((item) => { const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.x, item.y); if (d < distance) { distance = d; closestData = item.getData("interaction") as { type:string; id:string }; } });
            this.nearby = closestData;
            game.events.emit("nearby", (closestData as { type: string } | null)?.type ?? null);
          };
          this.time.addEvent({ delay: 150, loop: true, callback: checkNearby });
          game.events.on("mobile-direction", (direction: {x:number;y:number}) => { this.mobile = direction; });
          game.events.on("interact", () => this.interact());
          game.events.on("return-world", (position?: {x:number;y:number}) => { if (position) this.player.setPosition(position.x, position.y); this.scene.wake(); });
          game.events.on("remove-enemy", (id: string) => {
            enemyGroup.getChildren().forEach((child) => {
              const mob = child as import("phaser").Physics.Arcade.Sprite;
              if ((mob.getData("enemy") as { id?: string } | undefined)?.id === id) mob.destroy();
            });
          });
        }
        interact() {
          if (!this.nearby) return;
          if (this.nearby.type === "npc") game.events.emit("npc-dialog");
          if (this.nearby.type === "chest") game.events.emit("open-chest", this.nearby.id);
          if (this.nearby.type === "gate") game.events.emit("boss-gate");
        }
        update() {
          if (!this.player?.body) return;
          const x = (this.keys.A.isDown || this.keys.LEFT.isDown ? -1 : 0) + (this.keys.D.isDown || this.keys.RIGHT.isDown ? 1 : 0) + this.mobile.x;
          const y = (this.keys.W.isDown || this.keys.UP.isDown ? -1 : 0) + (this.keys.S.isDown || this.keys.DOWN.isDown ? 1 : 0) + this.mobile.y;
          const vector = new Phaser.Math.Vector2(x,y).normalize().scale(190);
          this.player.setVelocity(vector.x, vector.y);
          if (x || y) { this.player.play("hero-walk", true); this.player.setFlipX(x < 0); } else { this.player.stop(); this.player.setTexture("hero-0"); }
          this.player.setDepth(this.player.y + 30);
          if (Phaser.Input.Keyboard.JustDown(this.keys.E) || Phaser.Input.Keyboard.JustDown(this.keys.SPACE)) this.interact();
          if (this.game.getFrame() % 40 === 0) game.events.emit("world-position", { x: Math.round(this.player.x), y: Math.round(this.player.y) });
        }
      }

      class BattleScene extends Phaser.Scene {
        hero!: import("phaser").GameObjects.Sprite; foe!: import("phaser").GameObjects.Sprite;
        battleData!: { id:string; kind:EnemyKind };
        constructor() { super("battle"); }
        init(data: {id:string;kind:EnemyKind}) { this.battleData = data; }
        create() {
          this.add.image(640,360,"battle-bg").setDisplaySize(1280,720);
          this.add.rectangle(640,360,1280,720,0x07120d,.12);
          this.hero = this.add.sprite(315,410,"hero-0").setScale(2.45).setFlipX(false);
          this.foe = this.add.sprite(950,this.battleData.kind === "boss" ? 360 : 410,this.battleData.kind).setScale(this.battleData.kind === "boss" ? 2.2 : 2.6).setFlipX(true);
          this.tweens.add({ targets:this.foe, y:this.foe.y-10, duration:900, yoyo:true, repeat:-1, ease:"Sine.easeInOut" });
          ["battle-player","battle-heal","battle-shield","battle-enemy","battle-win","battle-lose"].forEach((event) => game.events.removeAllListeners(event));
          game.events.on("battle-player", (payload:{kind:string;damage:number}) => {
            if (!this.scene.isActive()) return;
            const startX=this.hero.x;
            this.tweens.add({ targets:this.hero, x:540, duration:160, yoyo:true, onYoyo:()=>{
              this.cameras.main.shake(130, payload.kind === "fire" ? .011 : .006); this.foe.setTint(0xffffff);
              this.time.delayedCall(90,()=>this.foe.clearTint()); this.floatDamage(this.foe.x,this.foe.y-80,payload.damage,0xffe383);
              if(payload.kind==="fire") this.burst(this.foe.x,this.foe.y,0xff5b2e);
            }, onComplete:()=>this.hero.x=startX });
          });
          game.events.on("battle-heal", (amount:number) => { this.burst(this.hero.x,this.hero.y,0x45d9e6); this.floatDamage(this.hero.x,this.hero.y-80,amount,0x68f0ae,"+"); });
          game.events.on("battle-shield", () => { const ring=this.add.circle(this.hero.x,this.hero.y,65,0x63b7ff,.18).setStrokeStyle(5,0x98d9ff); this.tweens.add({targets:ring,alpha:0,scale:1.35,duration:850,onComplete:()=>ring.destroy()}); });
          game.events.on("battle-enemy", (damage:number) => { const startX=this.foe.x; this.tweens.add({targets:this.foe,x:680,duration:170,yoyo:true,onYoyo:()=>{this.hero.setTint(0xff6c6c);this.cameras.main.shake(120,.007);this.floatDamage(this.hero.x,this.hero.y-80,damage,0xff6666);this.time.delayedCall(100,()=>this.hero.clearTint());},onComplete:()=>this.foe.x=startX}); });
          game.events.on("battle-win", () => { this.tweens.killTweensOf(this.foe); this.tweens.add({targets:this.foe,alpha:0,y:this.foe.y-35,angle:18,duration:700}); this.tweens.add({targets:this.hero,y:this.hero.y-18,duration:220,yoyo:true,repeat:2}); });
          game.events.on("battle-lose", () => { this.tweens.add({targets:this.hero,alpha:.2,angle:-80,y:this.hero.y+30,duration:650}); });
        }
        floatDamage(x:number,y:number,value:number,color:number,prefix="-") { const t=this.add.text(x,y,`${prefix}${value}`,{fontFamily:"serif",fontSize:"28px",fontStyle:"bold",color:`#${color.toString(16).padStart(6,"0")}`,stroke:"#28140b",strokeThickness:5}).setOrigin(.5);this.tweens.add({targets:t,y:y-70,alpha:0,duration:900,onComplete:()=>t.destroy()}); }
        burst(x:number,y:number,color:number) { for(let i=0;i<14;i++){const p=this.add.circle(x,y,Phaser.Math.Between(3,8),color,.9);const a=(Math.PI*2*i)/14;this.tweens.add({targets:p,x:x+Math.cos(a)*Phaser.Math.Between(45,100),y:y+Math.sin(a)*Phaser.Math.Between(45,100),alpha:0,scale:.2,duration:500,onComplete:()=>p.destroy()});} }
      }

      const game = new Phaser.Game({
        type: Phaser.AUTO, parent: mountRef.current, width: 1280, height: 720, pixelArt: true,
        backgroundColor: "#173c25", physics: { default: "arcade", arcade: { gravity: { x:0, y:0 }, debug: false } },
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, scene: [BootScene, WorldScene, BattleScene],
        render: { antialias: false, roundPixels: true },
      });
      gameRef.current = game;
      game.events.once("ready", () => setReady(true));
      game.events.on("world-position", (position:{x:number;y:number}) => { progressRef.current = { ...progressRef.current, worldX:position.x, worldY:position.y }; });
      game.events.on("encounter", ({id,kind}:{id:string;kind:EnemyKind}) => { const base=ENEMIES[kind]; const scaled={...base,id,hp:base.hp+(progressRef.current.level-1)*5,maxHp:base.maxHp+(progressRef.current.level-1)*5}; setEnemy(scaled); enemyRef.current=scaled; setCombatText(`${base.name} chắn ngang đường!`); setQuestion(null); setBusy(false); });
      game.events.on("npc-dialog", () => setDialog({name:"Sư Phụ Lâm",text:"Hán tự không chỉ để ghi nhớ — mỗi từ con hiểu sẽ hóa thành kiếm khí. Hãy hạ ba Slime, luyện mười từ và dùng Hỏa Cầu ba lần. Khi ấy phong ấn Yêu Vương sẽ suy yếu."}));
      game.events.on("open-chest", (id:string) => { if(progressRef.current.openedChests.includes(id)){setDialog({name:"Rương trúc",text:"Chiếc rương đã trống. Hương thuốc vẫn còn phảng phất."});return;} const next={...progressRef.current,gold:progressRef.current.gold+35,inventory:{...progressRef.current.inventory,potion:progressRef.current.inventory.potion+2},openedChests:[...progressRef.current.openedChests,id]};saveProgress(next);setDialog({name:"Kho báu",text:"Bạn nhận 35 vàng và 2 Bình Hồi Sinh!"}); });
      game.events.on("boss-gate", () => { const q=progressRef.current.questProgress; if(q.slimes>=3&&q.words>=10&&q.fireCasts>=3&&!progressRef.current.bossDefeated){const base=ENEMIES.boss;const boss={...base,id:"bamboo-king"};setEnemy(boss);enemyRef.current=boss;setCombatText("Yêu khí tím tràn qua nguyệt môn… Trúc Lâm Yêu Vương thức tỉnh!");const world=game.scene.getScene("world");world.scene.sleep();world.scene.launch("battle",{id:"bamboo-king",kind:"boss"});}else setDialog({name:"Phong ấn nguyệt môn",text:progressRef.current.bossDefeated?"Yêu Vương đã bị khuất phục. Con đường sang chương kế tiếp sẽ sớm mở.":"Phong ấn chưa tan. Hoàn thành ba thử thách của Sư Phụ Lâm trước đã."}); });
      setReady(true);
    })();
    return () => { destroyed=true; gameRef.current?.destroy(true); gameRef.current=null; };
  }, [hydrated, saveProgress]);

  const xpNeeded = xpForLevel(progress.level);
  const questComplete = progress.questProgress.slimes >= 3 && progress.questProgress.words >= 10 && progress.questProgress.fireCasts >= 3;

  function chooseSkill(skill: keyof typeof SKILLS) {
    if (busy || !enemy) return;
    const info=SKILLS[skill];
    if (!progress.skills.includes(skill) || progress.mp < info.mp) return;
    setSelectedSkill(skill); setQuestion(buildQuestion(vocabulary)); setCombatText(`${info.name} cần sức mạnh của một từ vựng…`);
  }

  async function answerQuestion(answer:string) {
    if (!question || !selectedSkill || !enemyRef.current || busy) return;
    setBusy(true);
    let correct=answer===question.expected;
    if (!question.word.id.startsWith("local-")) {
      try { const response=await fetch(apiPath("/api/student/game/answer"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({vocabularyId:question.word.id,mode:question.mode,answer})}); const result=await response.json(); if(response.ok)correct=result.correct; } catch {}
    }
    const skill=SKILLS[selectedSkill];
    let nextProgress={...progressRef.current,mp:Math.max(0,progressRef.current.mp-skill.mp),questProgress:{...progressRef.current.questProgress,words:progressRef.current.questProgress.words+1,fireCasts:progressRef.current.questProgress.fireCasts+(selectedSkill==="fire"?1:0)}};
    if (!correct) { if(!muted)synthSound("wrong");setCombatText(`Chưa đúng. ${question.word.hanzi} — ${question.word.pinyin}: ${question.word.meaningVi}. Đòn đánh yếu đi!`); }
    else { if(!muted)synthSound(selectedSkill==="water"?"heal":"correct");setCombatText("Chính xác! Hán lực đã hội tụ!"); }
    if(selectedSkill==="water"){
      const heal=correct?Math.round(nextProgress.maxHp*.32):8;nextProgress={...nextProgress,hp:Math.min(nextProgress.maxHp,nextProgress.hp+heal)};gameRef.current?.events.emit("battle-heal",heal);setProgress(nextProgress);progressRef.current=nextProgress;
    } else if(selectedSkill==="shield"){
      setShielded(correct);gameRef.current?.events.emit("battle-shield");setProgress(nextProgress);progressRef.current=nextProgress;
    } else {
      const variance=.88+Math.random()*.24;const baseDamage=Math.max(4,Math.round(nextProgress.attack*skill.multiplier*variance));const damage=correct?baseDamage:Math.max(2,Math.round(baseDamage*.28));
      const damaged={...enemyRef.current,hp:Math.max(0,enemyRef.current.hp-damage)};setEnemy(damaged);enemyRef.current=damaged;setProgress(nextProgress);progressRef.current=nextProgress;gameRef.current?.events.emit("battle-player",{kind:selectedSkill,damage});if(!muted)synthSound("hit");
      if(damaged.hp<=0){setQuestion(null);setTimeout(()=>finishBattle(damaged,nextProgress),800);return;}
    }
    setQuestion(null);
    setTimeout(()=>enemyTurn(nextProgress),900);
  }

  function enemyTurn(baseProgress:GameProgressState) {
    const current=enemyRef.current;if(!current)return;
    const raw=Math.max(3,current.attack-Math.floor(baseProgress.defense*.55));const damage=shielded?Math.ceil(raw*.28):raw;
    setShielded(false);gameRef.current?.events.emit("battle-enemy",damage);if(!muted)synthSound("hit");
    const hp=Math.max(0,baseProgress.hp-damage);const next={...baseProgress,hp};setProgress(next);progressRef.current=next;
    setCombatText(shielded?`Thiết Bích chặn phần lớn sát thương! Bạn mất ${damage} HP.`:`${current.name} phản công, gây ${damage} sát thương!`);
    if(hp<=0){gameRef.current?.events.emit("battle-lose");setTimeout(()=>{setModal("defeat");setBusy(false);},650);} else setTimeout(()=>setBusy(false),650);
  }

  function finishBattle(defeated:Enemy,base:GameProgressState) {
    gameRef.current?.events.emit("battle-win");if(!muted)synthSound("victory");
    let level=base.level,xp=base.xp+defeated.xp,maxHp=base.maxHp,maxMp=base.maxMp,attack=base.attack,defense=base.defense;let didLevel=false;
    while(xp>=xpForLevel(level)){xp-=xpForLevel(level);level++;maxHp+=14;maxMp+=6;attack+=3;defense+=2;didLevel=true;}
    const unlocked=[...base.skills];if(level>=2&&!unlocked.includes("water"))unlocked.push("water");if(level>=3&&!unlocked.includes("shield"))unlocked.push("shield");
    const next:GameProgressState={...base,level,xp,gold:base.gold+defeated.gold,maxHp,maxMp,hp:didLevel?maxHp:base.hp,mp:didLevel?maxMp:base.mp,attack,defense,skills:unlocked,defeatedEnemies:defeated.kind==="boss"?base.defeatedEnemies:[...new Set([...base.defeatedEnemies,defeated.id])],bossDefeated:base.bossDefeated||defeated.kind==="boss",inventory:{...base.inventory,bambooSeal:base.inventory.bambooSeal+(defeated.kind==="boss"?1:0)},questProgress:{...base.questProgress,slimes:base.questProgress.slimes+(defeated.kind==="slime"?1:0)}};
    if(defeated.kind!=="boss")gameRef.current?.events.emit("remove-enemy",defeated.id);
    if(didLevel)setLevelUp(true);saveProgress(next);setModal("victory");setBusy(false);
  }

  function returnToWorld(afterDefeat=false) {
    const current=progressRef.current;const next=afterDefeat?{...current,hp:current.maxHp,mp:current.maxMp,worldX:448,worldY:672}:current;
    if(afterDefeat)saveProgress(next);setModal(null);setEnemy(null);enemyRef.current=null;setQuestion(null);setLevelUp(false);gameRef.current?.scene.stop("battle");gameRef.current?.scene.wake("world");gameRef.current?.events.emit("return-world",afterDefeat?{x:448,y:672}:undefined);
  }

  function consumeItem(item:"potion"|"ether") {
    const count=progress.inventory[item];if(count<=0)return;
    const next={...progress,inventory:{...progress.inventory,[item]:count-1},...(item==="potion"?{hp:Math.min(progress.maxHp,progress.hp+45)}:{mp:Math.min(progress.maxMp,progress.mp+25)})};
    saveProgress(next);if(!muted)synthSound("heal");if(enemy){setModal(null);setBusy(true);setTimeout(()=>enemyTurn(next),500);}
  }

  function interact(){gameRef.current?.events.emit("interact");}
  function mobileDirection(x:number,y:number){gameRef.current?.events.emit("mobile-direction",{x,y});}

  const modalContent=useMemo(()=>{
    if(modal==="inventory")return <><div className={styles.modalHeader}><h2>Túi Hành Trang</h2><button className={styles.close} onClick={()=>setModal(null)}>×</button></div><div className={styles.grid}><div className={styles.slot}><div className={styles.slotIcon}>瓶</div><strong>Bình Hồi Sinh ×{progress.inventory.potion}</strong><small>Hồi 45 HP. Dùng một lượt trong chiến đấu.</small><button className={styles.useButton} onClick={()=>consumeItem("potion")}>Sử dụng</button></div><div className={styles.slot}><div className={styles.slotIcon}>露</div><strong>Ngọc Lộ ×{progress.inventory.ether}</strong><small>Hồi 25 MP để tiếp tục dùng kỹ năng.</small><button className={styles.useButton} onClick={()=>consumeItem("ether")}>Sử dụng</button></div><div className={styles.slot}><div className={styles.slotIcon}>印</div><strong>Ấn Trúc ×{progress.inventory.bambooSeal}</strong><small>Vật phẩm quý nhận từ Yêu Vương.</small></div></div></>;
    if(modal==="skills")return <><div className={styles.modalHeader}><h2>Cây Kỹ Năng</h2><button className={styles.close} onClick={()=>setModal(null)}>×</button></div><div className={styles.grid}>{(Object.keys(SKILLS) as Array<keyof typeof SKILLS>).map((key,i)=>{const skill=SKILLS[key],unlocked=progress.skills.includes(key);return <div key={key} className={`${styles.skillNode} ${unlocked?styles.unlocked:styles.locked}`}><div className={styles.slotIcon}>{skill.icon}</div><strong>{skill.name}</strong><small>{skill.vi} · {skill.mp} MP<br/>{unlocked?"Đã lĩnh hội":`Mở ở cấp ${i}`}</small></div>;})}</div></>;
    if(modal==="quests")return <><div className={styles.modalHeader}><h2>Nhiệm Vụ Rừng Trúc</h2><button className={styles.close} onClick={()=>setModal(null)}>×</button></div><div className={styles.grid}><div className={styles.slot}><strong>① Dọn đường trúc</strong><small>Đánh bại 3 Slime: {Math.min(3,progress.questProgress.slimes)}/3</small></div><div className={styles.slot}><strong>② Luyện Hán lực</strong><small>Trả lời 10 từ: {Math.min(10,progress.questProgress.words)}/10</small></div><div className={styles.slot}><strong>③ Điều khiển hỏa</strong><small>Dùng Hỏa Cầu 3 lần: {Math.min(3,progress.questProgress.fireCasts)}/3</small></div><div className={styles.slot}><strong>④ Phá nguyệt môn</strong><small>{progress.bossDefeated?"Đã đánh bại Yêu Vương":"Đến cổng đỏ và khiêu chiến Boss"}</small></div></div></>;
    if(modal==="menu")return <><div className={styles.modalHeader}><h2>Hành Trình Hán Tự</h2><button className={styles.close} onClick={()=>setModal(null)}>×</button></div><div className={styles.grid}><div className={styles.slot}><strong>Tiếp tục</strong><small>Quay lại Rừng Trúc và tiếp tục hành trình.</small><button className={styles.useButton} onClick={()=>setModal(null)}>Tiếp tục</button></div><div className={styles.slot}><strong>Điều khiển</strong><small>WASD / phím mũi tên để di chuyển. E hoặc Space để tương tác.</small></div><div className={styles.slot}><strong>Âm thanh</strong><small>Nhạc hiệu ứng đang {muted?"tắt":"bật"}.</small><button className={styles.useButton} onClick={()=>setMuted(!muted)}>{muted?"Bật":"Tắt"} âm thanh</button></div><div className={styles.slot}><strong>Lưu tiến độ</strong><small>{saveLabel}</small><button className={styles.useButton} onClick={()=>saveProgress(progressRef.current)}>Lưu ngay</button></div><div className={styles.slot}><strong>Thoát game</strong><small>Tiến độ hiện tại sẽ được lưu trước khi trở về khu học tập.</small><button className={styles.useButton} onClick={()=>{void saveProgress(progressRef.current);window.location.href=appPath("/home/student");}}>Về trang học</button></div></div></>;
    if((modal==="victory"||modal==="defeat")&&enemy)return <div className={styles.result}><div className={styles.resultGlyph}>{modal==="victory"?(levelUp?"升":"勝"):"敗"}</div><h2>{modal==="victory"?(levelUp?`LEVEL UP — Cấp ${progress.level}!`:"Chiến thắng!"):"Bạn đã kiệt sức"}</h2><p>{modal==="victory"?`${enemy.name} đã bị khuất phục.`:"Sư Phụ Lâm đưa bạn về khu hồi phục. Không mất vàng hay EXP."}</p>{modal==="victory"&&<div className={styles.reward}><span>+{enemy.xp} EXP</span><span>+{enemy.gold} Vàng</span></div>}<button className={styles.primary} onClick={()=>returnToWorld(modal==="defeat")}>{modal==="victory"?"Tiếp tục khám phá":"Tỉnh lại tại đình trúc"}</button></div>;
    return null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[modal,progress,enemy,muted,saveLabel,levelUp]);

  return <div className={styles.shell}><div className={styles.frame}>
    <div ref={mountRef} className={styles.canvas}/>
    {!ready&&<div className={styles.loading}><div><div className={styles.loadingMark}>竹林</div><p>ĐANG MỞ CỔNG RỪNG TRÚC</p></div></div>}
    <div className={styles.hud}>
      <div className={styles.statusCard}><div className={styles.portrait}>侠</div><div className={styles.name}>Thiếu Niên Kiếm Sĩ <span className={styles.level}>LV {progress.level}</span></div><div className={styles.gold}>◆ {progress.gold}</div><div className={styles.bars}><div className={styles.bar}><div className={`${styles.fill} ${styles.hp}`} style={{width:`${progress.hp/progress.maxHp*100}%`}}/><span className={styles.barText}>HP {progress.hp}/{progress.maxHp}</span></div><div className={styles.bar}><div className={`${styles.fill} ${styles.mp}`} style={{width:`${progress.mp/progress.maxMp*100}%`}}/><span className={styles.barText}>MP {progress.mp}/{progress.maxMp}</span></div><div className={styles.bar}><div className={`${styles.fill} ${styles.xp}`} style={{width:`${progress.xp/xpNeeded*100}%`}}/><span className={styles.barText}>EXP {progress.xp}/{xpNeeded}</span></div></div></div>
      <div className={styles.topActions}><button className={styles.iconButton} title="Nhiệm vụ" onClick={()=>setModal("quests")}>卷</button><button className={styles.iconButton} title="Kỹ năng" onClick={()=>setModal("skills")}>技</button><button className={styles.iconButton} title="Hành trang" onClick={()=>setModal("inventory")}>袋</button><button className={styles.iconButton} title="Menu" onClick={()=>setModal("menu")}>☰</button></div>
      {!enemy&&<div className={styles.quest}><div className={styles.questTitle}>Nhiệm vụ chính</div><div className={styles.questName}>Thử Thách Rừng Trúc</div><div className={progress.questProgress.slimes>=3?styles.done:styles.questLine}><span>Slime bị hạ</span><b>{Math.min(3,progress.questProgress.slimes)}/3</b></div><div className={progress.questProgress.words>=10?styles.done:styles.questLine}><span>Từ đã luyện</span><b>{Math.min(10,progress.questProgress.words)}/10</b></div><div className={progress.questProgress.fireCasts>=3?styles.done:styles.questLine}><span>Hỏa Cầu</span><b>{Math.min(3,progress.questProgress.fireCasts)}/3</b></div>{questComplete&&<div className={styles.done}>Nguyệt môn đã mở!</div>}</div>}
      {!enemy&&<><div className={styles.hint}>WASD / Mũi tên để đi · E để tương tác</div><div className={styles.joystick}><button className={`${styles.joyButton} ${styles.up}`} onPointerDown={()=>mobileDirection(0,-1)} onPointerUp={()=>mobileDirection(0,0)}>▲</button><button className={`${styles.joyButton} ${styles.left}`} onPointerDown={()=>mobileDirection(-1,0)} onPointerUp={()=>mobileDirection(0,0)}>◀</button><button className={`${styles.joyButton} ${styles.down}`} onPointerDown={()=>mobileDirection(0,1)} onPointerUp={()=>mobileDirection(0,0)}>▼</button><button className={`${styles.joyButton} ${styles.right}`} onPointerDown={()=>mobileDirection(1,0)} onPointerUp={()=>mobileDirection(0,0)}>▶</button></div><button className={styles.interact} onClick={interact}>E</button></>}
      {dialog&&<div className={styles.dialog}><div className={styles.npcPortrait}>林</div><div><div className={styles.dialogName}>{dialog.name}</div><div className={styles.dialogText}>{dialog.text}</div><button onClick={()=>setDialog(null)}>Tiếp tục ▸</button></div></div>}
      {enemy&&modal!=="victory"&&modal!=="defeat"&&<div className={styles.battleHud}><div className={styles.enemyCard}><div className={styles.enemyTitle}><span className={enemy.kind==="boss"?styles.bossLabel:undefined}>{enemy.name}</span><span>Lv.{enemy.level}</span></div><div className={styles.bar} style={{marginTop:8,height:14}}><div className={`${styles.fill} ${styles.hp}`} style={{width:`${enemy.hp/enemy.maxHp*100}%`}}/><span className={styles.barText}>{enemy.hp}/{enemy.maxHp}</span></div></div><div className={styles.battlePanel}><div className={styles.combatLog}><span className={styles.turnBadge}>{busy?"ĐANG GIAO CHIẾN":"LƯỢT CỦA BẠN"}</span><div className={styles.combatText}>{combatText}</div><div className={styles.miniStats}>ATK {progress.attack} · DEF {progress.defense} {shielded?"· KHIÊN ĐANG BẬT":""}</div></div>{question?<div className={styles.question}><div className={styles.prompt}><small>{selectedSkill&&SKILLS[selectedSkill].vi}</small><strong>{question.prompt}</strong></div>{question.answers.map(answer=><button key={answer} className={styles.answer} onClick={()=>answerQuestion(answer)} disabled={busy}>{answer}</button>)}</div>:<div className={styles.actions}><button className={styles.actionButton} onClick={()=>chooseSkill("basic")} disabled={busy}>⚔ Đánh thường<span>0 MP · Kiếm khí</span></button><button className={styles.actionButton} onClick={()=>chooseSkill("fire")} disabled={busy||progress.mp<8}>火 Hỏa Cầu<span>8 MP · Sát thương lớn</span></button><button className={styles.actionButton} onClick={()=>chooseSkill("water")} disabled={busy||!progress.skills.includes("water")||progress.mp<10}>水 Thủy Liệu<span>10 MP · Hồi phục HP</span></button><button className={styles.actionButton} onClick={()=>chooseSkill("shield")} disabled={busy||!progress.skills.includes("shield")||progress.mp<7}>盾 Thiết Bích<span>7 MP · Giảm sát thương</span></button><button className={styles.actionButton} onClick={()=>setModal("inventory")} disabled={busy}>袋 Vật phẩm<span>Dùng dược phẩm</span></button></div>}</div></div>}
      {modal&&<div className={styles.modalBackdrop}><div className={styles.modal}>{modalContent}</div></div>}
      <div className={styles.saveState}>{saveLabel}</div>
    </div>
  </div></div>;
}
