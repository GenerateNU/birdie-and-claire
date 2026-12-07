// One curve and one set of durations for CSS transitions and Motion, so both ease the same way.
// The curve is Tailwind's ease-out, which the sidebar and modal already used.
export const MotionEasing = [0, 0, 0.2, 1] as const;

export const MotionDuration = { instant: 100, fast: 150, base: 200, slow: 300 } as const;

export const PressScale = 0.98;
