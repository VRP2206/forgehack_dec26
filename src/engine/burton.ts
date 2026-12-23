/**
 * Two real pupils' answers, printed in Burton (1981), "Diagnosing Bugs in a Simple
 * Procedural Skill", Figures 2 and 3. null is an answer printed as "+" (correct).
 */
export type Printed = [top: number, bottom: number, wrote: number | null];
export const BURTON: Record<string, Printed[]> = {
  "Figure 2": [[31, 11, null], [53, 20, 30], [23, 8, 5], [2003, 24, 1], [203, 109, 106], [1043, 505, 2], [520, 467, 140], [10214, 8375, 161], [909, 458, 501], [10300, 546, 200], [70001, 391, 0]],
  "Figure 3": [[43, 7, null], [80, 24, 64], [127, 83, null], [183, 95, null], [106, 38, null], [800, 168, 542], [411, 215, 106], [654, 204, null], [5391, 2697, 2604], [2487, 5, null], [3005, 28, 1088], [854, 247, null], [700, 5, 605], [608, 209, 309], [3014, 206, null]],
};
