const query = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
/** True when the visitor asked their system for less motion. */
export const calm = () => query?.matches ?? true;
