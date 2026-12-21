# Frame study: "How to model a car (Chevrolet Impala 1967)", Blender, 3h25m

Source: https://youtu.be/2sdksNkoWwI. Studied from YouTube's own preview frames: 1,235 frames, one every 10 seconds, each 160x90 px. At that size you can see what is being built, from which view, and how parts are seated. **Numbers in the settings panels can't be read**, so no setting values are claimed here. The frames are not stored in this repo.

## What he builds, in order

| Time | On screen |
|---|---|
| 0:00-3:20 | Imports the blueprint views and arranges them as a box around the origin: side, top, front, rear |
| 3:29-6:30 | First mesh: one plane on the **roof**, shaped in top view, then matched in front and side view |
| 6:40-13:00 | Extends down the rear pillar into the rear quarter panel and around the rear wheel opening |
| 15:20-29:00 | Front pillar and cowl, front fender, nose, then the doors, joining into one side surface |
| 29:50-43:00 | Hood, trunk and the inner edges of the openings |
| 44:00-47:30 | Door area cut and split; rocker and lower body |
| 47:40-51:10 | Door handle, with a recessed cup behind the button |
| 51:20-54:50 | Door mirror: base, arm, then housing, matched in side, front and top view |
| 56:00-1:00:00 | Side trim strip along the body line |
| 1:00:10-1:07:50 | Rear end, rear bumper, plate |
| 1:08:00-1:24:40 | Tail-lamp frame traced on the rear blueprint, **split off as its own object**, then the bay behind it and the trim across the trunk |
| 1:25:40-1:46:30 | Rear window, cowl, windshield and side-window trim; vent-window frame as a separate object; doors selected and **separated as panels** (1:42:40-1:44:20) |
| 1:46:50-1:59:00 | Small parts: ball-shaped lamp at the pillar, wipers, antenna |
| 1:59:40-2:07:50 | Cowl vent slats below the windshield (repeated bars) |
| 2:08:10-2:25:30 | Front bumper, corner lamps, exhaust |
| 2:25:50-2:28:20 | Tail lenses: thin curved plates lifted from the opening, **thickened into blocks**, each with a deep stepped pocket and a bulb |
| 2:28:50-2:33:20 | Headlamps: a deep bowl with a rim and a centre bulb, copied to make the pair, standing in an open bay |
| 2:33:50-2:38:50 | Front grille: real horizontal and vertical bars across an **open hole**, following the V of the nose, set back from the hood lip |
| 2:41:30-2:45:50 | Glass: **one separate pane per window**, sitting just inside its frame |
| 2:46:00-3:02:50 | Tire and wheel from circles in side view; tread from blocks repeated along a strip, then bent into a ring |
| 3:10:30-3:24:50 | Ground plane, large overhead light panel, then materials: black paint, chrome, rubber, lamps |

## Techniques now used in the line builder

| He does | We now do |
|---|---|
| Real openings, with parts fitted into them | Windows, windshield, rear window, grille, intake, tail bay, plate, hood scoop and vents, wheel openings and shut lines are cut out of the shell |
| Lamp frame, bay and lens are separate solids | Surround, bay walls, dark back, solid lenses and LED ring at different depths |
| Headlamps are bowls | Turned reflector bowl, bulb, ring, rim and clear cover, set back in the bay |
| Grille has depth | Mesh sits 4 in behind the opening, inside an inner frame |
| One pane per window, just inside the frame | Pane set back 0.45 in with a black border and pillar |
| Every part checked in all views | `accuracy-check.py` lays the drawing's lines over straight-on renders of the finished model |

Not copied: no cabin interior is visible in any sampled frame. Ours has a simple dark one, which is our own addition.
