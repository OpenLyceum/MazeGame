/**
 * MazeGameDescriber.ts
 *
 * Announces dynamic game events (collisions, win, level/mode changes) through
 * PDOM alerts and Voicing context responses. Provides haptic
 * feedback on wall collisions when the Web Vibration API is available.
 */

import { Disposable, PatternStringProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { Voicing, type VoicingNode } from "scenerystack/scenery";
import { Utterance } from "scenerystack/utterance-queue";
import { StringManager } from "../../i18n/StringManager.js";
import MazeGameConstants from "../../MazeGameConstants.js";
import type { MazeGameModel } from "../model/MazeGameModel.js";
import { createControlModeNameStringProperty, createLevelNameStringProperty } from "./createA11yDerivedProperties.js";

const vibrateOnCollision = (): void => {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(MazeGameConstants.COLLISION_VIBRATION_MS);
  }
};

export class MazeGameDescriber extends Disposable {
  public constructor(model: MazeGameModel, descriptionAlertNode: VoicingNode) {
    super();

    const a11yStrings = StringManager.getInstance().getMazeGameA11yStrings();

    const levelNameStringProperty = createLevelNameStringProperty(model);
    const controlModeNameStringProperty = createControlModeNameStringProperty(model);
    this.addDisposable(levelNameStringProperty, controlModeNameStringProperty);

    const levelChangedAlertProperty = new PatternStringProperty(a11yStrings.levelChangedPatternStringProperty, {
      level: levelNameStringProperty,
    });
    const controlModeChangedAlertProperty = new PatternStringProperty(
      a11yStrings.controlModeChangedPatternStringProperty,
      { mode: controlModeNameStringProperty },
    );
    this.addDisposable(levelChangedAlertProperty, controlModeChangedAlertProperty);

    const createAnnouncement = (contextResponse: TReadOnlyProperty<string>): (() => void) => {
      // Voicing overwrites its utterance's alert with the filtered response. Keep the PDOM alert independent.
      const descriptionUtterance = new Utterance({ alert: contextResponse });
      const utterance = new Utterance();
      Voicing.registerUtteranceToVoicingNode(utterance, descriptionAlertNode);
      this.addDisposable(descriptionUtterance, utterance);

      return (): void => {
        descriptionAlertNode.addAccessibleResponse(descriptionUtterance);
        descriptionAlertNode.voicingSpeakContextResponse({ contextResponse, utterance });
      };
    };

    const announceCollision = createAnnouncement(a11yStrings.collisionAlertStringProperty);
    const announceLevelComplete = createAnnouncement(a11yStrings.levelCompleteAlertStringProperty);

    model.collisionsProperty.link(
      (count, oldCount): void => {
        if (oldCount !== null && count > oldCount) {
          announceCollision();
          vibrateOnCollision();
        }
      },
      { disposer: this },
    );

    model.wonProperty.link(
      (won): void => {
        if (won) {
          announceLevelComplete();
        }
      },
      { disposer: this },
    );

    model.levelNameProperty.lazyLink(createAnnouncement(levelChangedAlertProperty), { disposer: this });
    model.controlModeProperty.lazyLink(createAnnouncement(controlModeChangedAlertProperty), { disposer: this });
  }
}
