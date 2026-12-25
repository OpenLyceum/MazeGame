/**
 * applyMazeGameKeyboardInput.ts
 *
 * Shared keyboard input logic for the global listener and the focused control pad.
 */

import { getPDOMFocusedNode, type KeyboardListener, type OneKeyStroke } from "scenerystack/scenery";

import MazeGameConstants from "../../MazeGameConstants.js";
import { ControlMode } from "../model/ControlMode.js";
import type { MazeGameModel } from "../model/MazeGameModel.js";

type AxisKey = keyof typeof MazeGameConstants.KEYBOARD_AXIS_BY_KEY;

function isAxisKey(key: string): key is AxisKey {
  return key in MazeGameConstants.KEYBOARD_AXIS_BY_KEY;
}

function axisForKey(key: string): readonly [number, number] | null {
  if (!isAxisKey(key)) {
    return null;
  }
  return MazeGameConstants.KEYBOARD_AXIS_BY_KEY[key];
}

/**
 * Whether the focused control handles this key itself: radio buttons and other
 * inputs take the arrow keys and Space, buttons take Space.
 */
function isKeyUsedByFocusedControl(key: string): boolean {
  const tagName = getPDOMFocusedNode()?.tagName?.toLowerCase();
  if (tagName === "input" || tagName === "select") {
    return key === MazeGameConstants.KEYBOARD_STOP_KEY || key.startsWith("arrow");
  }
  return tagName === "button" && key === MazeGameConstants.KEYBOARD_STOP_KEY;
}

/**
 * Creates the `fire` callback for a KeyboardListener that drives the particle.
 *
 * SceneryStack fires once per held key and passes only that key, so the direction
 * comes from all the keys the listener reports as held, applied once per DOM event.
 */
export const createMazeGameKeyboardFire = (
  model: MazeGameModel,
): ((event: KeyboardEvent | null, keysPressed: string, listener: KeyboardListener<OneKeyStroke[]>) => void) => {
  let lastEvent: KeyboardEvent | null = null;

  return (event, _keysPressed, listener): void => {
    if (event !== null && event === lastEvent) {
      return;
    }
    lastEvent = event;
    applyMazeGameKeyboardInput(
      model,
      listener.pressedKeyStringPropertiesProperty.value
        .map((keyProperty) => keyProperty.value)
        .filter((key) => !isKeyUsedByFocusedControl(key)),
    );
  };
};

/** Apply the held keys, listed in the order they were pressed. */
const applyMazeGameKeyboardInput = (model: MazeGameModel, activeKeys: readonly string[]): void => {
  if (model.wonProperty.value) {
    return;
  }

  const mode = model.controlModeProperty.value;

  if (activeKeys.includes(MazeGameConstants.KEYBOARD_STOP_KEY)) {
    if (mode === ControlMode.VELOCITY) {
      model.particle.setVelocityXY(0, 0);
    } else if (mode === ControlMode.ACCELERATION) {
      model.particle.setAccelerationXY(0, 0);
    }
    return;
  }

  // On each axis the most recently pressed key wins.
  let dx = 0;
  let dy = 0;
  for (const key of activeKeys) {
    const axis = axisForKey(key);
    if (axis) {
      dx = axis[0] || dx;
      dy = axis[1] || dy;
    }
  }
  if (dx === 0 && dy === 0) {
    return;
  }

  // Normalise to unit vector so a diagonal (two keys held) produces the same
  // magnitude as a cardinal direction — without this, diagonal movement is √2
  // times faster than intended.
  const len = Math.sqrt(dx * dx + dy * dy);
  dx /= len;
  dy /= len;

  if (mode === ControlMode.POSITION) {
    const step = MazeGameConstants.KEYBOARD_POSITION_STEP;
    const p = model.particle.position;
    const halfW = MazeGameConstants.LEVEL_MODEL_WIDTH / 2;
    const halfH = MazeGameConstants.LEVEL_MODEL_HEIGHT / 2;
    model.particle.setPositionXY(
      Math.max(-halfW, Math.min(halfW, p.x + dx * step)),
      Math.max(-halfH, Math.min(halfH, p.y + dy * step)),
    );
  } else if (mode === ControlMode.VELOCITY) {
    const m = MazeGameConstants.KEYBOARD_VELOCITY_MAGNITUDE;
    model.particle.setVelocityXY(dx * m, dy * m);
  } else {
    const m = MazeGameConstants.KEYBOARD_ACCELERATION_MAGNITUDE;
    model.particle.setAccelerationXY(dx * m, dy * m);
  }
};
