# Maze Game — Model

See the [implementation notes](implementation-notes.md) for input handling and contact detection.

## Overview

Guide the red particle from the upper right to the finish near the lower
left without touching a wall. Start in Position mode on **Practice**, an
open arena whose edges still count as walls. **Level 1** adds a barrier,
**Level 2** adds winding corridors and **Certain Death** has narrow passages.
Drag the control pad or use the arrow keys or WASD. Pressing the particle
itself brings up help for the current mode.

## Quantities and units

Each arena has 32 columns and 14 rows of 1 m square tiles. The origin is
at the center, with x increasing rightward and y downward. The particle
has radius 0.375 m. The optional trace is initially off.

| Mode | Pad input per axis | Keyboard input |
|---|---|---|
| Position | x from −16 to 16 m, y from −7 to 7 m | Move 0.5 m per step |
| Velocity | −8 to 8 m/s | Set speed to 4 m/s |
| Acceleration | −2 to 2 m/s² | Set acceleration magnitude to 1 m/s² |

In Position mode the knob keeps its offset from the pointer, so pressing the
pad does not move the particle. In the other modes the knob jumps to the
pointer. The square pad sets components independently. At a corner the vector
magnitude exceeds either component limit. The keyboard calculation
normalizes a combined direction before applying the listed magnitude.

## What continues after input stops?

**Position** sets the center directly and clears velocity and acceleration
on entry. **Velocity** clears acceleration on entry and advances position
by h**v** each step. Space sets velocity to zero.

**Acceleration** retains the existing velocity. Each step of h = 1/60 s uses

**r**₁ = **r**₀ + h**v**₀ + ½h²**a**, **v**₁ = **v**₀ + h**a**.

Space sets acceleration to zero. A moving particle then coasts at constant
velocity. To stop it, switch to Velocity and press Space.

## Timing and winning

The clock starts on the first step that puts the center more than 0.1 m
from its starting point, even within the start tile. Returning there does
not pause the clock. Touching the finish with zero collisions wins and
freezes the run. After a collision, reset the level for another attempt.
An open dialog pauses the motion and the clock.

## Simplifications and assumptions

The game prescribes motion without forces or friction. Wall contact in
Position mode counts even though the particle can remain inside a wall.
In Velocity and Acceleration modes, a new overlap stops the particle near
the last free point and clears the driving vector. There is no bounce.
A contact counts once until the particle opens a gap of 0.05 m from the
wall, so pushing repeatedly on one wall is one collision. Position mode
checks the straight path of every move, so a jump across a wall counts as a
collision. Leaving Position mode inside a wall returns the particle to its
last free position.

## References

PhET Interactive Simulations, [Maze Game](https://phet.colorado.edu/en/simulations/maze-game),
the original kinematics puzzle.
