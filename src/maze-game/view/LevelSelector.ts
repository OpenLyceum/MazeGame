/**
 * LevelSelector.ts
 *
 * Lets the user pick one of the four built-in mazes via a vertical radio
 * group bound to a local bridge Property synced with the model.
 */

import { Property, type TReadOnlyProperty } from "scenerystack/axon";
import { optionize } from "scenerystack/phet-core";
import { Text, VBox } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import { AquaRadioButtonGroup, Panel, type PanelOptions } from "scenerystack/sun";
import { Tandem } from "scenerystack/tandem";
import MazeGameLayoutConstants from "../../common/MazeGameLayoutConstants.js";
import { StringManager } from "../../i18n/StringManager.js";
import MazeGameColors from "../../MazeGameColors.js";
import MazeGameConstants from "../../MazeGameConstants.js";
import { LEVEL_KEYS, LevelKey } from "../model/Levels.js";
import type { MazeGameModel } from "../model/MazeGameModel.js";

const TITLE_FONT = new PhetFont({
  size: MazeGameLayoutConstants.LEVEL_SELECTOR_TITLE_FONT_SIZE,
  weight: MazeGameLayoutConstants.FONT_WEIGHT_BOLD,
});
const LABEL_FONT = new PhetFont(MazeGameLayoutConstants.LEVEL_SELECTOR_LABEL_FONT_SIZE);

type LevelSelectorSelfOptions = {
  tandem?: Tandem;
};

type LevelSelectorOptions = LevelSelectorSelfOptions & PanelOptions;

export class LevelSelector extends Panel {
  private readonly contentRef: VBox;
  private readonly levelNameBridgeProperty: Property<LevelKey>;

  public constructor(model: MazeGameModel, providedOptions?: LevelSelectorOptions) {
    const strings = StringManager.getInstance().getLevelStrings();

    const options = optionize<LevelSelectorOptions, LevelSelectorSelfOptions, PanelOptions>()(
      {
        tandem: Tandem.OPT_OUT,
        fill: MazeGameColors.panelFillProperty,
        stroke: MazeGameColors.panelStrokeProperty,
        cornerRadius: MazeGameConstants.PANEL_CORNER_RADIUS,
        xMargin: MazeGameConstants.PANEL_X_MARGIN,
        yMargin: MazeGameConstants.PANEL_Y_MARGIN,
        align: "left",
        accessibleName: strings.titleStringProperty,
      },
      providedOptions,
    );

    const levelNameBridgeProperty = new Property<LevelKey>(model.levelNameProperty.value);

    const labelByKey: Record<LevelKey, () => Text> = {
      [LevelKey.PRACTICE]: (): Text =>
        new Text(strings.practiceStringProperty, { font: LABEL_FONT, fill: MazeGameColors.foregroundColorProperty }),
      [LevelKey.LEVEL_1]: (): Text =>
        new Text(strings.level1StringProperty, { font: LABEL_FONT, fill: MazeGameColors.foregroundColorProperty }),
      [LevelKey.LEVEL_2]: (): Text =>
        new Text(strings.level2StringProperty, { font: LABEL_FONT, fill: MazeGameColors.foregroundColorProperty }),
      [LevelKey.CERTAIN_DEATH]: (): Text =>
        new Text(strings.certainDeathStringProperty, {
          font: LABEL_FONT,
          fill: MazeGameColors.foregroundColorProperty,
        }),
    };

    const { tandem, ...panelOptions } = options;

    const levelNameByKey: Record<LevelKey, TReadOnlyProperty<string>> = {
      [LevelKey.PRACTICE]: strings.practiceStringProperty,
      [LevelKey.LEVEL_1]: strings.level1StringProperty,
      [LevelKey.LEVEL_2]: strings.level2StringProperty,
      [LevelKey.CERTAIN_DEATH]: strings.certainDeathStringProperty,
    };

    const radioGroup = new AquaRadioButtonGroup<LevelKey>(
      levelNameBridgeProperty,
      LEVEL_KEYS.map((key) => ({
        value: key,
        createNode: labelByKey[key],
        options: { accessibleName: levelNameByKey[key] },
      })),
      {
        spacing: MazeGameLayoutConstants.LEVEL_SELECTOR_RADIO_BUTTON_SPACING,
        radioButtonOptions: {
          radius: MazeGameLayoutConstants.LEVEL_SELECTOR_RADIO_BUTTON_RADIUS,
          stroke: MazeGameColors.foregroundColorProperty,
          selectedColor: MazeGameColors.levelButtonSelectedColorProperty,
          deselectedColor: MazeGameColors.levelButtonUnselectedColorProperty,
          centerColor: MazeGameColors.foregroundColorProperty,
        },
        accessibleHelpText: StringManager.getInstance().getMazeGameA11yStrings().levelSelectorHelpStringProperty,
        voicingHintResponse: StringManager.getInstance().getMazeGameA11yStrings().levelSelectorHelpStringProperty,
        tandem,
      },
    );

    const title = new Text(strings.titleStringProperty, {
      font: TITLE_FONT,
      fill: MazeGameColors.foregroundColorProperty,
    });

    const content = new VBox({
      align: "left",
      spacing: MazeGameLayoutConstants.LEVEL_SELECTOR_VBOX_SPACING,
      children: [title, radioGroup],
    });

    super(content, panelOptions);
    radioGroup.accessibleName = strings.titleStringProperty;
    radioGroup.accessibleHelpText =
      StringManager.getInstance().getMazeGameA11yStrings().levelSelectorHelpStringProperty;

    this.contentRef = content;
    this.levelNameBridgeProperty = levelNameBridgeProperty;

    model.levelNameProperty.link(
      (levelKey): void => {
        if (levelNameBridgeProperty.value !== levelKey) {
          levelNameBridgeProperty.value = levelKey;
        }
      },
      { disposer: this },
    );

    levelNameBridgeProperty.link(
      (levelKey): void => {
        if (model.levelNameProperty.value !== levelKey) {
          model.changeLevel(levelKey);
        }
      },
      { disposer: this },
    );
  }

  public override dispose(): void {
    super.dispose();
    this.contentRef.disposeSubtree();
    this.levelNameBridgeProperty.dispose();
  }
}
