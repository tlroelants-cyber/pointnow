"use client";

import { DIMENSION_LABEL, type DimensionScore } from "@/lib/types";

/**
 * Six-axis radar — PROTOTYPE_PLAN.md §5.5, the north star of the whole build.
 *
 * Hand-rolled SVG rather than Chart.js: no CDN, no bundle weight, and full control of
 * the fill animation. The polygon transitions as scores land, so the shape visibly
 * collapses inward during a scan.
 */

// Extra vertical room so the bottom axis label and its score are not clipped.
const SIZE = 340;
const CENTER = SIZE / 2;
const RADIUS = 110;
const RINGS = [0.25, 0.5, 0.75, 1];

/** Score -> colour, for legibility only. Same thresholds as ReportPanels.tsx's scoreColor. */
function scoreColor(score: number): string {
  if (score >= 80) return "var(--color-signal)";
  if (score >= 60) return "#a8e05f";
  if (score >= 35) return "var(--color-warn)";
  return "var(--color-alarm)";
}

function pointAt(index: number, count: number, distance: number) {
  // Start at 12 o'clock and go clockwise.
  const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
  return {
    x: CENTER + Math.cos(angle) * distance,
    y: CENTER + Math.sin(angle) * distance,
  };
}

interface Props {
  dimensions: DimensionScore[];
  /** Show the sweeping scan line while a run is in progress. */
  scanning?: boolean;
  /** Dimensions with no results yet render hollow rather than at zero. */
  populated?: Set<string>;
}

export function RadarChart({ dimensions, scanning = false, populated }: Props) {
  const n = dimensions.length;

  const polygon = dimensions
    .map((d, i) => {
      const isPopulated = !populated || populated.has(d.dimension);
      const value = isPopulated ? d.score / 100 : 0;
      const p = pointAt(i, n, RADIUS * value);
      return `${p.x},${p.y}`;
    })
    .join(" ");

  const avg =
    dimensions.reduce((s, d) => s + d.score, 0) / Math.max(1, dimensions.length);

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="w-full"
      role="img"
      aria-label={`Risk radar. ${dimensions.map((d) => `${DIMENSION_LABEL[d.dimension]}: ${d.score} out of 100`).join(". ")}`}
    >
      {/* grid rings */}
      {RINGS.map((r) => (
        <polygon
          key={r}
          points={Array.from({ length: n }, (_, i) => {
            const p = pointAt(i, n, RADIUS * r);
            return `${p.x},${p.y}`;
          }).join(" ")}
          fill="none"
          stroke="var(--color-ink-600)"
          strokeWidth={1}
        />
      ))}

      {/* spokes */}
      {dimensions.map((d, i) => {
        const p = pointAt(i, n, RADIUS);
        return (
          <line
            key={d.dimension}
            x1={CENTER}
            y1={CENTER}
            x2={p.x}
            y2={p.y}
            stroke="var(--color-ink-600)"
            strokeWidth={1}
          />
        );
      })}

      {scanning && (
        <g className="animate-sweep">
          <line
            x1={CENTER}
            y1={CENTER}
            x2={CENTER}
            y2={CENTER - RADIUS}
            stroke="var(--color-beam)"
            strokeWidth={2}
            opacity={0.8}
          />
        </g>
      )}

      {/* the score polygon */}
      <polygon
        points={polygon}
        fill={scoreColor(avg)}
        fillOpacity={0.22}
        stroke={scoreColor(avg)}
        strokeWidth={2}
        strokeLinejoin="round"
        style={{ transition: "all 600ms cubic-bezier(.4,0,.2,1)" }}
      />

      {/* vertices */}
      {dimensions.map((d, i) => {
        const isPopulated = !populated || populated.has(d.dimension);
        const p = pointAt(i, n, RADIUS * (isPopulated ? d.score / 100 : 0));
        return (
          <circle
            key={d.dimension}
            cx={p.x}
            cy={p.y}
            r={3.5}
            fill={scoreColor(d.score)}
            style={{ transition: "all 600ms cubic-bezier(.4,0,.2,1)" }}
          />
        );
      })}

      {/* axis labels */}
      {dimensions.map((d, i) => {
        const p = pointAt(i, n, RADIUS + 33);
        const isPopulated = !populated || populated.has(d.dimension);
        const label = DIMENSION_LABEL[d.dimension];
        const [first, ...rest] = label.split(" ");
        return (
          <g key={d.dimension}>
            <text
              x={p.x}
              y={p.y - 4}
              textAnchor="middle"
              className="fill-mist-400 text-[9px]"
              style={{ fontSize: 10.5 }}
            >
              {first}
            </text>
            {rest.length > 0 && (
              <text
                x={p.x}
                y={p.y + 6}
                textAnchor="middle"
                className="fill-mist-400"
                style={{ fontSize: 10.5 }}
              >
                {rest.join(" ")}
              </text>
            )}
            <text
              x={p.x}
              y={p.y + 19}
              textAnchor="middle"
              style={{ fontSize: 13, fontWeight: 700 }}
              fill={isPopulated ? scoreColor(d.score) : "var(--color-ink-500)"}
            >
              {isPopulated ? d.score : "—"}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
