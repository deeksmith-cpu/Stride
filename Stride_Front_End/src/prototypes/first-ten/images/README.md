# The First Ten — milestone imagery

Source images for the `first-ten` prototype. Paths are declared once in
[`../pictures.ts`](../pictures.ts) as static imports, so Vite bundles and hashes
them — and a rename that isn't reflected there fails the build rather than 404ing
at runtime.

| Filename         | Used by                         | Subject                                |
| ---------------- | ------------------------------- | -------------------------------------- |
| `Watch_Face.jpg` | Session 03 — Personal pace band | Watch on a wrist reading 6:22 /km      |
| `Map.jpg`        | Session 05 — A route, run again | Overhead Meadow Loop route map         |
| `Trainers.jpg`   | Session 07 — Fortnight in shape | Flat lay: shoe, notebook, water bottle |
| `Saucony.jpg`    | Path header                     | White and yellow road shoe on a kerb   |

Session 10 has no photograph. Its card is the drawn `BaselineFigure` in the
prototype — an outlined body ringed with goals, measurement, tracking and paths
— because a baseline is the athlete, not a picture of one. `Sample_Tile.jpg` was
the earlier treatment and is now unreferenced; kept in case that direction is
revisited, safe to delete otherwise.

## Rules

- **Unlocked** milestones render the picture in full colour.
- **Locked** milestones render the same picture in greyscale, so the reward is
  legible before it is earned but clearly not yet yours.

## If this prototype ships

Move these files to `public/images/first-ten/`, move `../pictures.ts` to
`src/lib/pictures.ts`, and swap the static imports for `/images/first-ten/…`
string paths. Nothing else references them.
