import { expect, type Page, test } from "@playwright/test";
import type { Bounds2 } from "scenerystack/dot";
import type { Node } from "scenerystack/scenery";
import type { MazeGameModel } from "../../src/maze-game/model/MazeGameModel.js";

type GameView = Node & {
  controlPanel: { padRef: Node };
  hudNode: Node;
  visibleBoundsProperty: { value: Bounds2 };
};

type State = { mode: string; x: number; y: number; vx: number; vy: number; time: number; collisions: number };

const readState = (page: Page): Promise<State> =>
  page.evaluate(() => {
    const model = window.phet["joist"].sim.screens[0]?.model as MazeGameModel;
    const { position, velocity } = model.particle;
    return {
      mode: model.controlModeProperty.value,
      x: position.x,
      y: position.y,
      vx: velocity.x,
      vy: velocity.y,
      time: model.timeProperty.value,
      collisions: model.collisionsProperty.value,
    };
  });

const setUp = (page: Page, mode: "position" | "velocity" | "acceleration", x: number, y: number): Promise<void> =>
  page.evaluate(
    (args) => {
      const model = window.phet["joist"].sim.screens[0]?.model as MazeGameModel;
      model.particle.setPositionXY(args.x, args.y);
      model.setControlMode(args.mode);
    },
    { mode, x, y },
  );

const waitForFrames = (page: Page, count: number): Promise<void> =>
  page.evaluate(async (frames) => {
    for (let i = 0; i < frames; i++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  }, count);

/** Page coordinates of the control pad. */
const padBox = (page: Page): Promise<{ x: number; y: number; width: number }> =>
  page.evaluate(() => {
    const view = window.phet["joist"].sim.screens[0]?.view as unknown as GameView;
    const pad = view.controlPanel.padRef;
    const bounds = pad.localToGlobalBounds(pad.localBounds);
    return { x: bounds.centerX, y: bounds.centerY, width: bounds.width };
  });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 618 });
  await page.goto("/?ea");
  await page.waitForFunction(() => window.phet?.["joist"]?.sim?.isConstructionCompleteProperty.value);
  await expect(page.getByRole("radio", { name: "Velocity", exact: true })).toBeAttached();
});

test("choosing a mode with the arrow keys leaves the particle alone", async ({ page }) => {
  await setUp(page, "position", 0, -3);
  await page.getByRole("radio", { name: "Position", exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  expect(await readState(page)).toMatchObject({ mode: "acceleration", x: 0, y: -3, vx: 0, vy: 0 });
  // Letter keys mean nothing to a radio group, so they still drive the particle.
  await page.keyboard.press("d");
  await expect.poll(async () => (await readState(page)).vx).toBeGreaterThan(0);
});

test("held arrow keys combine into a normalized diagonal", async ({ page }) => {
  for (const focusPad of [false, true]) {
    if (focusPad) {
      await page.getByRole("application", { name: "Control pad" }).focus();
    }
    await setUp(page, "velocity", 0, 0);
    await page.keyboard.down("ArrowLeft");
    await page.keyboard.down("ArrowDown");
    const velocity = await readState(page);
    expect(velocity.vx).toBeCloseTo(-4 * Math.SQRT1_2);
    expect(velocity.vy).toBeCloseTo(4 * Math.SQRT1_2);
    await page.keyboard.press("Space");
    await page.keyboard.up("ArrowLeft");
    await page.keyboard.up("ArrowDown");

    await setUp(page, "position", 0, 0);
    await page.keyboard.down("ArrowLeft");
    await page.keyboard.down("ArrowDown");
    const before = await readState(page);
    await page.keyboard.down("ArrowDown"); // key repeat
    const after = await readState(page);
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeCloseTo(0.5);
    await page.keyboard.up("ArrowLeft");
    await page.keyboard.up("ArrowDown");
  }
});

test("Space on Game Information opens the dialog, which pauses the attempt", async ({ page }) => {
  await setUp(page, "velocity", 5, 0);
  await page.keyboard.press("a");
  await page.getByRole("button", { name: "Game Information" }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("dialog")).toBeAttached();
  const opened = await readState(page);
  expect(opened.vx).toBe(-4);
  await waitForFrames(page, 30);
  expect(await readState(page)).toEqual(opened);
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await readState(page)).time).toBeGreaterThan(opened.time);
});

test("the whole pad can be dragged, without throwing the particle in Position mode", async ({ page }) => {
  const pad = await padBox(page);
  await setUp(page, "position", 0, 0);
  await page.mouse.move(pad.x - pad.width / 4, pad.y + pad.width / 4);
  await page.mouse.down();
  await waitForFrames(page, 5);
  const pressed = await readState(page);
  expect(Math.hypot(pressed.x, pressed.y)).toBeCloseTo(0);
  await page.mouse.move(pad.x, pad.y + pad.width / 4);
  await expect.poll(async () => (await readState(page)).x).toBeCloseTo(8, 0);
  await page.mouse.up();

  await setUp(page, "velocity", 0, 0);
  await page.mouse.move(pad.x - pad.width / 4, pad.y);
  await page.mouse.down();
  await expect.poll(async () => (await readState(page)).vx).toBeCloseTo(-4, 0);
  await page.mouse.up();
});

test("the accessible DOM reports the readouts, the mode group and the surroundings", async ({ page }) => {
  await setUp(page, "position", 0, 0);
  const text = () => page.evaluate(() => document.querySelector(".a11y-pdom-root")?.textContent ?? "");
  await expect.poll(text).toContain("Elapsed time, ");
  const content = await text();
  expect(content).toContain("Game status and level controls");
  expect(content).toContain("Control mode");
  expect(content).toContain("Particle position, x 0.0 meters, y 0.0 meters");
  expect(content).toContain("Goal, 12.5 meters left and 3.5 meters down from the particle");
  expect(content).toContain("15.6 meters left");
});

test("winning keeps the status panel on screen, and Next Level hands focus to the pad", async ({ page }) => {
  await page.evaluate(() => {
    const model = window.phet["joist"].sim.screens[0]?.model as MazeGameModel;
    const level = model.levelProperty.value;
    const finish = level.finishPosition();
    const goal = level.tileCenter(finish.col, finish.row);
    model.particle.setPositionXY(goal.x, goal.y);
  });
  const nextLevel = page.getByRole("button", { name: "Next Level" });
  await expect(nextLevel).toBeAttached();
  await nextLevel.focus();
  const overhang = await page.evaluate(() => {
    const view = window.phet["joist"].sim.screens[0]?.view as unknown as GameView;
    return (
      view.globalToLocalBounds(view.hudNode.localToGlobalBounds(view.hudNode.localBounds)).maxX -
      view.visibleBoundsProperty.value.maxX
    );
  });
  expect(overhang).toBeLessThan(0);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("application", { name: "Control pad" })).toBeFocused();
});
