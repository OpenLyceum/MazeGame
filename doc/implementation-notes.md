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
  `findLastNonCollidingPoint`. If already overlapping, hold the old point.
  Position mode skips this correction. Preserve the contact flag from
  **before** correction for `previousColliding` so the counter sees the
  impact even after retreating. Count contact before checking for a win.
- `?particleTrace=true` initializes the trace preference. `ArenaNode` keeps
  points in model coordinates and extends the path incrementally. A layout
  change reprojects those points rather than stretching the old line.

## Accessibility

`MazeGameHotkeyData` supplies keys for global and pad listeners. Both call
`applyMazeGameKeyboardInput`, which ignores movement after a win. The
particle's press listener announces mode-specific help. `MazeGameDescriber`
announces changes of mode and level, wins and collisions, with vibration
where supported. Speed sonification receives zero in Position mode and
after a win. Collision, mode-change and victory sounds are separate.

## Testing

`Level.test.ts` checks the arena boundary, tile overlap and bisection.
`MazeGameModel.test.ts` covers return to start, retry, repeated contact,
sustained acceleration and finish eligibility. `scripts/check-query-params.ts`
exercises browser launches with assertions, localization and interactive
description logging. Check the trace separately by enabling it, moving,
resizing and retrying the level.
