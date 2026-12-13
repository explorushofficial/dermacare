import React from "react";

/**
 * Neutral non-human dermatology schematic visual used for clearly marked demo clinical photos.
 * Never displays real patient photographs.
 */
export function ClinicalPhotoPlaceholder({
  viewType,
  visualTone,
  lesionIntensity,
  stageLabel,
  className = "h-44 w-full",
}: {
  viewType: "front" | "left" | "right" | "closeup";
  visualTone: "baseline" | "mid" | "improved" | "scalp";
  lesionIntensity: "moderate" | "mild" | "minimal";
  stageLabel: string;
  className?: string;
}) {
  const bgMap = {
    baseline: "#EFE5DC",
    mid: "#F1EAE2",
    improved: "#E8EFE9",
    scalp: "#E9ECEA",
  };
  const spotColor =
    lesionIntensity === "moderate"
      ? "#B04A4A"
      : lesionIntensity === "mild"
      ? "#C98A1B"
      : "#2F7D5B";

  return (
    <div
      className={`relative overflow-hidden rounded-[10px] border border-[#E6E2D9] select-none ${className}`}
      style={{ backgroundColor: bgMap[visualTone] }}
    >
      <svg
        viewBox="0 0 240 160"
        className="h-full w-full"
        role="img"
        aria-label={`Demo schematic ${viewType} clinical view — ${stageLabel}`}
      >
        <defs>
          <pattern
            id={`grid-${viewType}-${visualTone}`}
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke="#1F4D3A"
              strokeOpacity="0.06"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="240" height="160" fill={`url(#grid-${viewType}-${visualTone})`} />

        {visualTone === "scalp" ? (
          <g>
            <ellipse
              cx="120"
              cy="80"
              rx="48"
              ry="52"
              fill="#FFFFFF"
              fillOpacity="0.65"
              stroke="#1F4D3A"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
            <path
              d="M120 35 L120 125 M85 65 Q120 80 155 65"
              stroke="#1F4D3A"
              strokeOpacity="0.25"
              strokeWidth="1.5"
              fill="none"
            />
            <circle cx="120" cy="75" r="14" fill={spotColor} fillOpacity="0.25" stroke={spotColor} strokeDasharray="3 2" />
          </g>
        ) : (
          <g>
            <path
              d={
                viewType === "left"
                  ? "M138 25 C100 25 78 52 78 82 C78 115 104 138 136 138 C154 138 164 120 164 82 C164 46 156 25 138 25 Z"
                  : viewType === "right"
                  ? "M102 25 C140 25 162 52 162 82 C162 115 136 138 104 138 C86 138 76 120 76 82 C76 46 84 25 102 25 Z"
                  : "M120 24 C90 24 72 48 72 80 C72 114 92 138 120 138 C148 138 168 114 168 80 C168 48 150 24 120 24 Z"
              }
              fill="#FFFFFF"
              fillOpacity="0.72"
              stroke="#1F4D3A"
              strokeOpacity="0.38"
              strokeWidth="1.5"
            />

            {lesionIntensity === "moderate" && (
              <g fill={spotColor} fillOpacity="0.55">
                <circle cx="96" cy="78" r="4" />
                <circle cx="104" cy="88" r="3.5" />
                <circle cx="92" cy="92" r="3" />
                <circle cx="144" cy="80" r="4" />
                <circle cx="138" cy="91" r="3.5" />
                <circle cx="120" cy="116" r="3" />
              </g>
            )}
            {lesionIntensity === "mild" && (
              <g fill={spotColor} fillOpacity="0.55">
                <circle cx="98" cy="84" r="3" />
                <circle cx="141" cy="86" r="3" />
              </g>
            )}
            {lesionIntensity === "minimal" && (
              <g fill={spotColor} fillOpacity="0.55">
                <circle cx="120" cy="84" r="4" fillOpacity="0.18" stroke={spotColor} strokeWidth="1" />
              </g>
            )}
          </g>
        )}
      </svg>

      <div className="absolute left-2.5 top-2.5 rounded bg-white/90 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#1F2421] border border-[#E6E2D9]">
        {viewType} · Demo Schematic
      </div>
      <div className="absolute right-2.5 bottom-2.5 rounded bg-[#1F2421]/80 px-2 py-0.5 text-[10px] font-medium text-white">
        {stageLabel}
      </div>
    </div>
  );
}
