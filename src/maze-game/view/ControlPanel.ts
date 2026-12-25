/**
 * ControlPanel.ts
 *
 * A control panel with three tabs (Position / Velocity / Acceleration) and a
 * square drag-pad. Dragging anywhere inside the pad updates whichever
 * kinematic Property the active mode targets, and the arrow visualizes the
 * current state of that Property when the user isn't dragging. In Velocity and
 * Acceleration modes the knob jumps to the pointer. In Position mode it keeps
 * its offset from the pointer, so that a press never throws the particle.
 *
 * Mirrors the pixi MazeGame ParticleControlView; structurally inspired by the
 * LadyBug RemoteControlPanel.
 */

import { Multilink, Property } from "scenerystack/axon";
import { Bounds2, clamp, Vector2 } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { optionize } from "scenerystack/phet-core";
import type { OneKeyStroke, ProfileColorProperty, SceneryEvent } from "scenerystack/scenery";
import {
  Circle,
  DragListener,
  KeyboardListener,
  Node,
  Rectangle,
  Text,
  VBox,
  Voicing,
  VoicingNode,
} from "scenerystack/scenery";
import { ArrowNode, PhetFont } from "scenerystack/scenery-phet";
import { Panel, type PanelOptions, RectangularRadioButtonGroup } from "scenerystack/sun";
import { Tandem } from "scenerystack/tandem";
import MazeGameLayoutConstants from "../../common/MazeGameLayoutConstants.js";
import { StringManager } from "../../i18n/StringManager.js";
import MazeGameColors from "../../MazeGameColors.js";
import MazeGameConstants from "../../MazeGameConstants.js";
import { createModeDependentHelpTextProperty } from "../a11y/createA11yDerivedProperties.js";
import { createMazeGameKeyboardFire } from "../keyboard/applyMazeGameKeyboardInput.js";
import MazeGameHotkeyData from "../keyboard/MazeGameHotkeyData.js";
import { ControlMode } from "../model/ControlMode.js";
import type { MazeGameModel } from "../model/MazeGameModel.js";

const AREA = MazeGameConstants.REMOTE_PAD_SIZE;
const HALF = AREA / 2;

const COLOR_BY_MODE: Record<ControlMode, ProfileColorProperty> = {
  [ControlMode.POSITION]: MazeGameColors.positionVectorProperty,
  [ControlMode.VELOCITY]: MazeGameColors.velocityVectorProperty,
  [ControlMode.ACCELERATION]: MazeGameColors.accelerationVectorProperty,
};

type ControlPanelSelfOptions = {
  tandem?: Tandem;
};

type ControlPanelOptions = ControlPanelSelfOptions & PanelOptions;

export class ControlPanel extends Panel {
  private readonly contentRef: VBox;
  private readonly padRef: VoicingNode;
  private readonly padSurfaceRef: Node;
  private readonly padDragListener: DragListener;
  private readonly padKeyboardListener: KeyboardListener<OneKeyStroke[]>;
  private readonly reflectMultilink: ReturnType<typeof Multilink.multilink>;
  private readonly controlModeBridgeProperty: Property<ControlMode>;
  private readonly arrowRef: ArrowNode;
  private readonly knobRef: Circle;
  private readonly derivedProperties: Array<{ dispose(): void }> = [];

  private readonly recolorForMode = (mode: ControlMode): void => {
    const color = COLOR_BY_MODE[mode];
    this.arrowRef.fill = color;
    this.knobRef.fill = color;
  };

