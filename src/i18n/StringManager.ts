/**
 * StringManager.ts
 *
 * Centralizes all localized string access for the simulation.
 *
 * Strings are loaded from JSON files per locale and wrapped in reactive
 * Property objects by SceneryStack. When the user switches language in the
 * Preferences dialog, all StringProperties update automatically.
 *
 * ── How to add a locale ───────────────────────────────────────────────────────
 * 1. Create src/i18n/strings_XX.json with the same keys as strings_en.json
 * 2. Import it below and add `XX: stringsXX` to the locale map
 * 3. Add "XX" to `availableLocales` in src/init.ts
 *
 * ── How to add a string ───────────────────────────────────────────────────────
 * 1. Add the key + English value to strings_en.json
 * 2. Add the same key + translated value to ALL other locale files
 *    (TypeScript will show an error here if any locale is missing a key)
 * 3. Expose the new StringProperty via a new getter method below
 *
 * ── JSON and getter layout (fleet standard, see Baton CONVENTIONS.md §4) ──────
 * Top-level keys, in order: "title", "screens", domain groups, "a11y", "preferences".
 * Accessibility text is nested per screen: "a11y.<screenKey>" matches "screens.<screenKey>";
 * text shared by several screens goes in "a11y.common".
 * Getters: getTitleStringProperty, getScreenNames, getA11yStrings (whole a11y tree),
 * get<Screen>A11yStrings (one screen), getPreferences, and get<Group>Strings for every
 * other top-level group. Fill {{placeholders}} with PatternStringProperty or
 * StringUtils.fillIn, never String.replace.
 */

import type { ReadOnlyProperty, TReadOnlyProperty } from "scenerystack/axon";
import { LocalizedString } from "scenerystack/chipper";
import stringsEn from "./strings_en.json";
import stringsEs from "./strings_es.json";
import stringsFr from "./strings_fr.json";

// ── Compile-time key-parity check ─────────────────────────────────────────────
// English is the canonical shape; every other locale must match it exactly.
// TypeScript errors here if any locale file is missing (or adds) a key relative to
// English. Add one `satisfies` line per new locale so the check stays exhaustive.
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsFr satisfies typeof stringsEn);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEn satisfies typeof stringsFr);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEs satisfies typeof stringsEn);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEn satisfies typeof stringsEs);

const stringProperties = LocalizedString.getNestedStringProperties({
  en: stringsEn,
  fr: stringsFr,
  es: stringsEs,
});

export type ControlModeStrings = {
  readonly titleStringProperty: TReadOnlyProperty<string>;
  readonly positionStringProperty: TReadOnlyProperty<string>;
  readonly velocityStringProperty: TReadOnlyProperty<string>;
  readonly accelerationStringProperty: TReadOnlyProperty<string>;
  readonly positionShortStringProperty: TReadOnlyProperty<string>;
  readonly velocityShortStringProperty: TReadOnlyProperty<string>;
  readonly accelerationShortStringProperty: TReadOnlyProperty<string>;
};

export type LevelStrings = {
  readonly titleStringProperty: TReadOnlyProperty<string>;
  readonly practiceStringProperty: TReadOnlyProperty<string>;
  readonly level1StringProperty: TReadOnlyProperty<string>;
  readonly level2StringProperty: TReadOnlyProperty<string>;
  readonly certainDeathStringProperty: TReadOnlyProperty<string>;
};

export type HudStrings = {
  readonly collisionMultiplierStringProperty: TReadOnlyProperty<string>;
  readonly wonStringProperty: TReadOnlyProperty<string>;
  readonly resetLevelStringProperty: TReadOnlyProperty<string>;
  readonly collisionWarningStringProperty: TReadOnlyProperty<string>;
  readonly nextLevelStringProperty: TReadOnlyProperty<string>;
  readonly resetAllStringProperty: TReadOnlyProperty<string>;
};

export type PreferencesStrings = {
  readonly particleTraceStringProperty: TReadOnlyProperty<string>;
  readonly particleTraceDescriptionStringProperty: TReadOnlyProperty<string>;
};

export type InfoStrings = {
  readonly titleStringProperty: TReadOnlyProperty<string>;
  readonly introductionStringProperty: TReadOnlyProperty<string>;
  readonly practiceDescriptionStringProperty: TReadOnlyProperty<string>;
  readonly level1DescriptionStringProperty: TReadOnlyProperty<string>;
  readonly level2DescriptionStringProperty: TReadOnlyProperty<string>;
  readonly certainDeathDescriptionStringProperty: TReadOnlyProperty<string>;
};

export type KeyboardHelpStrings = {
  readonly particleStringProperty: TReadOnlyProperty<string>;
  readonly controlParticleStringProperty: TReadOnlyProperty<string>;
  readonly controlParticleDescriptionStringProperty: TReadOnlyProperty<string>;
  readonly stopMotionStringProperty: TReadOnlyProperty<string>;
  readonly stopMotionDescriptionStringProperty: TReadOnlyProperty<string>;
};

