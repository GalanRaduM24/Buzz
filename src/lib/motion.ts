export const spring = {
  type: "spring" as const,
  stiffness: 340,
  damping: 32,
  mass: 0.8,
};
export const pageMotion = {
  initial: { opacity: 0, y: 14, clipPath: "inset(0 0 3% 0)" },
  animate: { opacity: 1, y: 0, clipPath: "inset(0 0 0% 0)" },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const },
};
export const stagger = { animate: { transition: { staggerChildren: 0.045 } } };
