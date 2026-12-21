# Car modeling: mistakes made and the rules they produced

This is a running log for the line-traced car builder. Every new car follows these rules, and every new mistake gets an entry.

| # | Mistake | Why it happened | Rule now |
|---|---|---|---|
| 1 | The classic test car didn't look like the real car | The lines were estimated, with no reference | **Always trace from a real, scaled reference.** Calibrate on the wheelbase and length, and check that both give the same pixels per inch. |
| 2 | The outline matched but the car "didn't look like it" | Recognition comes from the face, tail, wheels and surfaces, not the silhouette | **Trace all four views** (side, top, front, rear). Measure lamp, grille and tail positions from the front and rear views. |
| 3 | The nose was a slope; the tail ended in the wrong place | Line ends were extrapolated from the side silhouette's extreme pixels | **Read the profile at the ends from the drawing**: front face near-vertical; deck ends at x≈193.5 with the bumper sticking out below. |
| 4 | The accuracy score unfairly penalised the wheel arches | The drawing's flood-filled silhouette counted the tire-to-fender gap as body | **Score the body outline with the arch zones excluded**, and check the arches separately (arch top height, hub positions). |
| 5 | Wheels were in the wrong place and the wrong size | Hub and tire size were assumed | **Measure the hub centres and tire diameter in the drawing.** Set the arch gap from the drawing (3.1 in on this car). |
| 6 | Tail lights stuck out past the corners and floated | Parts were placed on a guessed flat plane in front of the body | **Project every part onto the real body surface.** Light housings are "inset" into the body: socket, then lens, then bezel, each lifted only 0.03–0.1 in. |
| 7 | The panel stretched around the corner | The projection wrapped onto the side of the car | **Clip a projected part once it wraps more than 9 in from the face.** If a part needs to wrap, the body is too narrow there: fix the line widths. |
| 8 | The window had "something in it" | A dark box stood in for the cabin and showed through the glass | **Glass is a separate pane set back about 0.4 in inside the opening, with a simple interior blockout behind it** (dash, seats, steering wheel), as the tutorial does. |
| 9 | The floor slab stuck out of the sides | A size was entered in the wrong axis | **Run a fit check on every part**: report how far each part sits off the body, and look at every new part from all angles. |
| 10 | Mirrors floated | No stalk; the position was guessed | **Take positions from the drawing's top and front views** (mirror at x 79–86, z 37.5–43), and attach parts physically with a stalk or base. |
| 11 | Half the hood vent shape didn't render | Mirroring the shape reversed its point order | **Normalise shape winding** before building the geometry. |
| 12 | Written video summaries were too vague to copy | vidIQ gives descriptions, not frames | **Study the actual frames of tutorials.** Extract frames at the timestamps of each technique and copy what is on screen. |
