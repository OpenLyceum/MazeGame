import { BooleanProperty } from "scenerystack/axon";
import { Bounds2, Vector2 } from "scenerystack/dot";
import { ModelViewTransform2 } from "scenerystack/phetcommon";
import type { Node, Path } from "scenerystack/scenery";
import { expect, it } from "vitest";
import MazeGameConstants from "../../../src/MazeGameConstants.js";
import { MazeGameModel } from "../../../src/maze-game/model/MazeGameModel.js";
import { ArenaNode } from "../../../src/maze-game/view/ArenaNode.js";

it("starts the trace at the start tile, keeps it on a win and draws it in bounded pieces", () => {
  const model = new MazeGameModel();
  const enabledProperty = new BooleanProperty(true);
  const transform = ModelViewTransform2.createSinglePointScaleMapping(Vector2.ZERO, new Vector2(300, 300), 10);
  const bounds = new Bounds2(0, 0, 600, 600);
  const arena = new ArenaNode(model, transform, bounds, enabledProperty);
  const { traceLayer } = arena as unknown as { traceLayer: Node };
  const start = transform.modelToViewPosition(model.particle.position);

  model.resetLevel();
  expect(traceLayer.children).toHaveLength(0);

  const { x, y } = model.particle.position;
  const moves = MazeGameConstants.TRACE_POINTS_PER_PATH + 10;
  for (let i = 1; i <= moves; i++) {
    model.particle.setPositionXY(x - (i % 2), y);
  }
  expect(traceLayer.children).toHaveLength(2);
  const first = traceLayer.children[0] as Path;
  expect(first.shape?.bounds.maxX).toBeCloseTo(start.x);

  const finish = model.levelProperty.value.finishPosition();
  const goal = model.levelProperty.value.tileCenter(finish.col, finish.row);
  model.particle.setPositionXY(goal.x, goal.y);
  model.step(MazeGameConstants.FIXED_DT);
  expect(model.wonProperty.value).toBe(true);
  expect(traceLayer.children).toHaveLength(2);

  arena.setLayout(transform, bounds);
  expect(traceLayer.children).toHaveLength(2);

  model.resetLevel();
  expect(traceLayer.children).toHaveLength(0);

  arena.dispose();
  enabledProperty.dispose();
  model.dispose();
});
