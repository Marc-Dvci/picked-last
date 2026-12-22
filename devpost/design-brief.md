---
status: approved
---

# Design brief: Picked Last

## The one spatial moment
Someone who never learned to catch stands two metres from a wall at home. A spot glows on the wall. They keep their eyes on it, count to two, and throw. A red ball comes back in a slow arc with a ring around it, and they follow it into both hands. When they miss, the ball's path stays hanging in the air, and the stretch where they looked away is marked: "You looked away here, 0.4 s before it reached your hands."

## Why it belongs on glasses
- Uses: draws in the world, leaves your body free, shares your view.
- Why it's better than the phone or laptop version: catching takes both hands, and the whole lesson is where to look. The mark has to be on the wall and on the moving ball, while both hands are free. A phone takes one hand and the eyes with it.

## Product or overlay
- Type: product. The ball, the spot and the path are the experience; the wall is the wearer's own.
- What the real version would sense: the wall in front of the wearer (World Query), both hands, and where the head points. Lenses get no eye position, so the Lens measures where the wearer is facing.
- Stand-in for the preview: a clear stretch of the preview room's wall, given to the Lens as a plane at its measured position: the north wall of the Sunlit Room, at z = -500 cm, facing +z. Both hands are LEAF's simulated hands. A mouse click throws the ball.

## Where things live
- Where the user is looking during the main task: at the spot on the wall, then at the ball, then down at their hands.
- Spot: on the wall, 10 cm above eye level, 24 cm across at first (default), shrinking to 6 cm.
- Ball: in the throwing hand before the throw. 14 cm across at first, 8 cm at the last level (default).
- Ring: around the ball on its way back, facing the wearer, about twice the ball's width (default).
- Catch point: 50 cm in front of the chest and 22 cm below eye level (default), up to 16 cm to either side, never the same twice.
- Path: where the ball flew, life size. Watched stretches are solid, the unwatched stretch is dashed and carries the one line of text.
- Words: beside the spot before a throw, beside the path after one. One line to read first, one more at most.

## Hands and input
- Throw: pinch to hold the ball, open the hand to let it go. In the preview, a click. The ball always reaches the spot (default): the lesson is looking and catching, not aiming.
- Catch: both palms on the ball.
- Next: a pinch anywhere.
- Real ball: two big buttons, "Caught it" and "Dropped it".
- Voice: none.

## When things show
- Start: "Stand 2 m from a clear wall", with how far to step closer or back. At the right distance, a pinch starts the lesson.
- First five throws: only the ball and a count. No spot, no ring, no advice.
- Spot: shows during training while the wearer gets ready, and fills in 1.5 s while they face it. The ball can be thrown once it is full. It hides when the ball leaves the hand.
- Ring: shows only while the ball is coming back.
- Path and words: show after a training throw, until the next pinch.
- Marks fade: after two followed catches in a row the spot shrinks, the ring thins and the ball speeds up, from half speed to real speed. Two misses in a row go one step back.
- Last five throws: no marks, the same ball and speed as the first five.
- If something needs attention out of view: a small arrow at the edge of view points to the ball (default).

## Done criteria
Each one can be checked in Lens Studio's preview.
1. The first five throws show no spot and no ring, and the card counts them.
2. In training the ball cannot be thrown until the head has faced the spot for 1.5 s.
3. The ball touches the spot, comes back in an arc, and two hands on it make a catch.
4. Looking away before the catch leaves the path in the air, with the unwatched stretch dashed and the time stated.
5. Following the ball and missing it says how far off the hands were, and in which direction.
6. Two followed catches in a row shrink the spot, thin the ring and speed up the ball.
7. The last card gives both counts: caught before and after, and how much of the flight the wearer faced the ball.

## Out of scope
- Tracking a real ball. With a real ball the Lens shows the spot, and the wearer says how it went.
- Aiming, throwing technique, catching from another person, progress across sessions.

## Risks and open questions
- Head direction stands in for the eyes. People also move their eyes without moving their head, so the limits are generous (7 degrees for the spot, 13 for the ball).
- The lesson follows two randomised trials with children who have dyspraxia (30 and 21 children): those taught where to look caught better.
- Feel unproven: whether a virtual ball with no weight trains a real catch, hand tracking at the edge of view, delay.
- A two-handed catch can't be tried with a mouse. It is shown with LEAF's simulated hands, and tested that way.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- The logic already exists as plain TypeScript in `Assets/Scripts/Core/` (Standing, Lesson, Flight, Looking, Hands, Vec3), with tests in `tools/`. Do not reimplement it. One main component passes the head pose, the palms and the frame time to `Lesson.update` every frame, calls `release` on the throw and `next` on a pinch, and draws the returned view.
- LEAF cannot move the preview camera, so give the main component a head-pose override for the scenarios.
- Look: a school gym. The ball is a red rubber playground ball, the spot and ring are court-line yellow, the path is chalk white, and the unwatched stretch is dashed so it never relies on colour alone.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 2 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
