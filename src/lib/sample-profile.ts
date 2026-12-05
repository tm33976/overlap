import { parseCv } from "./cv/parse";
import { emptyProfile } from "./match";
import { resolvePlace } from "./normalize";
import { SAMPLE_ANSWERS, SAMPLE_CV, SAMPLE_CV_NAME } from "./sample-cv";
import type { Profile } from "./types";

export function sampleProfile(year = 2026): Profile {
  const cv = parseCv(SAMPLE_CV, [], year);
  return {
    ...emptyProfile(),
    ...cv,
    hometown: SAMPLE_ANSWERS.hometown,
    homeState: resolvePlace(SAMPLE_ANSWERS.hometown).state,
    activities: SAMPLE_ANSWERS.activities,
    sectors: ["ai", "devtools", "fintech"],
    cities: ["Bengaluru", "Remote"],
    goal: { role: "engineering", type: "either", start: "January 2027" },
    cvText: SAMPLE_CV,
    cvFileName: SAMPLE_CV_NAME,
  };
}