type A11yScreenSummaryStrings = {
  readonly playAreaStringProperty: TReadOnlyProperty<string>;
  readonly controlAreaStringProperty: TReadOnlyProperty<string>;
  readonly interactionHintStringProperty: TReadOnlyProperty<string>;
  readonly currentLevelPatternStringProperty: TReadOnlyProperty<string>;
  readonly currentModePatternStringProperty: TReadOnlyProperty<string>;
  readonly collisionCountPatternStringProperty: TReadOnlyProperty<string>;
  readonly positionPatternStringProperty: TReadOnlyProperty<string>;
  readonly velocityPatternStringProperty: TReadOnlyProperty<string>;
  readonly goalPatternStringProperty: TReadOnlyProperty<string>;
  readonly leftPatternStringProperty: TReadOnlyProperty<string>;
  readonly rightPatternStringProperty: TReadOnlyProperty<string>;
  readonly upPatternStringProperty: TReadOnlyProperty<string>;
  readonly downPatternStringProperty: TReadOnlyProperty<string>;
  readonly freeSpacePatternStringProperty: TReadOnlyProperty<string>;
  readonly wonStatusStringProperty: TReadOnlyProperty<string>;
};

export type MazeGameA11yStrings = {
  readonly controlModeGroupStringProperty: TReadOnlyProperty<string>;
  readonly controlPadStringProperty: TReadOnlyProperty<string>;
  readonly controlPadHelpPositionStringProperty: TReadOnlyProperty<string>;
  readonly controlPadHelpVelocityStringProperty: TReadOnlyProperty<string>;
  readonly controlPadHelpAccelerationStringProperty: TReadOnlyProperty<string>;
  readonly particleStringProperty: TReadOnlyProperty<string>;
  readonly particleHelpPositionStringProperty: TReadOnlyProperty<string>;
  readonly particleHelpVelocityStringProperty: TReadOnlyProperty<string>;
  readonly particleHelpAccelerationStringProperty: TReadOnlyProperty<string>;
  readonly timeDisplayPatternStringProperty: TReadOnlyProperty<string>;
  readonly collisionsDisplayPatternStringProperty: TReadOnlyProperty<string>;
  readonly hudPanelStringProperty: TReadOnlyProperty<string>;
  readonly levelCompleteStringProperty: TReadOnlyProperty<string>;
  readonly collisionAlertStringProperty: TReadOnlyProperty<string>;
  readonly levelCompleteAlertStringProperty: TReadOnlyProperty<string>;
  readonly levelResetAlertStringProperty: TReadOnlyProperty<string>;
  readonly levelChangedPatternStringProperty: TReadOnlyProperty<string>;
  readonly controlModeChangedPatternStringProperty: TReadOnlyProperty<string>;
  readonly levelSelectorHelpStringProperty: TReadOnlyProperty<string>;
  readonly positionModeHelpStringProperty: TReadOnlyProperty<string>;
  readonly velocityModeHelpStringProperty: TReadOnlyProperty<string>;
  readonly accelerationModeHelpStringProperty: TReadOnlyProperty<string>;
  readonly screenSummary: A11yScreenSummaryStrings;
};

/** Explicit `a11y` tree exposed by {@link StringManager.getA11yStrings}: one group per screen. */
export type A11yStrings = {
  readonly mazeGame: MazeGameA11yStrings;
};

export class StringManager {
  private static instance: StringManager | null = null;

  private constructor() {
    // Private — obtain via getInstance()
  }

  public static getInstance(): StringManager {
    if (StringManager.instance === null) {
      StringManager.instance = new StringManager();
    }
    return StringManager.instance;
  }

  public getTitleStringProperty(): ReadOnlyProperty<string> {
    return stringProperties.titleStringProperty;
  }

  public getScreenNames(): { readonly mazeGameStringProperty: ReadOnlyProperty<string> } {
    return {
      mazeGameStringProperty: stringProperties.screens.mazeGameStringProperty,
    };
  }

  public getControlModeStrings(): ControlModeStrings {
    return stringProperties.controlMode;
  }

  public getLevelStrings(): LevelStrings {
    return stringProperties.levels;
  }

  public getHudStrings(): HudStrings {
    return stringProperties.hud;
  }

  public getInfoStrings(): InfoStrings {
    return stringProperties.info;
  }

  public getKeyboardHelpStrings(): KeyboardHelpStrings {
    return stringProperties.keyboardHelp;
  }

  /** The whole reactive `a11y` tree, one group per screen key. */
  public getA11yStrings(): A11yStrings {
    return stringProperties.a11y;
  }

  /** The Maze Game screen's `a11y.mazeGame` group. */
  public getMazeGameA11yStrings(): MazeGameA11yStrings {
    return stringProperties.a11y.mazeGame;
  }

  public getPreferences(): PreferencesStrings {
    return stringProperties.preferences;
  }
}
