import { expect, it } from "vitest";
import MazeGameConstants from "../../../src/MazeGameConstants.js";
import type { Level } from "../../../src/maze-game/model/Level.js";
import { LEVEL_KEYS, LEVELS } from "../../../src/maze-game/model/Levels.js";
import { TileType } from "../../../src/maze-game/model/TileType.js";

const RADIUS = MazeGameConstants.PARTICLE_RADIUS;
const STEP = MazeGameConstants.KEYBOARD_POSITION_STEP;

/** Breadth-first search over keyboard steps, from the start until the particle touches the finish. */
function isSolvable(level: Level): boolean {
  const start = level.startPosition();
  const queue = [level.tileCenter(start.col, start.row)];
  const visited = new Set<string>();
  for (const { x, y } of queue) {
    if (level.collidesWithTileTypeAt(TileType.FINISH, x, y, RADIUS)) {
      return true;
    }
    for (const [dirX, dirY] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const next = { x: x + dirX * STEP, y: y + dirY * STEP };
      const key = `${next.x},${next.y}`;
      if (!visited.has(key) && level.freeDistance(x, y, RADIUS, dirX, dirY) > STEP) {
        visited.add(key);
        queue.push(next);
      }
    }
  }
  return false;
}

it.each(LEVEL_KEYS)("%s can be solved without a collision", (key) => {
  expect(isSolvable(LEVELS[key])).toBe(true);
});

it("reports a free distance that agrees with the collision check", () => {
  const directions = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
  for (const key of LEVEL_KEYS) {
    const level = LEVELS[key];
    for (let x = -15.3; x < 16; x += 0.7) {
      for (let y = -6.3; y < 7; y += 0.7) {
        const inWall = level.collidesWithTileTypeAt(TileType.WALL, x, y, RADIUS);
        for (const [dirX, dirY] of directions) {
          const distance = level.freeDistance(x, y, RADIUS, dirX, dirY);
          const hits = (d: number): boolean =>
            level.collidesWithTileTypeAt(TileType.WALL, x + dirX * d, y + dirY * d, RADIUS);
          if (inWall) {
            expect(distance).toBe(0);
          } else {
            expect(hits(distance + 1e-3)).toBe(true);
            for (let d = 0; d < distance - 1e-3; d += 0.05) {
              expect(hits(d)).toBe(false);
            }
          }
        }
      }
    }
  }
});
