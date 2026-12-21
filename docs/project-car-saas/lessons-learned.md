# Car modeling: mistakes made and the rules they produced

This is a running log for the line-traced car builder. Every new car follows these rules, and every new mistake gets an entry.

| # | Mistake | Why it happened | Rule now |
|---|---|---|---|
| 1 | The classic test car didn't look like the real car | The lines were estimated, with no reference | **Always trace from a real, scaled reference.** Calibrate on the wheelbase and length, and check that both give the same pixels per inch. |
| 2 | The outline matched but the car "didn't look like it" | Recognition comes from the face, tail, wheels and surfaces, not the silhouette | **Trace all four views** (side, top, front, rear). Measure lamp, grille and tail positions from the front and rear views. |
| 3 | The nose was a slope; the tail ended in the wrong place | Line ends were extrapolated from the side silhouette's extreme pixels | **Read the profile at the ends from the drawing**: front face near-vertical; deck ends at x≈193.5 with the bumper sticking out below. |
| 4 | The accuracy score unfairly penalised the wheel arches | The drawing's flood-filled silhouette counted the tire-to-fender gap as body | **Score the body outline with the arch zones excluded**, and check the arches separately (arch top height, hub positions). |
| 5 | Wheels were in the wrong place and the wrong size | Hub and tire size were assumed | **Measure the hub centres and tire diameter in the drawing.** Set the arch gap from the drawing (3.1 in on this car). |
| 6 | Tail lights stuck out past the corners and floated | Parts were placed on a guessed flat plane in front of the body | First fix: project every part onto the body surface. **Superseded by rule 13**: parts lying on the surface still look like stickers. |
| 7 | The panel stretched around the corner | The projection wrapped onto the side of the car | **Clip a projected part once it wraps more than 9 in from the face.** If a part needs to wrap, the body is too narrow there: fix the line widths. |
| 8 | The window had "something in it" | A dark box stood in for the cabin and showed through the glass | **Glass is a separate pane set back about 0.4 in inside the opening, with a simple interior behind it** (dash, seats, steering wheel). *Correction: the interior is our own idea. The frames show no interior in the tutorial.* |
| 9 | The floor slab stuck out of the sides | A size was entered in the wrong axis | **Run a fit check on every part**: report how far each part sits off the body, and look at every new part from all angles. |
| 10 | Mirrors floated | No stalk; the position was guessed | **Take positions from the drawing's top and front views** (mirror at x 79–86, z 37.5–43), and attach parts physically with a stalk or base. |
| 11 | Half the hood vent shape didn't render | Mirroring the shape reversed its point order | **Normalise shape winding** before building the geometry. |
| 12 | Written video summaries were too vague to copy | vidIQ gives descriptions, not frames | **Study the actual frames of tutorials.** Extract frames at the timestamps of each technique and copy what is on screen. |
| 13 | Lamps, grille and glass still looked stuck on | They were thin layers on a solid shell. The frames show real openings with solid parts inside. | **Cut the opening first, then fit the part into it** at its real depth: frame, walls, dark back, lens. |
| 14 | vidIQ's "timeline" was wrong in many places | It is an AI description. The times and steps it gave often don't match the video. | **Never build from a video description.** Look at the frames. |
| 15 | I then misread the frames too: said he starts with the side panel (it's the roof), and took the cowl vent for the grille | I drew conclusions from 1 frame every 2.5 minutes | **Read the whole sequence before stating what happens**, and zoom in on each key step. |
| 16 | The front door seam was about 9 in off, the tail lenses were half as wide as they should be, and the hood scoop and vents were in the wrong place | Positions were read by eye from a picture with a grid | **Take outlines from the drawing's vector paths.** No eyeballed positions. |
| 17 | The body looked generic | The wide rear haunch, rounded roof edge and stepped bumpers had been flattened | **Compare cross-sections, not just outlines**: deck edge against hip width, roof shoulder, bumper against hood lip. |
| 18 | Paint looked washed out from the first version on | Screen colours were used as raw light values | **Convert colours once** before rendering. |
| 19 | The old accuracy score looked good while the car looked wrong | It scored the traced lines, not the finished 3D model, and skipped the wheel openings | **Score straight-on renders of the finished model**, whole outline, and look at the overlay in all four views. |
| 20 | Inset parts silently vanished | Two functions had the same name in one page | **Check part count and close-ups after every change**, not just "no errors". |
