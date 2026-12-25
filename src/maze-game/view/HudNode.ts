/**
 * HudNode.ts
 *
 * Displays elapsed time, collision count, icon action buttons (reset / next level),
 * and a collision-warning message.
 */

import { DerivedProperty, DerivedStringProperty, PatternStringProperty } from "scenerystack/axon";
import { Range } from "scenerystack/dot";
import { optionize } from "scenerystack/phet-core";
import { HBox, Text, VBox } from "scenerystack/scenery";
import { NumberDisplay, PhetFont, RestartButton, StepForwardButton } from "scenerystack/scenery-phet";
import { Panel, type PanelOptions } from "scenerystack/sun";
import { ElapsedTimeNode, GameTimer } from "scenerystack/vegas";
import MazeGameLayoutConstants from "../../common/MazeGameLayoutConstants.js";
import { StringManager } from "../../i18n/StringManager.js";
import MazeGameColors from "../../MazeGameColors.js";
import MazeGameConstants from "../../MazeGameConstants.js";
import type { MazeGameModel } from "../model/MazeGameModel.js";

type HudNodeSelfOptions = {
  interruptInput?: () => void;

  /** Moves keyboard focus somewhere useful when Next Level hides itself while focused. */
  focusAfterNextLevel?: () => void;
};

type HudNodeOptions = HudNodeSelfOptions & PanelOptions;

export class HudNode extends Panel {
  private readonly contentRef: VBox;
  private readonly derivedProperties: Array<{ dispose(): void }> = [];

