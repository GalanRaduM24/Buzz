import { motion } from "motion/react";
import type { ExperimentSnapshot } from "../lib/api";
export const variantColors = [
  "var(--buzz-violet-text)",
  "var(--buzz-green)",
  "var(--buzz-lavender)",
];
// Beta density is a presentation calculation only. Allocation and intervals are supplied by the trace.
function logGamma(n: number) {
  let sum = 0;
  for (let i = 1; i < n; i++) sum += Math.log(i);
  return sum;
}
export function PosteriorChart({
  snapshot,
  selected,
  onSelect,
}: {
  snapshot: ExperimentSnapshot;
  selected: number | null;
  onSelect: (i: number | null) => void;
}) {
  const distributions = snapshot.posterior.map((p) => {
    const normalizer =
      logGamma(p.alpha + p.beta) - logGamma(p.alpha) - logGamma(p.beta);
    return Array.from({ length: 121 }, (_, i) => {
      const x = 0.001 + i * 0.00415;
      return {
        x,
        y: Math.exp(
          normalizer +
            (p.alpha - 1) * Math.log(x) +
            (p.beta - 1) * Math.log(1 - x),
        ),
      };
    });
  });
  const max = Math.max(...distributions.flat().map((p) => p.y));
  return (
    <svg
      viewBox="0 0 640 230"
      className="posterior-svg"
      role="img"
      aria-label="Posterior Beta probability density, reward rates zero to fifty percent"
    >
      <text x="12" y="18" className="chart-axis-label">
        PROBABILITY DENSITY
      </text>
      {[0, 1, 2, 3].map((i) => (
        <line
          key={i}
          x1="35"
          x2="620"
          y1={40 + i * 46}
          y2={40 + i * 46}
          stroke="var(--buzz-rule)"
          strokeDasharray="3 4"
        />
      ))}
      {distributions.map((points, i) => {
        const d = points
          .map(
            (p, j) =>
              `${j ? "L" : "M"}${35 + p.x * 1170},${178 - (p.y / max) * 130}`,
          )
          .join(" ");
        return (
          <g
            key={i}
            opacity={selected === null || selected === i ? 1 : 0.18}
            onMouseEnter={() => onSelect(i)}
            onMouseLeave={() => onSelect(null)}
          >
            <motion.path
              animate={{ d: d + " L620,178 L35,178 Z" }}
              transition={{ duration: 0.65 }}
              fill={variantColors[i]}
              fillOpacity={0.09}
            />
            <motion.path
              animate={{ d }}
              transition={{ duration: 0.65 }}
              fill="none"
              stroke={variantColors[i]}
              strokeWidth="2.5"
            >
              <title>
                Variant {String.fromCharCode(65 + i)}: Beta(
                {snapshot.posterior[i].alpha}, {snapshot.posterior[i].beta})
              </title>
            </motion.path>
          </g>
        );
      })}
      {[0, 10, 20, 30, 40, 50].map((n, i) => (
        <text
          key={n}
          x={35 + i * 117}
          y="204"
          textAnchor="middle"
          className="chart-axis-label"
        >
          {n}%
        </text>
      ))}
      <text x="620" y="227" textAnchor="end" className="chart-axis-label">
        ENGAGEMENT RATE →
      </text>
    </svg>
  );
}
export function CredibleInterval({
  low,
  high,
  mean,
  color,
}: {
  low: number;
  high: number;
  mean: number;
  color: string;
}) {
  return (
    <svg
      viewBox="0 0 160 25"
      className="credible-interval"
      role="img"
      aria-label={`95 percent credible interval ${(low * 100).toFixed(0)} to ${(high * 100).toFixed(0)} percent`}
    >
      <line x1="5" x2="155" y1="12" y2="12" stroke="var(--buzz-rule)" />
      <motion.line
        animate={{ x1: low * 300 + 5, x2: high * 300 + 5 }}
        y1="12"
        y2="12"
        stroke={color}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <motion.circle
        animate={{ cx: mean * 300 + 5 }}
        cy="12"
        r="4"
        fill={color}
      />
    </svg>
  );
}
