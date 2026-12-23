# Picked Last

[![Tests](https://github.com/Marc-Dvci/picked-last/actions/workflows/tests.yml/badge.svg)](https://github.com/Marc-Dvci/picked-last/actions/workflows/tests.yml)
[![Lens Studio](https://img.shields.io/badge/Lens%20Studio-5.25-555)](#run-it)
[![License: MIT](https://img.shields.io/badge/license-MIT-555)](LICENSE)

<p align="center"><img src="docs/hero.jpg" width="820" alt="Two views in the Lens Studio preview of SPECS. On the left, two hands close on a red ball. On the right, a missed throw seen from the side: the flight of the ball hangs in the room as a row of ghosts, solid up to the point where the wearer looked away and dashed after it."></p>

**Picked Last is a Lens for SPECS that teaches anyone to catch a ball by showing them where to look: at a spot on the wall before the throw, then at the ball until it is in their hands.**

I planned it with the Devpost `plan-lens` skill and built it with Snap's CLAD agents through the Lens Studio MCP, for Learn AR with SPECS, Round 3.

| | |
|---|---|
| Runs in | Lens Studio 5.25 preview, SPECS, Interactive Preview in the Sunlit Room |
| Built with | CLAD, Lens Studio MCP, LEAF, Spectacles Interaction Kit, UI Kit, TypeScript |
| Planning document | [`devpost/design-brief.md`](devpost/design-brief.md) |
| Checked by | One scenario in the preview for each of the brief's seven done criteria, and 45 tests of the lesson logic |

[See it work](#see-it-work) · [Why glasses](#why-it-belongs-on-glasses) · [The idea](#the-idea) · [How it works](#how-it-works) · [Evidence](#evidence) · [Run it](#run-it)

## See it work

Everything below is recorded in the Lens Studio preview, played with the two hands of LEAF, its test package.

<p>
  <img src="docs/gif/catch.gif" width="270" alt="A yellow spot on the wall fills while the wearer faces it. They throw the red ball, it comes back inside a yellow ring, and two hands close on it. The Lens says: Caught. You followed it all the way in.">
  <img src="docs/gif/miss.gif" width="270" alt="The wearer looks down before the ball arrives. The flight stays in the air as ghosts of the ball: solid, then dashed. The Lens says: You looked away here.">
  <img src="docs/gif/walk.gif" width="270" alt="The wearer walks to the side of the missed throw and sees the whole arc hanging in the room at its real size.">
</p>
<p>
  <img src="docs/gif/fade.gif" width="270" alt="Two throws with less and less help. In the first, the spot is small and the ring is faint. In the second, the spot is six centimetres wide, there is no ring, and the ball flies at full speed.">
  <img src="docs/gif/real-ball.gif" width="270" alt="Only the spot is left on the wall. A hand presses Caught it, one of two buttons, and the Lens counts the throw with a real ball.">
  <img src="docs/gif/results.gif" width="270" alt="Two rows of five balls fill in, first five and last five, with the number caught and how long the wearer faced the ball.">
</p>

1. **Five throws with no help.** Pinch the ball, open your hand, and it bounces off your wall and comes back. The Lens only counts.
2. **Look.** A spot appears on the wall. It fills in 1.5 seconds while you face it, and then you can throw.
3. **Follow.** The ball comes back at half speed inside a ring, and you follow it into both hands.
4. **See your miss.** The flight stays in the air at its real size. Solid ghosts are the ones you were following, dashed ones come after you looked away, and a line says how long that was before the ball reached your hands.
5. **The help leaves.** Two followed catches in a row shrink the spot, fade the ring and speed up the ball, over four levels. Two misses in a row bring one step back.
6. **A real, soft ball,** with only the spot on the wall. Two buttons keep the count.
7. **Five more throws with no help,** then both rows side by side: what you caught, and how much of each flight you faced the ball.

## Why it belongs on glasses

Catching takes both hands, and the whole lesson is about where you look. A phone would need one of those hands and would pull your eyes to its own screen. On SPECS the marks sit on the wall and on the moving ball, which is where you should be looking anyway.

## The idea

Most advice about catching is about the hands. Two small randomised trials with children who have dyspraxia, a condition that makes coordinated movement hard, taught the eyes as well: look at a spot on the wall before the throw, then follow the ball until it is caught.

- [Miles and colleagues, 2015](https://doi.org/10.1016/j.ridd.2015.01.005), 30 children: the group taught where to look improved the quality of its catches, and still showed it six weeks later.
- [Wood and colleagues, 2017](https://doi.org/10.1371/journal.pone.0171782), 21 children: on a scale of catch quality from 0 to 10, that group scored 8.07 at the last check, against 5.53 for the group taught the movement alone.

The lesson in the second trial is the one this Lens follows: two metres from a wall, face the spot, count to two, throw underarm, and keep your eye on the ball until it is in your hands.

## How it works

![One missed throw from the preview. On the left, the ball's way back seen from the side: solid while the wearer's head was on it, dashed from 0.4 s before it reached the hands. On the right, the same miss as the Lens draws it in the room](docs/how-it-works.png)

The Lens decides nothing by itself. Every frame, [`PickedLastLens.ts`](Assets/Scripts/Lens/PickedLastLens.ts) passes the head pose, both palms and the time to `Lesson.update`, and draws the view that comes back. The lesson is plain TypeScript with no Lens Studio code in it, so the same files run in the Lens and in the tests.

| Core file | What it decides |
|---|---|
| [`Lesson.ts`](Assets/Scripts/Core/Lesson.ts) | The parts of the lesson, the four levels, when to move up or down, and every sentence on screen |
| [`Flight.ts`](Assets/Scripts/Core/Flight.ts) | The ball's two arcs, hand to wall and wall to hands, slowed down along the same path |
| [`Looking.ts`](Assets/Scripts/Core/Looking.ts) | Whether the head faces the spot or the ball, when it left the ball, and which stretches of the flight were watched |
| [`Hands.ts`](Assets/Scripts/Core/Hands.ts) | Whether both hands are on the ball, and how far off they were and in which direction |
| [`Standing.ts`](Assets/Scripts/Core/Standing.ts) | How far to step closer or back, and where the spot goes on the wall |

**Where you face.** Lenses read the direction of the head. The limits are generous for that reason: 7 degrees around the spot, 13 around the ball.

**A ball that comes straight at you.** Seen from where you stand, a line drawn along the flight is a short bar. So [`Ghost.ts`](Assets/Scripts/Lens/Ghost.ts) draws the ball itself at equal steps of time, like a strobe photograph, and the ball always comes back at least 8 cm to one side of your face so its arc can be read without moving.

**Red on a display that adds light.** Any green or blue in the ball turns it pink against a wall, so it is shaded in red alone.

**The wall.** On the glasses, World Query finds the wall straight ahead. In the preview, the scene object `Stand-in Wall` gives the Lens the north wall of the Sunlit Room.

## Evidence

| What the brief asks for | Scenario in the preview |
|---|---|
| The first five throws show no spot and no ring, and are counted | [`BeforeScenario.ts`](Assets/Scripts/Tests/BeforeScenario.ts) |
| In training, no throw until the head has faced the spot for 1.5 s | [`LookFirstScenario.ts`](Assets/Scripts/Tests/LookFirstScenario.ts) |
| The ball touches the spot, comes back in an arc, and two hands make a catch | [`TwoHandCatchScenario.ts`](Assets/Scripts/Tests/TwoHandCatchScenario.ts) |
| Looking away leaves the path in the air, with the unwatched stretch dashed and the time stated | [`LookedAwayScenario.ts`](Assets/Scripts/Tests/LookedAwayScenario.ts) |
| Following the ball and missing says how far off the hands were, and where | [`HandsOffScenario.ts`](Assets/Scripts/Tests/HandsOffScenario.ts) |
| Two followed catches shrink the spot, thin the ring and speed up the ball | [`MarksFadeScenario.ts`](Assets/Scripts/Tests/MarksFadeScenario.ts) |
| The last card gives both counts, and how long the wearer faced the ball | [`ResultsScenario.ts`](Assets/Scripts/Tests/ResultsScenario.ts) |

The scenarios drive the Lens as a wearer would, with two hands and a turning head, and check what is drawn. The lesson logic has its own tests, which run on every push:

```
cd tools
npm ci
npm test
```

## Run it

1. Open `PickedLast.esproj` in Lens Studio 5.25.
2. In the Preview panel choose SPECS, Interactive, Sunlit Room. Stand 2 m from the wall with the two picture frames, facing it.
3. Click once to start, press on the ball and let go to throw it. The mouse stands in for one hand.
4. To see two-handed catches, set `run` on the scene object `ScenarioRunner` to a scenario, for example `3-two-hand-catch`, or to `all`, and refresh the preview.

## Layout

```
devpost/                 the approved design brief
Assets/Scripts/Core/     the lesson, plain TypeScript
Assets/Scripts/Lens/     what the wearer sees and touches
Assets/Scripts/Tests/    scenarios that play the Lens in the preview
tools/                   tests of the lesson
```

[MIT licence](LICENSE)
