import { BooleanProperty } from "scenerystack/axon";
import { Bounds2, Vector2 } from "scenerystack/dot";
import { ModelViewTransform2 } from "scenerystack/phetcommon";
import { FireListener, VoicingNode } from "scenerystack/scenery";
import { responseCollector, Utterance } from "scenerystack/utterance-queue";
import { afterEach, expect, it, vi } from "vitest";
import { StringManager } from "../../../src/i18n/StringManager.js";
import MazeGameConstants from "../../../src/MazeGameConstants.js";
import { MazeGameDescriber } from "../../../src/maze-game/a11y/MazeGameDescriber.js";
import { ControlMode } from "../../../src/maze-game/model/ControlMode.js";
import { LevelKey } from "../../../src/maze-game/model/Levels.js";
import { MazeGameModel } from "../../../src/maze-game/model/MazeGameModel.js";
import { ArenaNode } from "../../../src/maze-game/view/ArenaNode.js";

const strings = StringManager.getInstance().getMazeGameA11yStrings();

afterEach(() => responseCollector.reset());

it("speaks particle help once and only when Helpful Hints is enabled", () => {
  const model = new MazeGameModel();
  const trace = new BooleanProperty(false);
  const transform = ModelViewTransform2.createSinglePointScaleMapping(Vector2.ZERO, new Vector2(300, 300), 40);
  const arena = new ArenaNode(model, transform, new Bounds2(0, 0, 600, 600), trace);
  const particle = arena.children.find((child) => child instanceof VoicingNode);
  expect.assert(particle instanceof VoicingNode);
  const press = particle.inputListeners.find((listener) => listener instanceof FireListener);
  expect.assert(press);
  const help = vi.spyOn(particle, "addAccessibleHelpResponse");
  const speech = vi.spyOn(particle, "speakContent").mockImplementation(() => undefined);

  responseCollector.contextResponsesEnabledProperty.value = true;
  press.fire(null);
  expect(Utterance.alertableToText(speech.mock.calls[0]![0])).toBe("");

  responseCollector.contextResponsesEnabledProperty.value = false;
  responseCollector.hintResponsesEnabledProperty.value = true;
  model.setControlMode(ControlMode.VELOCITY);
  press.fire(null);
  expect(help).toHaveBeenCalledTimes(2);
  expect(speech).toHaveBeenCalledTimes(2);
  expect(Utterance.alertableToText(speech.mock.calls[1]![0])).toBe(strings.particleHelpVelocityStringProperty.value);

  arena.dispose();
  trace.dispose();
  model.dispose();
});

it("keeps PDOM alerts independent and reuses a distinct Voicing utterance per game event", () => {
  const model = new MazeGameModel();
  const node = new VoicingNode();
  const describer = new MazeGameDescriber(model, node);
  const pdom = vi.spyOn(node, "addAccessibleResponse");
  const speech = vi.spyOn(node, "speakContent").mockImplementation(() => undefined);

  responseCollector.contextResponsesEnabledProperty.value = false;
  model.changeLevel(LevelKey.LEVEL_1);
  expect(Utterance.alertableToText(speech.mock.calls[0]![0])).toBe("");
  expect(Utterance.alertableToText(pdom.mock.calls[0]![0])).toContain(
    StringManager.getInstance().getLevelStrings().level1StringProperty.value,
  );

  responseCollector.contextResponsesEnabledProperty.value = true;
  model.setControlMode(ControlMode.VELOCITY);
  const level = model.levelProperty.value;
  const wall = level.tileCenter(7, 3);
  for (let i = 0; i < 2; i++) {
    model.particle.setPositionXY(wall.x, wall.y);
    model.step(MazeGameConstants.FIXED_DT);
    model.resetLevel();
  }
  const finish = level.finishPosition();
  const goal = level.tileCenter(finish.col, finish.row);
  model.particle.setPositionXY(goal.x, goal.y);
  model.step(MazeGameConstants.FIXED_DT);

  expect(pdom).toHaveBeenCalledTimes(5);
  expect(speech).toHaveBeenCalledTimes(5);
  const utterances = speech.mock.calls.map(([content]) => content);
  expect(new Set(utterances).size).toBe(4);
  expect(utterances[2]).toBe(utterances[3]);
  for (const utterance of utterances) {
    expect.assert(utterance instanceof Utterance);
    expect(utterance.voicingCanAnnounceProperties).toEqual(node.voicingUtterance!.voicingCanAnnounceProperties);
  }
  expect(Utterance.alertableToText(utterances[1]!)).toContain(
    StringManager.getInstance().getControlModeStrings().velocityStringProperty.value,
  );
  expect(Utterance.alertableToText(utterances[2]!)).toBe(strings.collisionAlertStringProperty.value);
  expect(Utterance.alertableToText(utterances[4]!)).toBe(strings.levelCompleteAlertStringProperty.value);

  describer.dispose();
  node.dispose();
  model.dispose();
});
