# Maze Game — Implementation Notes

The [model](model.md) describes the movement, timing and win rules.

## Architecture

`MazeGameModel` owns the current level, mode and attempt. `Particle`
exposes read-only vector properties for position, velocity and acceleration.
`Level` translates between centered coordinates and the grids in `Levels.ts`.
The particle, control pad and sounds all use `src/MazeGameConstants.ts`.
`ArenaNode` draws the board and `ControlPanel` translates pad input into
calls to the particle setters.

## Key design decisions

- Consume at most five 1/60 s steps of backlog. Stop the loop on a win.
  The timer latches once the particle leaves the small start tolerance.
  `resetLevel` preserves the selected mode and maze. `reset` restores
  Practice and Position. Changes to `gameGenerationProperty` clear the
  trace and dismiss particle help even on a retry of the same maze.
- `collidesWithTileTypeAt` checks the center tile, then uses eight offsets
  to find candidates. It compares squared distance to the closest point
  on each tile with radius squared. Arena boundaries count separately.
- In integrated modes, bisect a newly overlapping move eight times in
  `findLastNonCollidingPoint`. Position mode skips this correction. A listener
  on the particle position samples each Position-mode move every 0.05 m, even
  when several moves fall within one step. Both paths feed `updateContact`,
  which holds the contact until the particle clears the wall by
  `COLLISION_RELEASE_GAP` and records `lastFreePosition`. The step counts a
  new contact before checking for a win.
- `MazeGameScreenView.setPDOMVisible` pauses the model. Joist calls it for
  every modal dialog, and offers no public Property for that state.
- `?particleTrace=true` initializes the trace preference. `ArenaNode` keeps
  points in model coordinates and extends the last of a chain of paths, each
  limited to `TRACE_POINTS_PER_PATH`. The trace stays after a win. A layout
  change reprojects those points rather than stretching the old line.

## Accessibility

`MazeGameHotkeyData` supplies keys for global and pad listeners. Both call
`createMazeGameKeyboardFire`, which combines all held keys once per DOM event
and ignores movement after a win. Arrow keys and Space are left to a focused
radio button, and Space to a focused button. The screen summary gives the
position, velocity, goal offset and free distance in each direction. The
particle's press listener announces mode-specific help. `MazeGameDescriber`
announces changes of mode and level, wins and collisions, with vibration
where supported. Speed sonification receives zero in Position mode and
after a win. Collision, mode-change and victory sounds are separate.

## Testing

`Level.test.ts` checks the arena boundary, tile overlap and bisection.
`MazeGameModel.test.ts` covers return to start, retry, repeated contact,
sustained acceleration, wall crossings, mode changes inside a wall and finish
eligibility. `Levels.test.ts` checks that every maze can be solved.
`tests/browser/gameplay.spec.ts` drives real keys and pointer input. `scripts/check-query-params.ts`
exercises browser launches with assertions, localization and interactive
description logging. Check the trace separately by enabling it, moving,
resizing and retrying the level.
