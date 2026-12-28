import Phaser from "phaser";
import { ACADEMY_MAPS, canEnterMap } from "@/lib/game/academy";
import type { AcademyMapId, GameProgressState } from "@/lib/game/types";

export type EnemyKind = "shadow_spider" | "moon_wraith" | "forest_guardian";
export type AstralGameCallbacks = {
  getProgress: () => GameProgressState;
  onReady: () => void;
  onPosition: (x: number, y: number) => void;
  onMapChanged: (map: AcademyMapId, x: number, y: number) => void;
  onAreaLabel: (name: string, subtitle: string) => void;
  onHint: (hint: string | null) => void;
  onDialogue: (speaker: string, text: string, portrait: string) => void;
  onClassroom: () => void;
  onEncounter: (enemy: { id: string; kind: EnemyKind }) => void;
  onLocked: (message: string) => void;
  onBroomStart: () => void;
  onBroomTick: (score: number, seconds: number) => void;
  onBroomEnd: (score: number, won: boolean) => void;
  onOpening: (
    action:
      | "letter"
      | "packed"
      | "station"
      | "train"
      | "castle"
      | "great_hall"
      | "sorting_hat",
  ) => void;
};

export type AstralGameController = {
  game: Phaser.Game;
  interact: () => void;
  move: (x: number, y: number) => void;
  transitionTo: (map: AcademyMapId, x?: number, y?: number) => void;
  startBattle: (enemy: { id: string; kind: EnemyKind }) => void;
  battlePlayer: (kind: string, amount: number) => void;
  battleEnemy: (amount: number) => void;
  battleHeal: (amount: number) => void;
  battleShield: () => void;
  battleEnd: (won: boolean) => void;
  returnToWorld: () => void;
  startBroom: () => void;
  broomMove: (direction: number) => void;
};

type Interactive = {
  type: "portal" | "npc" | "class" | "enemy" | "broom" | "opening" | "ambient";
  id: string;
  target?: AcademyMapId;
  x?: number;
  y?: number;
  kind?: EnemyKind;
};

const SPAWNS: Record<AcademyMapId, { x: number; y: number }> = {
  home_bedroom: { x: 760, y: 690 },
  kings_cross_station: { x: 230, y: 700 },
  train_compartment: { x: 250, y: 560 },
  castle_grounds: { x: 800, y: 820 },
  grand_hall: { x: 800, y: 790 },
  astral_corridor: { x: 250, y: 500 },
  charms_class: { x: 800, y: 830 },
  academy_courtyard: { x: 250, y: 500 },
  dark_moon_forest: { x: 210, y: 520 },
};