  public constructor(model: MazeGameModel, providedOptions?: HudNodeOptions) {
    const stringManager = StringManager.getInstance();
    const strings = stringManager.getHudStrings();
    const a11yStrings = stringManager.getMazeGameA11yStrings();

    const options = optionize<HudNodeOptions, HudNodeSelfOptions, PanelOptions>()(
      {
        interruptInput: (): void => {
          // No-op when HudNode is constructed without a ScreenView interrupt callback.
        },
        focusAfterNextLevel: (): void => {
          // No-op when HudNode is constructed without a ScreenView.
        },
        fill: MazeGameColors.panelFillProperty,
        stroke: MazeGameColors.panelStrokeProperty,
        cornerRadius: MazeGameConstants.PANEL_CORNER_RADIUS,
        xMargin: MazeGameConstants.PANEL_X_MARGIN,
        yMargin: MazeGameConstants.HUD_PANEL_Y_MARGIN,
        align: "left",
        accessibleHeading: a11yStrings.hudPanelStringProperty,
      },
      providedOptions,
    );

    const { interruptInput, focusAfterNextLevel, ...panelOptions } = options;

    const elapsedTimeNode = new ElapsedTimeNode(model.timeProperty, {
      clockIconRadius: MazeGameLayoutConstants.HUD_CLOCK_ICON_RADIUS,
      font: new PhetFont(MazeGameLayoutConstants.HUD_VALUE_FONT_SIZE),
      textFill: MazeGameColors.foregroundColorProperty,
    });

    const collisionsDisplay = new NumberDisplay(
      model.collisionsProperty,
      new Range(0, MazeGameLayoutConstants.HUD_COLLISIONS_MAX),
      {
        decimalPlaces: 0,
        align: "right",
        backgroundFill: "rgba(0,0,0,0)",
        backgroundStroke: null,
        textOptions: {
          font: new PhetFont(MazeGameLayoutConstants.HUD_VALUE_FONT_SIZE),
          fill: MazeGameColors.foregroundColorProperty,
        },
      },
    );

    const collisionsRow = new HBox({
      spacing: MazeGameLayoutConstants.HUD_HBOX_SPACING,
      children: [
        new Text(strings.collisionMultiplierStringProperty, {
          font: new PhetFont({
            size: MazeGameLayoutConstants.HUD_COLLISION_MARKER_FONT_SIZE,
            weight: MazeGameLayoutConstants.FONT_WEIGHT_BOLD,
          }),
          fill: MazeGameColors.foregroundColorProperty,
        }),
        collisionsDisplay,
      ],
    });

    const collisionWarning = new Text(strings.collisionWarningStringProperty, {
      font: new PhetFont({
        size: MazeGameLayoutConstants.HUD_WARNING_FONT_SIZE,
        weight: MazeGameLayoutConstants.FONT_WEIGHT_BOLD,
      }),
      fill: MazeGameColors.collisionWarningColorProperty,
      maxWidth: MazeGameConstants.HUD_WARNING_MAX_WIDTH,
      visible: false,
    });
    collisionWarning.accessibleParagraph = strings.collisionWarningStringProperty;

    const resetLevelButton = new RestartButton({
      baseColor: MazeGameColors.resetLevelButtonColorProperty,
      listener: (): void => {
        interruptInput();
        model.resetLevel();
      },
      accessibleName: strings.resetLevelStringProperty,
      accessibleContextResponse: a11yStrings.levelResetAlertStringProperty,
    });

    const nextLevelButton = new StepForwardButton({
      baseColor: MazeGameColors.nextLevelButtonColorProperty,
      listener: (): void => {
        const wasFocused = nextLevelButton.focused;
        interruptInput();
        model.advanceLevel();
        if (wasFocused) {
          focusAfterNextLevel();
        }
      },
      visible: false,
      accessibleName: strings.nextLevelStringProperty,
    });

    const actionButtons = new HBox({
      spacing: MazeGameLayoutConstants.HUD_HBOX_SPACING,
      children: [resetLevelButton, nextLevelButton],
    });

    const content = new VBox({
      align: "left",
      spacing: MazeGameLayoutConstants.HUD_VBOX_SPACING,
      children: [elapsedTimeNode, collisionsRow, collisionWarning, actionButtons],
    });

    super(content, panelOptions);

    this.contentRef = content;

    // All DerivedProperties are created after super() so they push directly
    // into this.derivedProperties without needing a pre-super staging array.

    const elapsedTimeAccessibleValueProperty = new DerivedStringProperty(
      [model.timeProperty],
      (time): string => GameTimer.formatTime(time),
      { phetioFeatured: false },
    );
    this.derivedProperties.push(elapsedTimeAccessibleValueProperty);

    const elapsedTimeParagraphProperty = new PatternStringProperty(a11yStrings.timeDisplayPatternStringProperty, {
      value: elapsedTimeAccessibleValueProperty,
    });
    this.derivedProperties.push(elapsedTimeParagraphProperty);
    elapsedTimeNode.accessibleParagraph = elapsedTimeParagraphProperty;

    const collisionsParagraphProperty = new PatternStringProperty(a11yStrings.collisionsDisplayPatternStringProperty, {
      value: collisionsDisplay.accessibleValueStringProperty,
    });
    this.derivedProperties.push(collisionsParagraphProperty);
    collisionsRow.accessibleParagraph = collisionsParagraphProperty;

    const collisionWarningVisibleProperty = new DerivedProperty(
      [model.collisionsProperty, model.wonProperty],
      (c, won): boolean => c > 0 && !won,
    );
    this.derivedProperties.push(collisionWarningVisibleProperty);
    collisionWarning.visibleProperty = collisionWarningVisibleProperty;

    const nextLevelVisibleProperty = new DerivedProperty(
      [model.wonProperty, model.isLastLevelProperty],
      (won, isLastLevel): boolean => won && !isLastLevel,
    );
    this.derivedProperties.push(nextLevelVisibleProperty);
    nextLevelButton.visibleProperty = nextLevelVisibleProperty;
  }

  public override dispose(): void {
    super.dispose();
    this.contentRef.disposeSubtree();
    for (const derivedProperty of this.derivedProperties) {
      derivedProperty.dispose();
    }
  }
}
