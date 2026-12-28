import assert from "node:assert/strict";
import {
  advanceOpening,
  applyBattleVictory,
  applyClassroomResult,
  canEnterMap,
  completeBroomTrial,
  normalizeAcademyProgress,
  WORLD_GRAPH,
} from "./academy";
import { DEFAULT_GAME_PROGRESS } from "./types";

const migrated = normalizeAcademyProgress({
  ...DEFAULT_GAME_PROGRESS,
  currentMap: undefined,
});
assert.equal(migrated.currentMap, "home_bedroom");
assert.equal(migrated.gold, DEFAULT_GAME_PROGRESS.gold);
assert.ok(migrated.skills.includes("basic"));
assert.deepEqual(WORLD_GRAPH.home_bedroom, ["kings_cross_station"]);
assert.equal(canEnterMap("dark_moon_forest", migrated.storyFlags), false);

const failed = applyClassroomResult(migrated, 2, 4);
assert.equal(failed.storyFlags.forestUnlocked, false);
const passed = applyClassroomResult(migrated, 3, 4);
assert.equal(passed.storyFlags.forestUnlocked, true);
assert.ok(passed.skills.includes("light"));

const firstFlight = completeBroomTrial(migrated, 650);
assert.equal(firstFlight.broomBestScore, 650);
assert.ok(firstFlight.gold > migrated.gold);
const repeatedLowerScore = completeBroomTrial(firstFlight, 300);
assert.equal(repeatedLowerScore.gold, firstFlight.gold);

const victory = applyBattleVictory(migrated, "spider-1", "shadow_spider");
assert.ok(victory.xp > migrated.xp);
const duplicateVictory = applyBattleVictory(
  victory,
  "spider-1",
  "shadow_spider",
);
assert.equal(duplicateVictory.gold, victory.gold);

const letter = advanceOpening(migrated, "letter");
assert.equal(letter.openingStage, "letter");
assert.equal(advanceOpening(letter, "train").openingStage, "letter");
const station = advanceOpening(advanceOpening(letter, "packed"), "station");
assert.equal(station.currentMap, "kings_cross_station");
const train = advanceOpening(station, "train");
const castle = advanceOpening(train, "castle");
const sorting = advanceOpening(castle, "sorting");
assert.equal(advanceOpening(sorting, "complete").openingStage, "sorting");
const sorted = advanceOpening(sorting, "complete", "Ravenclaw");
assert.equal(sorted.openingStage, "complete");
assert.equal(sorted.house, "Ravenclaw");

console.log("Astral Academy progression rules passed");
