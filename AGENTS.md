# AGENTS.md — Maze Game

Sim-specific context for AI assistants. General SceneryStack guidance: [OpenLyceum/.github/AGENTS.md](https://github.com/OpenLyceum/.github/blob/main/AGENTS.md).

## Project

SceneryStack port of the PhET *Maze Game*. Single screen: drive a particle through tile mazes in **Position**, **Velocity**, or **Acceleration** control modes across four fixed levels.

Physics for educators: `doc/model.md`. Architecture: `doc/implementation-notes.md`.

## Key files

| Area | Location |
|---|---|
| Screen | `src/maze-game/MazeGameScreen.ts`, `MazeGameLayoutConstants.ts` |
| Model | `model/MazeGameModel.ts`, `Level.ts`, `Levels.ts`, `Particle.ts`, `MazeGameConstants.ts`, `ControlMode.ts`, `TileType.ts` |
| View | `view/MazeGameScreenView.ts`, `ArenaNode.ts`, `ControlPanel.ts`, `LevelSelector.ts`, `HudNode.ts`, `MazeGameScreenSummaryContent.ts` |
| A11y | `a11y/MazeGameDescriber.ts`, `a11y/createA11yDerivedProperties.ts` |
| Keyboard | `applyMazeGameKeyboardInput.ts`, `MazeGameKeyboardHelpContent.ts` |
| Sound | `createSonificationProperties.ts` |
| Preferences / query | `src/preferences/MazeGamePreferencesModel.ts`, `mazeGameQueryParameters.ts` |
| Colors / strings | `MazeGameColors.ts`, `MazeGameNamespace.ts`, `src/i18n/StringManager.ts` |

## Model

`MazeGameModel implements TModel`. Owns the particle, current `Level`, active `ControlMode`, elapsed timer, collision counter, and win flag.

| Property | Type | Meaning |
|---|---|---|
| `particle.{x,y,vx,vy,ax,ay}Property` | `NumberProperty` | kinematics (via `Particle`) |
| `levelProperty` | derived `ReadOnlyProperty<Level>` | current maze grid |
| `controlModeProperty` | `ReadOnlyProperty<ControlMode>` | Position / Velocity / Acceleration |
| `timeProperty` | `ReadOnlyProperty<number>` | elapsed since leaving start tile |
| `collisionsProperty` | `ReadOnlyProperty<number>` | fresh wall contacts only |
| `wonProperty` | `ReadOnlyProperty<boolean>` | reached goal tile |
| `gameGenerationProperty` | `ReadOnlyProperty<number>` | bumps on reset/level change |

### Stepping & numerics

- **Fixed timestep accumulator** (`FIXED_DT`, `MAX_CATCHUP_STEPS`) integrates motion each slice; mode change clears incompatible kinematic state (e.g. zero velocity when switching to Position).
- Wall collisions zero velocity and acceleration; a contact lasts until the particle clears the wall by `COLLISION_RELEASE_GAP`, and counts once.
- Position-mode moves are swept along their path, so set the position through `Particle` and never bypass `positionProperty`.
- Timer starts when the particle leaves the start tile center (cached at level load).

## Accessibility

Follows the shared [OpenLyceum accessibility convention](https://github.com/OpenLyceum/Baton/blob/main/ACCESSIBILITY.md).
`MazeGameScreenView` registers `MazeGameScreenSummaryContent` (structured regions + live
current-details) via `setScreenSummaryContent`, and orders the PDOM via
`pdomPlayAreaNode`/`pdomControlAreaNode`. A11y strings live under the top-level `a11y` key in
each locale JSON, nested per screen as `a11y.mazeGame` (via `StringManager.getMazeGameA11yStrings()`; `getA11yStrings()` returns the whole tree).

Maze Game opts into Voicing. `MazeGameDescriber` uses the screen’s `ArenaNode` to announce
collisions, wins, level changes and mode changes as context responses alongside PDOM alerts.
The particle speaks control help as a hint. Never use `voicingUtteranceQueue` directly because
it bypasses the user’s response preferences and node visibility checks.

## Compliance carve-outs

- `test:query-params`: headless Playwright smoke tests for the sim's query parameters (`scripts/check-query-params.ts`).

## Testing

| Path | Purpose |
|---|---|
| `vitest.config.ts` | `happy-dom` environment, `setupFiles`, `execArgv: ["--expose-gc"]` |
| `tests/setup.ts` | Canvas / AudioContext mocks + `init({ name: "…" })` before SceneryStack imports |
| `tests/**/*.test.ts` | Model/physics unit tests — mirror `src/` under `tests/` |
| `tests/memory-leak.test.ts` | WeakRef + `forceGC` dispose regression (fleet pattern) |

Actual specs:

- `tests/maze-game/a11y/Voicing.test.ts`
- `tests/maze-game/model/Level.test.ts`
- `tests/maze-game/model/Levels.test.ts`
- `tests/maze-game/model/MazeGameModel.test.ts`
- `tests/maze-game/view/ArenaNode.test.ts`
- `tests/memory-leak.test.ts`
- `tests/browser/gameplay.spec.ts` (Playwright, run with `npx playwright test tests/browser`; not in `npm test`)

Vitest environment: `happy-dom`.

Run `npm test`. CI runs the suite when a `test` script is present.

## Commands

`npm run test:query-params` is the headless Playwright query-param smoke. The other scripts are the fleet set in `.github/AGENTS.md`.

## Development notes

Architecture and design decisions: `doc/implementation-notes.md`.