export function createAstralGame(
  parent: HTMLElement,
  callbacks: AstralGameCallbacks,
): AstralGameController {
  const texture = (
    scene: Phaser.Scene,
    key: string,
    width: number,
    height: number,
    draw: (g: Phaser.GameObjects.Graphics) => void,
  ) => {
    const graphics = scene.add.graphics();
    draw(graphics);
    graphics.generateTexture(key, width, height);
    graphics.destroy();
  };

  class BootScene extends Phaser.Scene {
    constructor() {
      super("boot");
    }
    preload() {
      this.load.image("forest-battle", "/game/astral/dark-forest-battle.png");
      this.load.image(
        "home-bedroom-map",
        "/game/magic-school/maps/home-bedroom.webp",
      );
      this.load.image(
        "grand-hall-map",
        "/game/magic-school/maps/grand-hall.webp",
      );
      this.load.image(
        "station-map",
        "/game/magic-school/maps/kings-cross-station.webp",
      );
      this.load.image(
        "castle-grounds-map",
        "/game/magic-school/maps/castle-grounds.webp",
      );
      this.load.image(
        "train-compartment-map",
        "/game/magic-school/maps/train-compartment.webp",
      );
      this.load.image(
        "hogwarts-corridor-map",
        "/game/magic-school/maps/hogwarts-corridor.webp",
      );
      this.load.spritesheet(
        "wizard-student",
        "/game/magic-school/characters/student-sheet.png",
        { frameWidth: 315, frameHeight: 311 },
      );
      this.load.spritesheet(
        "letter-owl",
        "/game/magic-school/characters/owl-flight.png",
        { frameWidth: 543, frameHeight: 724 },
      );
      this.load.spritesheet(
        "sorting-hat",
        "/game/magic-school/characters/sorting-hat.png",
        { frameWidth: 543, frameHeight: 724 },
      );
    }
    create() {
      texture(this, "student-0", 48, 62, (g) => {
        g.fillStyle(0x070b16).fillEllipse(24, 57, 31, 8);
        g.fillStyle(0x25182e).fillCircle(24, 14, 11);
        g.fillStyle(0xefbd99).fillRoundedRect(16, 12, 16, 16, 5);
        g.fillStyle(0x243a68).fillRoundedRect(11, 27, 26, 27, 6);
        g.fillStyle(0xd19d3f).fillRect(11, 38, 26, 4);
        g.fillStyle(0x101c3a).fillRect(13, 52, 8, 8).fillRect(28, 52, 8, 8);
        g.lineStyle(3, 0xb9874d).lineBetween(36, 34, 46, 15);
        g.fillStyle(0x70e5d0).fillCircle(46, 14, 3);
      });
      texture(this, "student-1", 48, 62, (g) => {
        g.fillStyle(0x070b16).fillEllipse(24, 57, 31, 8);
        g.fillStyle(0x25182e).fillCircle(24, 14, 11);
        g.fillStyle(0xefbd99).fillRoundedRect(16, 12, 16, 16, 5);
        g.fillStyle(0x2c477e).fillRoundedRect(11, 27, 26, 27, 6);
        g.fillStyle(0xd19d3f).fillRect(11, 38, 26, 4);
        g.fillStyle(0x101c3a).fillRect(9, 52, 9, 8).fillRect(30, 50, 9, 10);
        g.lineStyle(3, 0xb9874d).lineBetween(36, 34, 46, 15);
        g.fillStyle(0x70e5d0).fillCircle(46, 14, 3);
      });
      texture(this, "professor", 54, 68, (g) => {
        g.fillStyle(0x080913).fillEllipse(27, 63, 38, 9);
        g.fillStyle(0xd6d2df).fillCircle(27, 16, 12);
        g.fillStyle(0xe7b994).fillCircle(27, 19, 10);
        g.fillStyle(0x603e78).fillTriangle(7, 13, 28, 0, 45, 14);
        g.fillStyle(0x47305f).fillRoundedRect(8, 29, 38, 34, 7);
        g.fillStyle(0xd4a64f).fillRect(8, 42, 38, 4);
        g.fillStyle(0xffffff).fillCircle(23, 18, 2).fillCircle(32, 18, 2);
      });
      texture(this, "trainer", 50, 64, (g) => {
        g.fillStyle(0x10151c).fillEllipse(25, 59, 34, 8);
        g.fillStyle(0xe8b48e).fillCircle(25, 17, 10);
        g.fillStyle(0x8b4b28).fillCircle(25, 11, 12);
        g.fillStyle(0x37633d).fillRoundedRect(10, 28, 30, 29, 5);
        g.fillStyle(0xd6a342).fillRect(10, 39, 30, 4);
        g.fillStyle(0x6d4323).fillRect(38, 31, 5, 31);
      });
      texture(this, "spider", 64, 48, (g) => {
        g.fillStyle(0x090914).fillEllipse(32, 42, 46, 9);
        g.lineStyle(5, 0x382b53);
        for (let i = 0; i < 4; i++) {
          g.lineBetween(23, 28, 4, 12 + i * 9);
          g.lineBetween(41, 28, 60, 12 + i * 9);
        }
        g.fillStyle(0x211a35).fillCircle(32, 25, 17);
        g.fillStyle(0x8554d6).fillCircle(27, 20, 3).fillCircle(37, 20, 3);
      });
      texture(this, "wraith", 58, 72, (g) => {
        g.fillStyle(0x090d1c).fillEllipse(29, 67, 42, 8);
        g.fillStyle(0x273354, 0.85).fillTriangle(6, 67, 29, 8, 52, 67);
        g.fillStyle(0x9bdbe1).fillCircle(29, 20, 14);
        g.fillStyle(0x443267).fillCircle(24, 19, 3).fillCircle(35, 19, 3);
        g.fillStyle(0x6c4e9e, 0.8).fillCircle(29, 20, 22);
      });
      texture(this, "guardian", 96, 110, (g) => {
        g.fillStyle(0x080c12).fillEllipse(48, 101, 77, 14);
        g.fillStyle(0x273448).fillRoundedRect(15, 33, 66, 65, 19);
        g.fillStyle(0x51356c).fillCircle(48, 35, 31);
        g.fillStyle(0x365c50)
          .fillTriangle(10, 29, 28, 2, 34, 38)
          .fillTriangle(64, 38, 70, 2, 88, 29);
        g.fillStyle(0x80e5dd).fillCircle(37, 35, 6).fillCircle(61, 35, 6);
        g.lineStyle(5, 0x9d6dca).strokeCircle(48, 55, 36);
      });
      texture(this, "broom", 82, 34, (g) => {
        g.fillStyle(0x7b4d28).fillRoundedRect(6, 14, 64, 5, 2);
        g.fillStyle(0xc79342).fillTriangle(60, 5, 81, 16, 60, 29);
        g.fillStyle(0x263f77).fillCircle(31, 8, 7);
        g.fillStyle(0xefbd99).fillCircle(31, 7, 5);
        g.fillStyle(0x314d8b).fillRoundedRect(23, 11, 18, 13, 4);
      });
      const walk = (key: string, start: number) =>
        this.anims.create({
          key,
          frames: this.anims.generateFrameNumbers("wizard-student", {
            start,
            end: start + 3,
          }),
          frameRate: 7,
          repeat: -1,
        });
      walk("wizard-down", 0);
      walk("wizard-left", 4);
      walk("wizard-right", 8);
      walk("wizard-up", 12);
      this.anims.create({
        key: "owl-fly",
        frames: this.anims.generateFrameNumbers("letter-owl", {
          start: 0,
          end: 3,
        }),
        frameRate: 5,
        repeat: -1,
      });
      this.anims.create({
        key: "hat-speak",
        frames: this.anims.generateFrameNumbers("sorting-hat", {
          start: 0,
          end: 3,
        }),
        frameRate: 4,
        repeat: -1,
      });
      this.scene.start("world");
    }
  }

  class WorldScene extends Phaser.Scene {
    mapId: AcademyMapId = "home_bedroom";
    player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
    keys!: Record<string, Phaser.Input.Keyboard.Key>;
    mobile = { x: 0, y: 0 };
    controlsLocked = false;
    seenCinematics = new Set<string>();
    nearbyTimer?: Phaser.Time.TimerEvent;
    nearby: Interactive | null = null;
    interactives: Array<{
      node: Phaser.GameObjects.GameObject &
        Phaser.GameObjects.Components.Transform;
      data: Interactive;
    }> = [];
    constructor() {
      super("world");
    }
    create() {
      const saved = callbacks.getProgress();
      this.mapId = saved.currentMap;
      this.cameras.main.fadeIn(450, 6, 9, 20);
      this.renderMap({
        x: Phaser.Math.Clamp(saved.worldX, 70, 1530),
        y: Phaser.Math.Clamp(saved.worldY, 70, 930),
      });
      this.keys = this.input.keyboard!.addKeys(
        "W,A,S,D,UP,DOWN,LEFT,RIGHT,E,SPACE",
      ) as Record<string, Phaser.Input.Keyboard.Key>;
      this.events.on("wake", () => this.cameras.main.fadeIn(250, 5, 8, 18));
      callbacks.onReady();
    }
    clearMap() {
      this.tweens.killAll();
      this.nearbyTimer?.remove(false);
      this.children.removeAll(true);
      this.physics.world.colliders.removeAll();
      this.interactives = [];
      this.nearby = null;
      this.controlsLocked = false;
    }
    addInteractive(
      node: Phaser.GameObjects.GameObject &
        Phaser.GameObjects.Components.Transform,
      data: Interactive,
    ) {
      node.setData("interactive", data);
      this.interactives.push({ node, data });
      return node;
    }
    portal(
      x: number,
      y: number,
      label: string,
      target: AcademyMapId,
      spawnX: number,
      spawnY: number,
      vertical = false,
    ) {
      const node = this.add
        .rectangle(
          x,
          y,
          vertical ? 56 : 150,
          vertical ? 150 : 54,
          0x101322,
          0.25,
        )
        .setStrokeStyle(3, 0xd0a34c, 0.75)
        .setDepth(y + 80);
      this.physics.add.existing(node, true);
      this.add
        .text(x, y - 4, label, {
          fontFamily: "serif",
          fontSize: "13px",
          color: "#f7d98a",
          stroke: "#191022",
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(y + 100);
      this.addInteractive(node, {
        type: "portal",
        id: `${this.mapId}-${target}`,
        target,
        x: spawnX,
        y: spawnY,
      });
    }
    solid(
      group: Phaser.Physics.Arcade.StaticGroup,
      x: number,
      y: number,
      w: number,
      h: number,
      color: number,
      depth = y,
    ) {
      const node = this.add
        .rectangle(x, y, w, h, color)
        .setStrokeStyle(2, 0x080a13, 0.45)
        .setDepth(depth);
      group.add(node);
      return node;
    }
    tileFloor(
      palette: { floor: number; floorAlt: number },
      width = 1600,
      height = 1000,
    ) {
      const g = this.add.graphics();
      for (let y = 0; y < height; y += 48)
        for (let x = 0; x < width; x += 48) {
          g.fillStyle(
            ((x + y) / 48) % 2 ? palette.floor : palette.floorAlt,
          ).fillRect(x, y, 48, 48);
          g.lineStyle(1, 0xffffff, 0.025).strokeRect(x, y, 48, 48);
        }
      return g;
    }
    renderMap(spawn: { x: number; y: number }) {
      const def = ACADEMY_MAPS[this.mapId];
      callbacks.onAreaLabel(def.name, def.subtitle);
      this.physics.world.setBounds(0, 0, 1600, 1000);
      if (this.mapId === "home_bedroom")
        this.add
          .image(800, 500, "home-bedroom-map")
          .setDisplaySize(1600, 1000)
          .setDepth(-20);
      else if (this.mapId === "kings_cross_station")
        this.add
          .image(800, 500, "station-map")
          .setDisplaySize(1600, 1000)
          .setDepth(-20);
      else if (this.mapId === "castle_grounds")
        this.add
          .image(800, 500, "castle-grounds-map")
          .setDisplaySize(1600, 1000)
          .setDepth(-20);
      else if (this.mapId === "train_compartment")
        this.add
          .image(800, 500, "train-compartment-map")
          .setDisplaySize(1600, 1000)
          .setDepth(-20);
      else if (this.mapId === "astral_corridor")
        this.add
          .image(800, 500, "hogwarts-corridor-map")
          .setDisplaySize(1600, 1000)
          .setDepth(-20);
      else if (this.mapId === "grand_hall")
        this.add
          .image(800, 500, "grand-hall-map")
          .setDisplaySize(1600, 1000)
          .setDepth(-20);
      else this.tileFloor(def.palette);
      const walls = this.physics.add.staticGroup();
      this.solid(walls, 800, 18, 1600, 36, def.palette.wall);
      this.solid(walls, 800, 982, 1600, 36, def.palette.wall);
      this.solid(walls, 18, 500, 36, 1000, def.palette.wall);
      this.solid(walls, 1582, 500, 36, 1000, def.palette.wall);
      if (this.mapId === "home_bedroom") this.drawHome(walls);
      if (this.mapId === "kings_cross_station") this.drawStation(walls);
      if (this.mapId === "train_compartment") this.drawTrain(walls);
      if (this.mapId === "castle_grounds") this.drawCastleGrounds(walls);
      if (this.mapId === "grand_hall") this.drawHall(walls);
      if (this.mapId === "astral_corridor") this.drawCorridor(walls);
      if (this.mapId === "charms_class") this.drawClassroom(walls);
      if (this.mapId === "academy_courtyard") this.drawCourtyard();
      if (this.mapId === "dark_moon_forest") this.drawForest(walls);
      this.player = this.physics.add
        .sprite(spawn.x, spawn.y, "wizard-student", 1)
        .setScale(0.21)
        .setDepth(spawn.y + 60)
        .setCollideWorldBounds(true);
      this.player.body.setSize(105, 96).setOffset(105, 196);
      this.physics.add.collider(this.player, walls);
      this.cameras.main
        .setBounds(0, 0, 1600, 1000)
        .startFollow(this.player, true, 0.12, 0.12)
        .setZoom(1.12);
      this.nearbyTimer = this.time.addEvent({
        delay: 130,
        loop: true,
        callback: () => this.updateNearby(),
      });
      this.time.delayedCall(350, () => this.playArrivalCinematic());
    }
    openingNode(
      node: Phaser.GameObjects.GameObject &
        Phaser.GameObjects.Components.Transform,
      id: Interactive["id"],
    ) {
      this.physics.add.existing(node, true);
      this.addInteractive(node, { type: "opening", id });
      return node;
    }
    ambientNode(
      node: Phaser.GameObjects.GameObject &
        Phaser.GameObjects.Components.Transform,
      id: string,
    ) {
      this.physics.add.existing(node, true);
      this.addInteractive(node, { type: "ambient", id });
      return node;
    }
    flicker(x: number, y: number, color = 0xffcf72) {
      const glow = this.add.circle(x, y, 18, color, 0.16).setDepth(y + 40);
      this.tweens.add({
        targets: glow,
        alpha: { from: 0.08, to: 0.3 },
        scale: { from: 0.8, to: 1.3 },
        duration: 850 + (x % 300),
        yoyo: true,
        repeat: -1,
      });
    }
    caption(message: string, duration = 2800) {
      const panel = this.add
        .rectangle(640, 630, 820, 68, 0x0a0b15, 0.82)
        .setScrollFactor(0)
        .setDepth(20000)
        .setStrokeStyle(2, 0xd5ad61, 0.8);
      const copy = this.add
        .text(640, 630, message, {
          fontFamily: "Georgia, serif",
          fontSize: "19px",
          color: "#fff0c7",
          align: "center",
          wordWrap: { width: 760 },
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(20001);
      panel.setAlpha(0);
      copy.setAlpha(0);
      this.tweens.add({
        targets: [panel, copy],
        alpha: 1,
        duration: 350,
        yoyo: true,
        hold: duration - 700,
        onComplete: () => {
          panel.destroy();
          copy.destroy();
        },
      });
    }
    finishCinematic(delay = 0) {
      this.time.delayedCall(delay, () => {
        if (!this.player?.active) return;
        this.cameras.main.pan(
          this.player.x,
          this.player.y,
          650,
          "Sine.easeInOut",
        );
        this.cameras.main.zoomTo(1.12, 650, "Sine.easeInOut");
        this.time.delayedCall(680, () => {
          if (!this.player?.active) return;
          this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
          this.controlsLocked = false;
        });
      });
    }
    cinematicPan(key: string, x: number, y: number, message: string) {
      if (this.seenCinematics.has(key)) return;
      this.seenCinematics.add(key);
      this.controlsLocked = true;
      this.player.setVelocity(0);
      this.cameras.main.stopFollow();
      this.cameras.main.pan(x, y, 1050, "Sine.easeInOut");
      this.cameras.main.zoomTo(1.28, 1050, "Sine.easeInOut");
      this.time.delayedCall(650, () => this.caption(message, 2600));
      this.finishCinematic(3100);
    }
    playArrivalCinematic() {
      const stage = callbacks.getProgress().openingStage;
      if (this.mapId === "home_bedroom" && stage === "home") {
        const key = "letter-arrival";
        if (this.seenCinematics.has(key)) return;
        this.seenCinematics.add(key);
        this.controlsLocked = true;
        this.cameras.main.stopFollow();
        this.cameras.main.pan(800, 210, 900, "Sine.easeInOut");
        this.cameras.main.zoomTo(1.32, 900, "Sine.easeInOut");
        const owl = this.add
          .sprite(1510, 70, "letter-owl", 0)
          .setScale(0.14)
          .setDepth(600)
          .play("owl-fly");
        this.tweens.add({
          targets: owl,
          x: 820,
          y: 220,
          angle: { from: -8, to: 0 },
          duration: 2600,
          ease: "Sine.easeInOut",
          onComplete: () => {
            owl.stop().setFrame(3);
            this.tweens.add({
              targets: owl,
              y: 211,
              duration: 1000,
              yoyo: true,
              repeat: -1,
            });
            const letter = this.add
              .rectangle(1110, 405, 42, 28, 0xf3dfae)
              .setStrokeStyle(3, 0x8e5637)
              .setDepth(620)
              .setAngle(-7);
            this.add.circle(1110, 405, 6, 0x8e2631).setDepth(621);
            this.flicker(1110, 405, 0xffd36c);
            this.openingNode(letter, "letter");
            this.caption(
              "Một cú mèo lạ vừa mang đến phong thư đề tên bạn…",
              3000,
            );
            this.finishCinematic(2100);
          },
        });
        return;
      }
      if (this.mapId === "kings_cross_station" && stage === "station")
        this.cinematicPan(
          "station-arrival",
          1180,
          470,
          "Khói trắng cuộn dưới mái ga. Chuyến tàu đỏ thẫm đang chờ những học viên năm nhất.",
        );
      if (this.mapId === "train_compartment" && stage === "train")
        this.cinematicPan(
          "train-departure",
          800,
          250,
          "Thành phố lùi lại sau ô cửa. Núi đồi phương Bắc mở ra trước mắt.",
        );
      if (this.mapId === "castle_grounds" && stage === "castle")
        this.cinematicPan(
          "castle-reveal",
          800,
          260,
          "Hogwarts hiện lên bên hồ đen — những ô cửa vàng sáng giữa bầu trời đầy sao.",
        );
      if (this.mapId === "grand_hall" && stage === "sorting")
        this.cinematicPan(
          "sorting-entrance",
          800,
          180,
          "Đại Sảnh lặng đi. Chiếc Mũ Phân Viện đang chờ tên của bạn.",
        );
    }
    receiveLetter() {
      if (this.controlsLocked) return;
      this.controlsLocked = true;
      this.player.setVelocity(0);
      this.player.play("wizard-up", true);
      this.cameras.main.stopFollow();
      this.cameras.main.pan(1060, 430, 700, "Sine.easeInOut");
      this.tweens.add({
        targets: this.player,
        x: 1040,
        y: 520,
        duration: 900,
        ease: "Sine.easeInOut",
        onComplete: () => {
          this.player.stop().setFrame(12);
          const entry = this.interactives.find(
            (item) => item.data.id === "letter",
          );
          if (entry)
            this.tweens.add({
              targets: entry.node,
              y: entry.node.y - 80,
              scale: 1.4,
              angle: 0,
              duration: 650,
              yoyo: true,
            });
          this.caption(
            "Nét mực trên phong bì khẽ ánh lên khi bạn chạm vào.",
            1800,
          );
          this.time.delayedCall(900, () => callbacks.onOpening("letter"));
        },
      });
    }
    drawHome(walls: Phaser.Physics.Arcade.StaticGroup) {
      this.solid(walls, 235, 455, 330, 430, 0x000000).setAlpha(0.001);
      this.solid(walls, 1190, 310, 380, 230, 0x000000).setAlpha(0.001);
      this.solid(walls, 1450, 420, 190, 610, 0x000000).setAlpha(0.001);
      const stage = callbacks.getProgress().openingStage;
      if (stage !== "home") {
        const owl = this.add
          .sprite(820, 230, "letter-owl", 3)
          .setScale(0.13)
          .setDepth(300);
        this.tweens.add({
          targets: owl,
          y: 220,
          duration: 1300,
          yoyo: true,
          repeat: -1,
        });
      }
      const trunk = this.add
        .rectangle(1325, 745, 180, 115, 0x000000, 0.01)
        .setDepth(780);
      if (stage === "letter") this.openingNode(trunk, "packed");
      const door = this.add
        .rectangle(800, 930, 190, 90, 0x000000, 0.01)
        .setDepth(950);
      if (stage === "packed") this.openingNode(door, "station");
      for (const [id, x, y, w, h] of [
        ["bed", 260, 475, 330, 390],
        ["desk", 1190, 350, 340, 180],
        ["window", 800, 190, 360, 190],
        ["wardrobe", 1435, 370, 180, 380],
      ] as const) {
        const node = this.add
          .rectangle(x, y, w, h, 0x000000, 0.001)
          .setDepth(y + 10);
        this.ambientNode(node, id);
      }
    }
    drawStation(walls: Phaser.Physics.Arcade.StaticGroup) {
      this.solid(walls, 1180, 230, 800, 260, 0x000000).setAlpha(0.001);
      this.solid(walls, 120, 520, 150, 580, 0x000000).setAlpha(0.001);
      for (let i = 0; i < 10; i++) {
        const smoke = this.add
          .circle(
            1180 + (i % 4) * 80,
            250 - (i % 3) * 32,
            20 + (i % 3) * 9,
            0xe5e0d8,
            0.18,
          )
          .setDepth(300);
        this.tweens.add({
          targets: smoke,
          x: smoke.x - 55,
          y: smoke.y - 85,
          alpha: 0,
          scale: 1.5,
          duration: 1900 + i * 120,
          repeat: -1,
        });
      }
      for (const [x, y, tint] of [
        [420, 560, 0xffffff],
        [610, 650, 0xd7b8ff],
        [780, 540, 0xc7e6d0],
      ] as const) {
        const npc = this.add
          .sprite(x, y, "wizard-student", 1)
          .setScale(0.17)
          .setTint(tint)
          .setDepth(y + 50);
        this.tweens.add({
          targets: npc,
          x: x + 55,
          duration: 2400 + x,
          yoyo: true,
          repeat: -1,
          onYoyo: () => npc.setFlipX(true),
          onRepeat: () => npc.setFlipX(false),
        });
      }
      const train = this.add
        .rectangle(1060, 390, 350, 230, 0x000000, 0.01)
        .setDepth(700);
      this.openingNode(train, "train");
    }
    drawTrain(walls: Phaser.Physics.Arcade.StaticGroup) {
      this.solid(walls, 800, 265, 1500, 360, 0x000000).setAlpha(0.001);
      this.solid(walls, 800, 865, 1500, 230, 0x000000).setAlpha(0.001);
      for (let i = 0; i < 5; i++) {
        const light = this.add
          .rectangle(260 + i * 300, 545, 115, 330, 0xffdc91, 0.035)
          .setAngle(-12)
          .setDepth(120);
        this.tweens.add({
          targets: light,
          x: light.x + 180,
          alpha: { from: 0.02, to: 0.1 },
          duration: 2100 + i * 160,
          yoyo: true,
          repeat: -1,
        });
      }
      const door = this.add
        .rectangle(1490, 545, 120, 250, 0x000000, 0.01)
        .setDepth(700);
      this.openingNode(door, "castle");
    }
    drawCastleGrounds(walls: Phaser.Physics.Arcade.StaticGroup) {
      this.solid(walls, 370, 650, 480, 650, 0x000000).setAlpha(0.001);
      this.solid(walls, 1230, 650, 480, 650, 0x000000).setAlpha(0.001);
      this.solid(walls, 800, 145, 1500, 250, 0x000000).setAlpha(0.001);
      const gate = this.add
        .rectangle(800, 400, 210, 150, 0x000000, 0.01)
        .setDepth(700);
      this.openingNode(gate, "great_hall");
      for (const [x, y] of [
        [570, 615],
        [1030, 615],
        [650, 500],
        [950, 500],
      ] as const)
        this.flicker(x, y, 0xffcc72);
      for (let i = 0; i < 12; i++) {
        const mist = this.add
          .ellipse(250 + i * 110, 620 + (i % 3) * 65, 170, 42, 0xbad5e0, 0.045)
          .setDepth(200);
        this.tweens.add({
          targets: mist,
          x: mist.x + 90,
          duration: 6000 + i * 230,
          yoyo: true,
          repeat: -1,
        });
      }
    }
    drawHall(walls: Phaser.Physics.Arcade.StaticGroup) {
      for (const x of [235, 520, 1080, 1360])
        this.solid(walls, x, 585, 225, 360, 0x000000).setAlpha(0.001);
      this.solid(walls, 800, 245, 760, 120, 0x000000).setAlpha(0.001);
      if (callbacks.getProgress().openingStage === "sorting") {
        const hat = this.physics.add
          .staticSprite(800, 385, "sorting-hat", 0)
          .setScale(0.13)
          .setDepth(440);
        hat.play("hat-speak");
        this.addInteractive(hat, { type: "opening", id: "sorting_hat" });
        const glow = this.add
          .ellipse(800, 425, 145, 38, 0xffcf72, 0.16)
          .setDepth(420);
        this.tweens.add({
          targets: glow,
          alpha: 0.38,
          scale: 1.14,
          duration: 900,
          yoyo: true,
          repeat: -1,
        });
      } else {
        const head = this.physics.add
          .staticSprite(800, 325, "professor")
          .setDepth(370);
        this.addInteractive(head, { type: "npc", id: "headmistress" });
        this.portal(
          800,
          950,
          "Hành Lang Hogwarts",
          "astral_corridor",
          260,
          500,
        );
      }
      for (let i = 0; i < 10; i++) {
        const mote = this.add
          .circle(
            690 + i * 25,
            300 + (i % 3) * 18,
            3,
            i % 2 ? 0xffd36c : 0x8ecbff,
            0.5,
          )
          .setDepth(400);
        this.tweens.add({
          targets: mote,
          y: mote.y - 35,
          alpha: 0.08,
          duration: 1200 + i * 90,
          yoyo: true,
          repeat: -1,
        });
      }
    }
    drawCorridor(walls: Phaser.Physics.Arcade.StaticGroup) {
      this.solid(walls, 800, 185, 1600, 290, 0x000000).setAlpha(0.001);
      this.solid(walls, 800, 880, 1600, 210, 0x000000).setAlpha(0.001);
      this.portal(85, 420, "Đại Sảnh", "grand_hall", 800, 850, true);
      this.portal(1190, 390, "Lớp Bùa Chú", "charms_class", 800, 820, true);
      this.portal(
        1510,
        420,
        "Sân Hogwarts",
        "academy_courtyard",
        250,
        500,
        true,
      );
      for (const [x, y] of [
        [305, 355],
        [555, 345],
        [850, 350],
        [1330, 350],
      ] as const)
        this.flicker(x, y, 0xffca6b);
    }
    drawClassroom(walls: Phaser.Physics.Arcade.StaticGroup) {
      this.add
        .rectangle(800, 155, 700, 180, 0x152a2c)
        .setStrokeStyle(8, 0x60412d);
      this.add
        .text(800, 155, "火 · 水 · 光", {
          fontFamily: "serif",
          fontSize: "46px",
          color: "#8ff1d7",
          stroke: "#0c1919",
          strokeThickness: 5,
        })
        .setOrigin(0.5);
      for (const y of [380, 590])
        for (const x of [380, 640, 900, 1160])
          this.solid(walls, x, y, 175, 65, 0x62432d, y);
      const professor = this.physics.add
        .staticSprite(800, 280, "professor")
        .setDepth(330);
      this.addInteractive(professor, { type: "class", id: "charms-lesson" });
      this.add
        .text(800, 220, "!", {
          fontSize: "24px",
          color: "#ffda6a",
          stroke: "#301730",
          strokeThickness: 5,
        })
        .setOrigin(0.5);
      this.portal(800, 935, "Hành Lang", "astral_corridor", 1420, 360);
      for (let i = 0; i < 10; i++) {
        const p = this.add.circle(
          520 + i * 62,
          245 + (i % 2) * 18,
          3,
          i % 2 ? 0x6de6d1 : 0xf4c664,
          0.8,
        );
        this.tweens.add({
          targets: p,
          y: p.y - 30,
          alpha: 0.15,
          duration: 1000 + i * 100,
          yoyo: true,
          repeat: -1,
        });
      }
    }
    drawCourtyard() {
      this.add
        .rectangle(800, 500, 1350, 260, 0x879272, 0.38)
        .setStrokeStyle(7, 0xd0ad62, 0.45);
      for (const x of [350, 650, 950, 1250]) {
        const ring = this.add
          .circle(x, 500, 55, 0x213b45, 0.12)
          .setStrokeStyle(10, 0xc5a24b)
          .setDepth(530);
        this.tweens.add({
          targets: ring,
          scale: 0.94,
          duration: 900 + x,
          yoyo: true,
          repeat: -1,
        });
      }
      const trainer = this.physics.add
        .staticSprite(420, 730, "trainer")
        .setDepth(780);
      this.addInteractive(trainer, { type: "broom", id: "flight-trial" });
      this.add
        .text(420, 673, "!", {
          fontSize: "24px",
          color: "#ffd86c",
          stroke: "#25203c",
          strokeThickness: 5,
        })
        .setOrigin(0.5);
      this.portal(75, 500, "Hành Lang", "astral_corridor", 1420, 650, true);
      this.portal(
        1525,
        500,
        "Rừng Hắc Nguyệt",
        "dark_moon_forest",
        210,
        520,
        true,
      );
      for (let x = 180; x < 1500; x += 150) {
        this.add
          .triangle(
            x,
            125,
            x - 18,
            155,
            x,
            90,
            x + 18,
            155,
            x % 300 ? 0x4c6ca0 : 0x8b4968,
          )
          .setDepth(180);
      }
    }
    drawForest(walls: Phaser.Physics.Arcade.StaticGroup) {
      const fog = this.add.graphics().setDepth(9000);
      for (let i = 0; i < 18; i++) {
        fog
          .fillStyle(0x8a80c8, 0.035)
          .fillEllipse(
            Phaser.Math.Between(0, 1600),
            Phaser.Math.Between(0, 1000),
            Phaser.Math.Between(180, 360),
            Phaser.Math.Between(40, 100),
          );
      }
      for (let i = 0; i < 38; i++) {
        const x = Phaser.Math.Between(70, 1530),
          y = Phaser.Math.Between(70, 930);
        if (x > 150 && x < 1450 && Math.abs(y - 500) < 130) continue;
        const trunk = this.solid(walls, x, y, 34, 82, 0x172021, y + 70);
        this.add
          .circle(x, y - 42, 56, i % 3 ? 0x17302c : 0x272744)
          .setDepth(y + 30);
        trunk.setAlpha(0.95);
      }
      for (let i = 0; i < 24; i++) {
        const mushroom = this.add.circle(
          Phaser.Math.Between(80, 1520),
          Phaser.Math.Between(100, 920),
          Phaser.Math.Between(3, 7),
          i % 2 ? 0x59e3d3 : 0x9f6ee3,
          0.8,
        );
        this.tweens.add({
          targets: mushroom,
          alpha: 0.2,
          duration: 700 + i * 47,
          yoyo: true,
          repeat: -1,
        });
      }
      this.portal(
        75,
        500,
        "Sân Thiên Phong",
        "academy_courtyard",
        1420,
        500,
        true,
      );
      const progress = callbacks.getProgress();
      const enemies: Array<[string, EnemyKind, number, number, string]> = [
        ["spider-1", "shadow_spider", 620, 430, "spider"],
        ["wraith-1", "moon_wraith", 1040, 610, "wraith"],
        ["guardian-1", "forest_guardian", 1390, 420, "guardian"],
      ];
      enemies
        .filter(([id]) => !progress.defeatedEnemies.includes(id))
        .forEach(([id, kind, x, y, key]) => {
          const mob = this.physics.add.staticSprite(x, y, key).setDepth(y + 80);
          this.addInteractive(mob, { type: "enemy", id, kind });
          this.tweens.add({
            targets: mob,
            y: y - 9,
            duration: 950 + (x % 500),
            yoyo: true,
            repeat: -1,
          });
        });
    }
    updateNearby() {
      let nearest: { data: Interactive; distance: number } | null = null;
      for (const entry of this.interactives) {
        if (!entry.node.active) continue;
        const d = Phaser.Math.Distance.Between(
          this.player.x,
          this.player.y,
          entry.node.x,
          entry.node.y,
        );
        if (d < 125 && (!nearest || d < nearest.distance))
          nearest = { data: entry.data, distance: d };
      }
      this.nearby = nearest?.data ?? null;
      callbacks.onHint(this.nearby ? this.label(this.nearby) : null);
    }
    label(data: Interactive) {
      if (data.type === "portal") return "E · Đi qua";
      if (data.type === "class") return "E · Bắt đầu tiết học";
      if (data.type === "enemy") return "E · Đấu phép";
      if (data.type === "broom") return "E · Thử thách Phi Cầu";
      if (data.type === "opening") {
        return (
          {
            letter: "E · Nhận lá thư",
            packed: "E · Chuẩn bị hành lý",
            station: "E · Đến sân ga",
            train: "E · Lên tàu",
            castle: "E · Xuống tàu",
            great_hall: "E · Bước vào Đại Sảnh",
            sorting_hat: "E · Đội Mũ Phân Viện",
          }[data.id] ?? "E · Tương tác"
        );
      }
      if (data.type === "ambient") return "E · Quan sát";
      return "E · Trò chuyện";
    }
    interact() {
      const data = this.nearby;
      if (!data || this.controlsLocked) return;
      if (data.type === "opening" && data.id === "letter") {
        this.receiveLetter();
        return;
      }
      if (data.type === "portal" && data.target) {
        const flags = callbacks.getProgress().storyFlags;
        if (!canEnterMap(data.target, flags)) {
          callbacks.onLocked(
            "Kết giới rừng chỉ mở sau khi bạn vượt qua tiết Bùa Chú.",
          );
          return;
        }
        this.changeMap(data.target, data.x, data.y);
        return;
      }
      if (data.type === "npc")
        callbacks.onDialogue(
          "Hiệu trưởng Seraphine",
          "Chào mừng đến Hogwarts. Hãy đi qua hành lang cổ và tìm Giảng sư Lyra tại Lớp Bùa Chú. Kiến thức ngôn ngữ sẽ đánh thức pháp lực trong em.",
          "星",
        );
      if (data.type === "class") callbacks.onClassroom();
      if (data.type === "enemy" && data.kind)
        callbacks.onEncounter({ id: data.id, kind: data.kind });
      if (data.type === "broom") callbacks.onBroomStart();
      if (data.type === "opening")
        callbacks.onOpening(
          data.id as
            | "letter"
            | "packed"
            | "station"
            | "train"
            | "castle"
            | "great_hall"
            | "sorting_hat",
        );
      if (data.type === "ambient") {
        const details: Record<string, [string, string]> = {
          bed: [
            "Căn phòng quen thuộc",
            "Chiếc giường vẫn còn ấm. Có lẽ đây là buổi sáng cuối cùng hoàn toàn bình thường.",
          ],
          desk: [
            "Bàn học",
            "Sách vở được xếp ngay ngắn. Một mùi giấy da và sáp niêm phong còn rất mới.",
          ],
          window: [
            "Khung cửa sổ",
            "Ngoài kia có tiếng cánh chim và một bóng nhỏ vừa lướt qua nắng sớm.",
          ],
          wardrobe: [
            "Tủ áo",
            "Giữa những bộ quần áo quen thuộc có một khoảng trống vừa đủ cho áo choàng học viên.",
          ],
        };
        const detail = details[data.id];
        if (detail) callbacks.onDialogue(detail[0], detail[1], "✦");
      }
    }
    changeMap(target: AcademyMapId, x?: number, y?: number) {
      this.player.setVelocity(0);
      this.cameras.main.fadeOut(260, 5, 7, 16);
      this.time.delayedCall(280, () => {
        this.clearMap();
        this.mapId = target;
        const spawn = { x: x ?? SPAWNS[target].x, y: y ?? SPAWNS[target].y };
        this.renderMap(spawn);
        this.cameras.main.fadeIn(320, 5, 7, 16);
        callbacks.onMapChanged(target, spawn.x, spawn.y);
      });
    }
    update() {
      if (!this.player?.body) return;
      if (this.controlsLocked) {
        this.player.setVelocity(0);
        return;
      }
      const x =
        (this.keys.A.isDown || this.keys.LEFT.isDown ? -1 : 0) +
        (this.keys.D.isDown || this.keys.RIGHT.isDown ? 1 : 0) +
        this.mobile.x;
      const y =
        (this.keys.W.isDown || this.keys.UP.isDown ? -1 : 0) +
        (this.keys.S.isDown || this.keys.DOWN.isDown ? 1 : 0) +
        this.mobile.y;
      const velocity = new Phaser.Math.Vector2(x, y).normalize().scale(190);
      this.player.setVelocity(velocity.x, velocity.y);
      if (x || y) {
        const animation =
          Math.abs(x) > Math.abs(y)
            ? x < 0
              ? "wizard-left"
              : "wizard-right"
            : y < 0
              ? "wizard-up"
              : "wizard-down";
        this.player.play(animation, true);
      } else {
        this.player.stop();
      }
      this.player.setDepth(this.player.y + 80);
      if (
        Phaser.Input.Keyboard.JustDown(this.keys.E) ||
        Phaser.Input.Keyboard.JustDown(this.keys.SPACE)
      )
        this.interact();
      if (this.game.getFrame() % 45 === 0)
        callbacks.onPosition(
          Math.round(this.player.x),
          Math.round(this.player.y),
        );
    }
  }

  class BattleScene extends Phaser.Scene {
    hero!: Phaser.GameObjects.Sprite;
    foe!: Phaser.GameObjects.Sprite;
    enemy!: { id: string; kind: EnemyKind };
    constructor() {
      super("battle");
    }
    init(data: { id: string; kind: EnemyKind }) {
      this.enemy = data;
    }
    create() {
      this.add.image(640, 360, "forest-battle").setDisplaySize(1280, 720);
      this.add.rectangle(640, 360, 1280, 720, 0x040714, 0.18);
      this.hero = this.add.sprite(300, 420, "wizard-student", 9).setScale(0.52);
      const key =
        this.enemy.kind === "shadow_spider"
          ? "spider"
          : this.enemy.kind === "moon_wraith"
            ? "wraith"
            : "guardian";
      this.foe = this.add
        .sprite(960, this.enemy.kind === "forest_guardian" ? 370 : 420, key)
        .setScale(this.enemy.kind === "forest_guardian" ? 2.05 : 2.5)
        .setFlipX(true);
      this.tweens.add({
        targets: this.foe,
        y: this.foe.y - 11,
        duration: 900,
        yoyo: true,
        repeat: -1,
      });
    }
    playerAttack(kind: string, damage: number) {
      const start = this.hero.x;
      this.tweens.add({
        targets: this.hero,
        x: 560,
        duration: 160,
        yoyo: true,
        onYoyo: () => {
          this.cameras.main.shake(140, kind === "lightning" ? 0.014 : 0.008);
          this.foe.setTint(kind === "fire" ? 0xff774d : 0xbdfcff);
          this.time.delayedCall(120, () => this.foe.clearTint());
          this.damage(this.foe.x, this.foe.y - 85, damage, 0xffdc72, "-");
          this.burst(
            this.foe.x,
            this.foe.y,
            kind === "fire"
              ? 0xff6138
              : kind === "lightning"
                ? 0x9bdcff
                : 0xb99cff,
          );
        },
        onComplete: () => (this.hero.x = start),
      });
    }
    enemyAttack(damage: number) {
      const start = this.foe.x;
      this.tweens.add({
        targets: this.foe,
        x: 690,
        duration: 170,
        yoyo: true,
        onYoyo: () => {
          this.cameras.main.shake(120, 0.009);
          this.hero.setTint(0xff6b82);
          this.time.delayedCall(110, () => this.hero.clearTint());
          this.damage(this.hero.x, this.hero.y - 80, damage, 0xff7086, "-");
        },
        onComplete: () => (this.foe.x = start),
      });
    }
    heal(amount: number) {
      this.burst(this.hero.x, this.hero.y, 0x5de0c7);
      this.damage(this.hero.x, this.hero.y - 80, amount, 0x72f1ba, "+");
    }
    shield() {
      const shield = this.add
        .circle(this.hero.x, this.hero.y, 70, 0x6bc8ff, 0.13)
        .setStrokeStyle(6, 0xa8e7ff);
      this.tweens.add({
        targets: shield,
        alpha: 0,
        scale: 1.25,
        duration: 900,
        onComplete: () => shield.destroy(),
      });
    }
    end(won: boolean) {
      const target = won ? this.foe : this.hero;
      this.tweens.killTweensOf(target);
      this.tweens.add({
        targets: target,
        alpha: 0,
        y: target.y + 25,
        angle: won ? 25 : -70,
        duration: 650,
      });
    }
    damage(x: number, y: number, n: number, color: number, prefix: string) {
      const text = this.add
        .text(x, y, `${prefix}${n}`, {
          fontFamily: "serif",
          fontSize: "30px",
          fontStyle: "bold",
          color: `#${color.toString(16).padStart(6, "0")}`,
          stroke: "#151022",
          strokeThickness: 6,
        })
        .setOrigin(0.5);
      this.tweens.add({
        targets: text,
        y: y - 75,
        alpha: 0,
        duration: 900,
        onComplete: () => text.destroy(),
      });
    }
    burst(x: number, y: number, color: number) {
      for (let i = 0; i < 18; i++) {
        const p = this.add.circle(x, y, Phaser.Math.Between(3, 8), color);
        const a = (i * Math.PI) / 9;
        this.tweens.add({
          targets: p,
          x: x + Math.cos(a) * Phaser.Math.Between(45, 110),
          y: y + Math.sin(a) * Phaser.Math.Between(45, 110),
          alpha: 0,
          duration: 550,
          onComplete: () => p.destroy(),
        });
      }
    }
  }

  class BroomScene extends Phaser.Scene {
    rider!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
    keys!: Record<string, Phaser.Input.Keyboard.Key>;
    mobileY = 0;
    score = 0;
    seconds = 35;
    ended = false;
    objects!: Phaser.Physics.Arcade.Group;
    constructor() {
      super("broom");
    }
    create() {
      const sky = this.add.graphics();
      sky
        .fillGradientStyle(0x172859, 0x172859, 0x6a4d89, 0x6a4d89)
        .fillRect(0, 0, 1280, 720);
      for (let i = 0; i < 70; i++)
        sky
          .fillStyle(0xffffff, Phaser.Math.FloatBetween(0.2, 0.9))
          .fillCircle(
            Phaser.Math.Between(0, 1280),
            Phaser.Math.Between(0, 500),
            Phaser.Math.Between(1, 2),
          );
      this.add.rectangle(640, 660, 1280, 120, 0x183b31);
      this.rider = this.physics.add
        .sprite(220, 360, "broom")
        .setScale(1.25)
        .setCollideWorldBounds(true);
      this.rider.body.setSize(64, 24).setOffset(8, 5);
      this.keys = this.input.keyboard!.addKeys("W,S,UP,DOWN") as Record<
        string,
        Phaser.Input.Keyboard.Key
      >;
      this.objects = this.physics.add.group({ allowGravity: false });
      this.time.addEvent({
        delay: 850,
        loop: true,
        callback: () => this.spawnObject(),
      });
      this.time.addEvent({
        delay: 1000,
        loop: true,
        callback: () => {
          if (this.ended) return;
          this.seconds--;
          callbacks.onBroomTick(this.score, this.seconds);
          if (this.seconds <= 0) this.finish(this.score >= 600);
        },
      });
      this.physics.add.overlap(this.rider, this.objects, (_, object) => {
        const item = object as Phaser.Physics.Arcade.Image;
        const kind = item.getData("kind") as string;
        if (kind === "orb") {
          this.score += 100;
          item.destroy();
          this.flash(0xffdf75);
        } else if (kind === "ring") {
          this.score += 60;
          item.destroy();
          this.flash(0x6fe7df);
        } else {
          this.score = Math.max(0, this.score - 90);
          item.destroy();
          this.cameras.main.shake(140, 0.012);
        }
        callbacks.onBroomTick(this.score, this.seconds);
      });
      callbacks.onBroomTick(0, this.seconds);
    }
    spawnObject() {
      if (this.ended) return;
      const roll = Math.random(),
        y = Phaser.Math.Between(90, 610);
      if (roll < 0.42) {
        const orb = this.add
          .circle(1320, y, 10, 0xffd65e)
          .setStrokeStyle(3, 0xfff0a5);
        this.physics.add.existing(orb);
        const body = orb.body as Phaser.Physics.Arcade.Body;
        body.setVelocityX(-290);
        orb.setData("kind", "orb");
        this.objects.add(orb);
      } else if (roll < 0.75) {
        const ring = this.add
          .circle(1320, y, 36, 0x14233a, 0.05)
          .setStrokeStyle(8, 0x69dccf);
        this.physics.add.existing(ring);
        const body = ring.body as Phaser.Physics.Arcade.Body;
        body.setCircle(36).setVelocityX(-260);
        ring.setData("kind", "ring");
        this.objects.add(ring);
      } else {
        const obstacle = this.add
          .star(1320, y, 6, 12, 27, 0x8c486d)
          .setStrokeStyle(3, 0xc47da9);
        this.physics.add.existing(obstacle);
        const body = obstacle.body as Phaser.Physics.Arcade.Body;
        body.setVelocityX(-330);
        obstacle.setData("kind", "obstacle");
        this.objects.add(obstacle);
      }
    }
    flash(color: number) {
      const flash = this.add.circle(this.rider.x + 65, this.rider.y, 8, color);
      this.tweens.add({
        targets: flash,
        scale: 4,
        alpha: 0,
        duration: 300,
        onComplete: () => flash.destroy(),
      });
    }
    finish(won: boolean) {
      if (this.ended) return;
      this.ended = true;
      this.physics.pause();
      callbacks.onBroomEnd(this.score, won);
    }
    update() {
      if (this.ended) return;
      const y =
        (this.keys.W.isDown || this.keys.UP.isDown ? -1 : 0) +
        (this.keys.S.isDown || this.keys.DOWN.isDown ? 1 : 0) +
        this.mobileY;
      this.rider.setVelocityY(y * 260);
      this.rider.setAngle(y * 8);
      this.objects.getChildren().forEach((child) => {
        const obj = child as Phaser.GameObjects.GameObject &
          Phaser.GameObjects.Components.Transform;
        if (obj.x < -80) obj.destroy();
      });
    }
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: 1280,
    height: 720,
    pixelArt: true,
    backgroundColor: "#11162b",
    physics: {
      default: "arcade",
      arcade: { gravity: { x: 0, y: 0 }, debug: false },
    },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: false, roundPixels: true },
    scene: [BootScene, WorldScene, BattleScene, BroomScene],
  });
  const world = () => game.scene.getScene("world") as WorldScene;
  const battle = () => game.scene.getScene("battle") as BattleScene;
  const broom = () => game.scene.getScene("broom") as BroomScene;
  return {
    game,
    interact: () => world().interact(),
    move: (x, y) => {
      if (game.scene.isActive("world")) world().mobile = { x, y };
      else if (game.scene.isActive("broom")) broom().mobileY = y;
    },
    transitionTo: (map, x, y) => world().changeMap(map, x, y),
    startBattle: (enemy) => {
      game.scene.sleep("world");
      game.scene.start("battle", enemy);
    },
    battlePlayer: (kind, amount) => battle().playerAttack(kind, amount),
    battleEnemy: (amount) => battle().enemyAttack(amount),
    battleHeal: (amount) => battle().heal(amount),
    battleShield: () => battle().shield(),
    battleEnd: (won) => battle().end(won),
    returnToWorld: () => {
      game.scene.stop("battle");
      game.scene.stop("broom");
      game.scene.wake("world");
    },
    startBroom: () => {
      game.scene.sleep("world");
      game.scene.start("broom");
    },
    broomMove: (direction) => {
      if (game.scene.isActive("broom")) broom().mobileY = direction;
    },
  };
}