  public constructor(model: MazeGameModel, providedOptions?: ControlPanelOptions) {
    const stringManager = StringManager.getInstance();
    const strings = stringManager.getControlModeStrings();
    const a11yStrings = stringManager.getMazeGameA11yStrings();

    const options = optionize<ControlPanelOptions, ControlPanelSelfOptions, PanelOptions>()(
      {
        tandem: Tandem.OPT_OUT,
        fill: MazeGameColors.panelFillProperty,
        stroke: MazeGameColors.panelStrokeProperty,
        cornerRadius: MazeGameConstants.PANEL_CORNER_RADIUS,
        xMargin: MazeGameConstants.PANEL_X_MARGIN,
        yMargin: MazeGameConstants.PANEL_Y_MARGIN,
        accessibleHeading: strings.titleStringProperty,
      },
      providedOptions,
    );

    const { tandem, ...panelOptions } = options;

    const controlModeBridgeProperty = new Property<ControlMode>(model.controlModeProperty.value);

    const titleFont = new PhetFont({
      size: MazeGameLayoutConstants.CONTROL_PANEL_TITLE_FONT_SIZE,
      weight: MazeGameLayoutConstants.FONT_WEIGHT_BOLD,
    });
    const tabFont = new PhetFont(MazeGameLayoutConstants.CONTROL_PANEL_TAB_FONT_SIZE);

    const header = new Text(strings.titleStringProperty, {
      font: titleFont,
      fill: MazeGameColors.foregroundColorProperty,
    });

    const tabs = new RectangularRadioButtonGroup<ControlMode>(
      controlModeBridgeProperty,
      [
        {
          value: ControlMode.POSITION,
          createNode: (): Text =>
            new Text(strings.positionShortStringProperty, {
              font: tabFont,
              fill: COLOR_BY_MODE[ControlMode.POSITION],
            }),
          options: {
            accessibleName: strings.positionStringProperty,
            accessibleHelpText: a11yStrings.positionModeHelpStringProperty,
          },
        },
        {
          value: ControlMode.VELOCITY,
          createNode: (): Text =>
            new Text(strings.velocityShortStringProperty, {
              font: tabFont,
              fill: COLOR_BY_MODE[ControlMode.VELOCITY],
            }),
          options: {
            accessibleName: strings.velocityStringProperty,
            accessibleHelpText: a11yStrings.velocityModeHelpStringProperty,
          },
        },
        {
          value: ControlMode.ACCELERATION,
          createNode: (): Text =>
            new Text(strings.accelerationShortStringProperty, {
              font: tabFont,
              fill: COLOR_BY_MODE[ControlMode.ACCELERATION],
            }),
          options: {
            accessibleName: strings.accelerationStringProperty,
            accessibleHelpText: a11yStrings.accelerationModeHelpStringProperty,
          },
        },
      ],
      {
        orientation: "horizontal",
        spacing: MazeGameLayoutConstants.CONTROL_PANEL_TAB_SPACING,
        accessibleName: a11yStrings.controlModeGroupStringProperty,
        tandem,
        radioButtonOptions: { baseColor: MazeGameColors.tabButtonFillProperty },
      },
    );
    const padBackground = new Rectangle(-HALF, -HALF, AREA, AREA, {
      fill: MazeGameColors.padFillProperty,
      stroke: MazeGameColors.panelStrokeProperty,
      cornerRadius: MazeGameLayoutConstants.CONTROL_PANEL_PAD_CORNER_RADIUS,
    });
    const arrow = new ArrowNode(0, 0, 0, 0, {
      headWidth: MazeGameLayoutConstants.PAD_ARROW_HEAD_WIDTH,
      headHeight: MazeGameLayoutConstants.PAD_ARROW_HEAD_HEIGHT,
      tailWidth: MazeGameLayoutConstants.PAD_ARROW_TAIL_WIDTH,
      stroke: null,
    });
    const knob = new Circle(MazeGameLayoutConstants.CONTROL_PANEL_KNOB_RADIUS, {
      stroke: MazeGameColors.knobStrokeProperty,
    });
    const padLayer = new Node({
      clipArea: Shape.bounds(new Bounds2(-HALF, -HALF, HALF, HALF)),
      children: [arrow, knob],
    });
    const padSurface = new Node({
      children: [padBackground, padLayer],
      cursor: "pointer",
    });

    const controlPadHelpTextProperty = createModeDependentHelpTextProperty(
      model.controlModeProperty,
      a11yStrings.controlPadHelpPositionStringProperty,
      a11yStrings.controlPadHelpVelocityStringProperty,
      a11yStrings.controlPadHelpAccelerationStringProperty,
    );

    const pad = new VoicingNode({
      children: [padSurface],
      accessibleNameBehavior: Voicing.BASIC_ACCESSIBLE_NAME_BEHAVIOR,
      accessibleName: a11yStrings.controlPadStringProperty,
      accessibleHelpText: controlPadHelpTextProperty,
      voicingHintResponse: controlPadHelpTextProperty,
      focusable: true,
      tagName: "div",
      ariaRole: "application",
      // The application role takes no name from its content.
      ariaLabel: a11yStrings.controlPadStringProperty,
    });

    const content = new VBox({
      spacing: MazeGameLayoutConstants.CONTROL_PANEL_VBOX_SPACING,
      children: [header, tabs, pad],
    });

    super(content, panelOptions);

    this.derivedProperties.push(controlPadHelpTextProperty);

    this.padKeyboardListener = new KeyboardListener({
      keys: [...MazeGameHotkeyData.KEYBOARD_KEYS],
      fireOnHold: true,
      fire: createMazeGameKeyboardFire(model),
    });
    pad.addInputListener(this.padKeyboardListener);

    this.contentRef = content;
    this.padRef = pad;
    this.padSurfaceRef = padSurface;
    this.arrowRef = arrow;
    this.knobRef = knob;
    this.controlModeBridgeProperty = controlModeBridgeProperty;

    model.controlModeProperty.link(
      (mode): void => {
        if (controlModeBridgeProperty.value !== mode) {
          controlModeBridgeProperty.value = mode;
        }
      },
      { disposer: this },
    );

    controlModeBridgeProperty.link(
      (mode): void => {
        if (model.controlModeProperty.value !== mode) {
          model.setControlMode(mode);
        }
      },
      { disposer: this },
    );

    let isDragging = false;
    let grabOffset = Vector2.ZERO;

    const setTip = (tip: Vector2): void => {
      arrow.setTailAndTip(0, 0, tip.x, tip.y);
      knob.center = tip;
    };

    const LEVEL_W = MazeGameConstants.LEVEL_MODEL_WIDTH;
    const LEVEL_H = MazeGameConstants.LEVEL_MODEL_HEIGHT;

    const tipFromModel = (): Vector2 => {
      const mode = model.controlModeProperty.value;
      const particle = model.particle;
      let tip: Vector2;
      if (mode === ControlMode.POSITION) {
        tip = new Vector2((particle.position.x / (LEVEL_W / 2)) * HALF, (particle.position.y / (LEVEL_H / 2)) * HALF);
      } else if (mode === ControlMode.VELOCITY) {
        tip = new Vector2(
          (particle.velocity.x / MazeGameConstants.VELOCITY_SCALE) * HALF,
          (particle.velocity.y / MazeGameConstants.VELOCITY_SCALE) * HALF,
        );
      } else {
        tip = new Vector2(
          (particle.acceleration.x / MazeGameConstants.ACCELERATION_SCALE) * HALF,
          (particle.acceleration.y / MazeGameConstants.ACCELERATION_SCALE) * HALF,
        );
      }
      return new Vector2(clamp(tip.x, -HALF, HALF), clamp(tip.y, -HALF, HALF));
    };

    const applyTipToModel = (tip: Vector2): void => {
      if (model.wonProperty.value) {
        return;
      }
      const mode = model.controlModeProperty.value;
      const particle = model.particle;
      if (mode === ControlMode.POSITION) {
        particle.setPositionXY((tip.x / HALF) * (LEVEL_W / 2), (tip.y / HALF) * (LEVEL_H / 2));
      } else if (mode === ControlMode.VELOCITY) {
        particle.setVelocityXY(
          (tip.x / HALF) * MazeGameConstants.VELOCITY_SCALE,
          (tip.y / HALF) * MazeGameConstants.VELOCITY_SCALE,
        );
      } else {
        particle.setAccelerationXY(
          (tip.x / HALF) * MazeGameConstants.ACCELERATION_SCALE,
          (tip.y / HALF) * MazeGameConstants.ACCELERATION_SCALE,
        );
      }
    };

    const reflect = (): void => {
      if (isDragging) {
        return;
      }
      setTip(tipFromModel());
    };

    const dragToPointer = (event: SceneryEvent): void => {
      if (model.wonProperty.value) {
        return;
      }
      const local = padLayer.globalToLocalPoint(event.pointer.point).plus(grabOffset);
      const tip = new Vector2(clamp(local.x, -HALF, HALF), clamp(local.y, -HALF, HALF));
      setTip(tip);
      applyTipToModel(tip);
    };

    // The virtual joystick is pointer-only. Arrows/WASD already drive the particle through
    // MazeGameHotkeyData.MOVE_PARTICLE (a global hotkey documented in the keyboard help), so a
    // RichDragListener here would bind the arrow keys a second time and both handlers would fire.
    this.padDragListener = new DragListener({
      start: (event): void => {
        if (model.wonProperty.value) {
          return;
        }
        isDragging = true;
        grabOffset =
          model.controlModeProperty.value === ControlMode.POSITION
            ? knob.center.minus(padLayer.globalToLocalPoint(event.pointer.point))
            : Vector2.ZERO;
        // A press alone produces no drag event.
        dragToPointer(event);
      },
      drag: dragToPointer,
      end: (): void => {
        isDragging = false;
      },
    });
    padSurface.addInputListener(this.padDragListener);

    model.controlModeProperty.link(this.recolorForMode, { disposer: this });

    this.reflectMultilink = Multilink.multilink(
      [
        model.particle.positionProperty,
        model.particle.velocityProperty,
        model.particle.accelerationProperty,
        model.controlModeProperty,
      ],
      reflect,
    );
  }

  /** Move keyboard focus to the control pad. */
  public focusPad(): void {
    this.padRef.focus();
  }

  public override dispose(): void {
    this.reflectMultilink.dispose();
    this.padSurfaceRef.removeInputListener(this.padDragListener);
    this.padDragListener.dispose();
    this.padRef.removeInputListener(this.padKeyboardListener);
    this.padKeyboardListener.dispose();
    super.dispose();
    this.contentRef.disposeSubtree();
    for (const derivedProperty of this.derivedProperties) {
      derivedProperty.dispose();
    }
    this.controlModeBridgeProperty.dispose();
  }
}
