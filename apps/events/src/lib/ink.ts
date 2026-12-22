/** A category ink used as text on paper. Uppistand yellow is 1.6:1 on light paper, so text gets its darker shade (globals.css --cat-uppistand-text, 4.6:1). */
export const textInk = (ink: string): string => (ink === "var(--cat-uppistand)" ? "var(--cat-uppistand-text)" : ink);
