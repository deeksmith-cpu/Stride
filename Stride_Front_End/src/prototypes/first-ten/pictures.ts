/**
 * Picture registry for the First Ten prototype.
 *
 * Lives here rather than in `src/lib/` because prototypes are sandboxes —
 * `.claude/specs/prototyping.yaml` gates on nothing outside
 * `src/prototypes/<slug>/` being touched. If this prototype ships, the natural
 * home is `src/lib/pictures.ts` with the images under `public/images/`, and the
 * only change needed is swapping the static imports below for `/images/…` paths.
 *
 * The images are imported rather than served from `public/`, so Vite hashes and
 * bundles them and a missing file is a build error rather than a 404.
 */

import saucony from "./images/Saucony.jpg";
import watchFace from "./images/Watch_Face.jpg";
import map from "./images/Map.jpg";
import trainers from "./images/Trainers.jpg";

export type PictureId =
  | "first-ten-hero"
  | "first-ten-pace"
  | "first-ten-route"
  | "first-ten-fortnight";

export interface Picture {
  id: PictureId;
  src: string;
  alt: string;
  /** Roughly where the subject sits, for `object-position` on tight crops. */
  focus?: string;
}

export const PICTURES: Record<PictureId, Picture> = {
  "first-ten-hero": {
    id: "first-ten-hero",
    src: saucony,
    alt: "A white and yellow road running shoe resting on a kerb",
    focus: "center",
  },
  "first-ten-pace": {
    id: "first-ten-pace",
    src: watchFace,
    alt: "A running watch on a wrist showing a pace of 6:22 per kilometre",
    focus: "center",
  },
  "first-ten-route": {
    id: "first-ten-route",
    src: map,
    alt: "An overhead map of the Meadow Loop route through Greenfield Park",
    // Square source; bias the crop upward so the loop stays in frame on
    // landscape cards rather than the elevation profile along the bottom.
    focus: "center 40%",
  },
  "first-ten-fortnight": {
    id: "first-ten-fortnight",
    src: trainers,
    alt: "A flat lay of a running shoe, a notebook and a water bottle",
    focus: "center",
  },
};

export function getPicture(id: PictureId): Picture {
  return PICTURES[id];
}
