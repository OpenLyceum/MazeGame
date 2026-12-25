import { describe, expect, it } from "vitest";
import MazeGameConstants from "../../../src/MazeGameConstants.js";
import { ControlMode } from "../../../src/maze-game/model/ControlMode.js";
import { LevelKey } from "../../../src/maze-game/model/Levels.js";
import { MazeGameModel } from "../../../src/maze-game/model/MazeGameModel.js";
import { TileType } from "../../../src/maze-game/model/TileType.js";

const FIXED_DT: number = MazeGameConstants.FIXED_DT;

/** Level 1 has a vertical wall strip starting at column 7, row 3. */
const LEVEL1_WALL_COL = 7;
const LEVEL1_WALL_ROW = 3;

describe("MazeGameModel", () => {
  it("keeps the timer running after returning to the start", () => {
    const model = new MazeGameModel();
    const start = model.particle.position.copy();
    model.particle.setPositionXY(start.x - 1, start.y);
    model.step(FIXED_DT);
    const time = model.timeProperty.value;
    model.particle.setPositionXY(start.x, start.y);
    model.step(FIXED_DT);
    expect(model.timeProperty.value).toBeCloseTo(time + FIXED_DT);
    model.resetLevel();
    model.step(FIXED_DT);
    expect(model.timeProperty.value).toBe(0);
  });

  it("stops velocity at the open arena boundary", () => {
    const model = new MazeGameModel();
    model.setControlMode(ControlMode.VELOCITY);
    model.particle.setPositionXY(15.6, 0);
    model.particle.setVelocityXY(8, 0);
    model.step(FIXED_DT);
    expect(model.particle.position.x).toBeLessThan(16 - model.particle.radius);
    expect(model.particle.velocity.x).toBe(0);
    expect(model.collisionsProperty.value).toBe(1);
  });

  it("increments collisions only on false-to-true wall contact", () => {
    const model = new MazeGameModel();
    model.changeLevel(LevelKey.LEVEL_1);
    model.setControlMode(ControlMode.POSITION);
    const level = model.levelProperty.value;
    const { x: wallX, y } = level.tileCenter(LEVEL1_WALL_COL, LEVEL1_WALL_ROW);
    model.particle.setPositionXY(wallX, y);

    for (let i = 0; i < 5; i++) {
      model.step(FIXED_DT);
    }
    expect(model.collisionsProperty.value).toBe(1);

    for (let i = 0; i < 5; i++) {
      model.step(FIXED_DT);
    }
    expect(model.collisionsProperty.value).toBe(1);
  });

  it("does not win after a collision even at finish", () => {
    const model = new MazeGameModel();
    model.changeLevel(LevelKey.LEVEL_1);
    model.setControlMode(ControlMode.POSITION);
    const level = model.levelProperty.value;
    const { x: wallX, y: wallY } = level.tileCenter(LEVEL1_WALL_COL, LEVEL1_WALL_ROW);
    model.particle.setPositionXY(wallX, wallY);
    model.step(FIXED_DT);

    const finish = level.finishPosition();
    const finishCenter = level.tileCenter(finish.col, finish.row);
    model.particle.setPositionXY(finishCenter.x, finishCenter.y);
    model.step(FIXED_DT);

    expect(model.wonProperty.value).toBe(false);
    expect(model.collisionsProperty.value).toBeGreaterThan(0);
  });

  it("wins with zero collisions when touching finish", () => {
    const model = new MazeGameModel();
    model.setControlMode(ControlMode.POSITION);
    const finish = model.levelProperty.value.finishPosition();
    const center = model.levelProperty.value.tileCenter(finish.col, finish.row);
    model.particle.setPositionXY(center.x, center.y);
    model.step(FIXED_DT);
    expect(model.wonProperty.value).toBe(true);
  });

  it("does not tunnel into a wall under sustained acceleration", () => {
    const model = new MazeGameModel();
    model.changeLevel(LevelKey.LEVEL_1);
    model.setControlMode(ControlMode.ACCELERATION);
    const level = model.levelProperty.value;
    const { x: wallX, y } = level.tileCenter(LEVEL1_WALL_COL, LEVEL1_WALL_ROW);
    const approachX = wallX - MazeGameConstants.TILE_SIZE;
    model.particle.setPositionXY(approachX, y);
    model.particle.setAccelerationXY(MazeGameConstants.ACCELERATION_SCALE, 0);

    for (let i = 0; i < 120; i++) {
      model.step(FIXED_DT);
    }

    expect(model.particle.position.x).toBeLessThan(wallX);
    expect(model.particle.velocity.x).toBe(0);
    expect(model.particle.acceleration.x).toBe(0);
  });

  it("frees a particle left inside a wall when leaving Position mode", () => {
    for (const mode of [ControlMode.VELOCITY, ControlMode.ACCELERATION]) {
      const model = new MazeGameModel();
      model.changeLevel(LevelKey.LEVEL_1);
      const level = model.levelProperty.value;
      const { x: wallX, y } = level.tileCenter(LEVEL1_WALL_COL, LEVEL1_WALL_ROW);
      model.particle.setPositionXY(wallX - 3, y);
      model.step(FIXED_DT);
      model.particle.setPositionXY(wallX, y);
      model.step(FIXED_DT);
      const collisions = model.collisionsProperty.value;

      model.setControlMode(mode);
      const freed = model.particle.position;
      expect(level.collidesWithTileTypeAt(TileType.WALL, freed.x, freed.y, model.particle.radius)).toBe(false);
      expect(wallX - freed.x).toBeLessThan(1);

      model.particle.setVelocityXY(-4, 0);
      model.step(FIXED_DT);
      expect(model.particle.position.x).toBeLessThan(freed.x);
      expect(model.collisionsProperty.value).toBe(collisions);
      model.dispose();
    }
  });

  it("counts a wall crossed between two steps in Position mode", () => {
    for (const key of [LevelKey.LEVEL_1, LevelKey.LEVEL_2, LevelKey.CERTAIN_DEATH]) {
      const model = new MazeGameModel();
      model.changeLevel(key);
      const level = model.levelProperty.value;
      const finish = level.finishPosition();
      const goal = level.tileCenter(finish.col, finish.row);
      const start = model.particle.position;
      // Two pointer samples within one step, as a fast flick can produce.
      model.particle.setPositionXY((start.x + goal.x) / 2, (start.y + goal.y) / 2);
      model.particle.setPositionXY(goal.x, goal.y);
      model.step(FIXED_DT);
      expect(model.collisionsProperty.value).toBe(1);
      expect(model.wonProperty.value).toBe(false);
      model.resetLevel();
      model.step(FIXED_DT);
      expect(model.collisionsProperty.value).toBe(0);
      model.dispose();
    }
  });

  it("counts repeated pushes on one wall once, until the particle backs away", () => {
    for (const mode of [ControlMode.VELOCITY, ControlMode.ACCELERATION]) {
      const model = new MazeGameModel();
      model.particle.setPositionXY(15, 0);
      model.setControlMode(mode);
      const push = (direction: number, steps: number): void => {
        for (let i = 0; i < steps; i++) {
          if (i % 2 === 0) {
            if (mode === ControlMode.VELOCITY) {
              model.particle.setVelocityXY(direction * 4, 0);
            } else {
              model.particle.setAccelerationXY(direction, 0);
            }
          }
          model.step(FIXED_DT);
        }
      };
      push(1, 240);
      expect(model.collisionsProperty.value).toBe(1);
      push(-1, 60);
      push(1, 240);
      expect(model.collisionsProperty.value).toBe(2);
      model.dispose();
    }
  });

  it("does not move the particle or the clock while paused", () => {
    const model = new MazeGameModel();
    model.setControlMode(ControlMode.VELOCITY);
    model.particle.setVelocityXY(-1, 0);
    for (let i = 0; i < 20; i++) {
      model.step(FIXED_DT);
    }
    const { x } = model.particle.position;
    const time = model.timeProperty.value;
    model.setPaused(true);
    model.step(1);
    expect(model.particle.position.x).toBe(x);
    expect(model.timeProperty.value).toBe(time);
    model.setPaused(false);
    model.step(FIXED_DT);
    expect(model.particle.position.x).toBeLessThan(x);
    model.dispose();
  });
});

describe("attempt timer", () => {
  it("keeps timing after returning to start and clears the started state on retry", () => {
    const model = new MazeGameModel();
    const start = model.particle.position.copy();
    model.step(FIXED_DT);
    expect(model.timeProperty.value).toBe(0);
    model.particle.setPositionXY(start.x + MazeGameConstants.TILE_SIZE, start.y);
    model.step(FIXED_DT);
    model.particle.setPositionXY(start.x, start.y);
    const elapsed = model.timeProperty.value;
    model.step(FIXED_DT);
    expect(model.timeProperty.value).toBeCloseTo(elapsed + FIXED_DT, 10);
    model.resetLevel();
    model.step(FIXED_DT);
    expect(model.timeProperty.value).toBe(0);
    model.dispose();
  });
});
