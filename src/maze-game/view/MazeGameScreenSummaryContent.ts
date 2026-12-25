/**
 * MazeGameScreenSummaryContent.ts
 *
 * Accessible screen summary at the top of the PDOM: play area overview,
 * control area overview, current game details, and interaction hints.
 */

import { DerivedStringProperty, PatternStringProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { toFixed, type Vector2 } from "scenerystack/dot";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { StringManager } from "../../i18n/StringManager.js";
import {
  createControlModeNameStringProperty,
  createLevelNameStringProperty,
} from "../a11y/createA11yDerivedProperties.js";
import type { MazeGameModel } from "../model/MazeGameModel.js";

const DECIMAL_PLACES = 1;
const formatNumber = (value: number): string => toFixed(value, DECIMAL_PLACES);

/** Live "x …, y …" text for a vector Property. */
const createVectorStringProperty = (
  patternProperty: TReadOnlyProperty<string>,
  vectorProperty: TReadOnlyProperty<Vector2>,
) =>
  new DerivedStringProperty(
    [patternProperty, vectorProperty],
    (pattern, vector): string => StringUtils.fillIn(pattern, { x: formatNumber(vector.x), y: formatNumber(vector.y) }),
    { phetioFeatured: false },
  );

export class MazeGameScreenSummaryContent extends ScreenSummaryContent {
  private readonly derivedProperties: Array<{ dispose(): void }> = [];

  public constructor(model: MazeGameModel) {
    const a11yStrings = StringManager.getInstance().getMazeGameA11yStrings();
    const summaryStrings = a11yStrings.screenSummary;
    const derivedProperties: Array<{ dispose(): void }> = [];

    const levelNameStringProperty = createLevelNameStringProperty(model);
    const controlModeNameStringProperty = createControlModeNameStringProperty(model);
    derivedProperties.push(levelNameStringProperty, controlModeNameStringProperty);

    const currentLevelPatternStringProperty = new PatternStringProperty(
      summaryStrings.currentLevelPatternStringProperty,
      {
        level: levelNameStringProperty,
      },
    );
    const currentModePatternStringProperty = new PatternStringProperty(
      summaryStrings.currentModePatternStringProperty,
      {
        mode: controlModeNameStringProperty,
      },
    );
    const collisionCountPatternStringProperty = new PatternStringProperty(
      summaryStrings.collisionCountPatternStringProperty,
      { value: model.collisionsProperty },
    );
    derivedProperties.push(
      currentLevelPatternStringProperty,
      currentModePatternStringProperty,
      collisionCountPatternStringProperty,
    );

    const positionStringProperty = createVectorStringProperty(
      summaryStrings.positionPatternStringProperty,
      model.particle.positionProperty,
    );
    const velocityStringProperty = createVectorStringProperty(
      summaryStrings.velocityPatternStringProperty,
      model.particle.velocityProperty,
    );
    const goalStringProperty = new DerivedStringProperty(
      [
        model.particle.positionProperty,
        model.levelProperty,
        summaryStrings.goalPatternStringProperty,
        summaryStrings.leftPatternStringProperty,
        summaryStrings.rightPatternStringProperty,
        summaryStrings.upPatternStringProperty,
        summaryStrings.downPatternStringProperty,
      ],
      (position, level, pattern, left, right, up, down): string => {
        const finish = level.finishPosition();
        const goal = level.tileCenter(finish.col, finish.row);
        const dx = goal.x - position.x;
        const dy = goal.y - position.y;
        return StringUtils.fillIn(pattern, {
          horizontal: StringUtils.fillIn(dx < 0 ? left : right, { distance: formatNumber(Math.abs(dx)) }),
          vertical: StringUtils.fillIn(dy < 0 ? up : down, { distance: formatNumber(Math.abs(dy)) }),
        });
      },
      { phetioFeatured: false },
    );
    const freeSpaceStringProperty = new DerivedStringProperty(
      [
        model.particle.positionProperty,
        model.levelProperty,
        summaryStrings.freeSpacePatternStringProperty,
        summaryStrings.leftPatternStringProperty,
        summaryStrings.rightPatternStringProperty,
        summaryStrings.upPatternStringProperty,
        summaryStrings.downPatternStringProperty,
      ],
      ({ x, y }, level, pattern, left, right, up, down): string => {
        const fillDistance = (direction: string, dirX: -1 | 0 | 1, dirY: -1 | 0 | 1): string =>
          StringUtils.fillIn(direction, {
            distance: formatNumber(level.freeDistance(x, y, model.particle.radius, dirX, dirY)),
          });
        return StringUtils.fillIn(pattern, {
          left: fillDistance(left, -1, 0),
          right: fillDistance(right, 1, 0),
          up: fillDistance(up, 0, -1),
          down: fillDistance(down, 0, 1),
        });
      },
      { phetioFeatured: false },
    );
    derivedProperties.push(positionStringProperty, velocityStringProperty, goalStringProperty, freeSpaceStringProperty);

    const wonStatusStringProperty = new DerivedStringProperty(
      [model.wonProperty, summaryStrings.wonStatusStringProperty],
      (won, wonStatus): string => (won ? wonStatus : ""),
      { phetioFeatured: false },
    );
    derivedProperties.push(wonStatusStringProperty);

    super({
      playAreaContent: summaryStrings.playAreaStringProperty,
      controlAreaContent: summaryStrings.controlAreaStringProperty,
      currentDetailsContent: [
        currentLevelPatternStringProperty,
        currentModePatternStringProperty,
        collisionCountPatternStringProperty,
        positionStringProperty,
        velocityStringProperty,
        goalStringProperty,
        freeSpaceStringProperty,
        wonStatusStringProperty,
      ],
      interactionHintContent: summaryStrings.interactionHintStringProperty,
    });

    this.derivedProperties.push(...derivedProperties);
  }

  public override dispose(): void {
    for (const derivedProperty of this.derivedProperties) {
      derivedProperty.dispose();
    }
    super.dispose();
  }
}
