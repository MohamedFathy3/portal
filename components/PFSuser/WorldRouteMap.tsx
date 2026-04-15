"use client";

import * as React from "react";
import { resolveCountryIso3 } from "@/lib/countryGeometry";

type Geometry = Record<string, string>;

type Props = {
  className?: string;
  geometryUrl?: string;

  /** labels only */
  startLabel?: string;
  endLabel?: string;
};

const DEFAULT_GEOMETRY_URL =
  "https://raw.githubusercontent.com/GuardianInteractive/world-map/master/geometry.json";

const VB_W = 1000;
const VB_H = 507;

const geometryCache = new Map<string, Geometry>();
const geometryPromises = new Map<string, Promise<Geometry>>();
const centroidCache = new Map<string, { x: number; y: number } | null>();

function extractNumbers(path: string) {
  return path.match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
}

function getPathCenter(path: string) {
  const values = extractNumbers(path);
  if (values.length < 2) return null;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (let index = 0; index < values.length - 1; index += 2) {
    const x = values[index];
    const y = values[index + 1];

    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;

    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }

  if (
    !Number.isFinite(minX) ||
    !Number.isFinite(minY) ||
    !Number.isFinite(maxX) ||
    !Number.isFinite(maxY)
  ) {
    return null;
  }

  return {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2,
  };
}

function getCountryPoint(geometry: Geometry | null, countryName?: string) {
  if (!geometry || !countryName) return null;

  const iso3 = resolveCountryIso3(countryName);
  if (!iso3) return null;

  if (centroidCache.has(iso3)) {
    return centroidCache.get(iso3) ?? null;
  }

  const path = geometry[iso3];
  const point = path ? getPathCenter(path) : null;
  centroidCache.set(iso3, point);
  return point;
}

async function loadGeometry(geometryUrl: string) {
  if (geometryCache.has(geometryUrl)) {
    return geometryCache.get(geometryUrl)!;
  }

  const inflight = geometryPromises.get(geometryUrl);
  if (inflight) {
    return inflight;
  }

  const request = fetch(geometryUrl, { cache: "force-cache" })
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`Failed (${response.status})`);
      }

      const payload = (await response.json()) as Geometry;
      geometryCache.set(geometryUrl, payload);
      return payload;
    })
    .finally(() => {
      geometryPromises.delete(geometryUrl);
    });

  geometryPromises.set(geometryUrl, request);
  return request;
}

export default function WorldRouteMap({
  className,
  geometryUrl = DEFAULT_GEOMETRY_URL,
  startLabel,
  endLabel,
}: Props) {
  const [geom, setGeom] = React.useState<Geometry | null>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    let alive = true;

    (async () => {
      try {
        setFailed(false);
        const json = await loadGeometry(geometryUrl);

        if (!alive) return;
        setGeom(json);
      } catch {
        if (!alive) return;
        setFailed(true);
        setGeom(null);
      }
    })();

    return () => {
      alive = false;
    };
  }, [geometryUrl]);

  const startPoint =
    getCountryPoint(geom, startLabel) ?? { x: VB_W * 0.58, y: VB_H * 0.33 };
  const endPoint =
    getCountryPoint(geom, endLabel) ?? { x: VB_W * 0.76, y: VB_H * 0.29 };

  const s = { ...startPoint, label: startLabel || "Origin" };
  const e = { ...endPoint, label: endLabel || "Destination" };

  // Arc similar to your reference (high lift)
  const dx = e.x - s.x;
  const dist = Math.abs(dx);
  const lift = Math.min(230, Math.max(160, dist * 0.48));

  const c1 = { x: s.x + dx * 0.35, y: Math.min(s.y, e.y) - lift };
  const c2 = { x: s.x + dx * 0.65, y: Math.min(s.y, e.y) - lift };
  const arcPath = `M ${s.x} ${s.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${e.x} ${e.y}`;

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="World route map"
      >
        <defs>
          <linearGradient id="ocean" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#234c6b" />
            <stop offset="1" stopColor="#1f4968" />
          </linearGradient>

          <filter id="routeShadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000" floodOpacity="0.25" />
          </filter>

          <filter id="landShadow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#0b2233" floodOpacity="0.22" />
          </filter>
        </defs>

        {/* Ocean */}
        <rect x="0" y="0" width={VB_W} height={VB_H} fill="url(#ocean)" />

        {/* Land */}
        {geom ? (
          <g filter="url(#landShadow)">
            {Object.entries(geom).map(([code, d]) => (
              <path key={code} d={d} fill="#f2f2f2" opacity="0.98" />
            ))}
          </g>
        ) : (
          <g>
            <text
              x="50%"
              y="50%"
              textAnchor="middle"
              fill="#ffffff"
              opacity="0.9"
              fontSize="16"
              style={{ fontFamily: "system-ui, sans-serif" }}
            >
              {failed ? "Map failed to load" : "Loading map..."}
            </text>
          </g>
        )}

        {/* Route arc */}
        <path
          d={arcPath}
          fill="none"
          stroke="#f26d21"
          strokeWidth="7"
          strokeLinecap="round"
          filter="url(#routeShadow)"
        />

        {/* Markers */}
        <Marker x={s.x} y={s.y} label={s.label} side="left" />
        <Marker x={e.x} y={e.y} label={e.label} side="right" />
      </svg>
    </div>
  );
}

function Marker({
  x,
  y,
  label,
  side,
}: {
  x: number;
  y: number;
  label?: string;
  side: "left" | "right";
}) {
  const dx = side === "left" ? -18 : 18;
  const anchor = side === "left" ? "end" : "start";

  return (
    <g>
      <circle cx={x} cy={y} r="14" fill="none" stroke="#f26d21" strokeWidth="3" />
      <circle cx={x} cy={y} r="5" fill="#f26d21" />

      <line x1={x - 9} y1={y} x2={x - 4} y2={y} stroke="#f26d21" strokeWidth="3" strokeLinecap="round" />
      <line x1={x + 4} y1={y} x2={x + 9} y2={y} stroke="#f26d21" strokeWidth="3" strokeLinecap="round" />
      <line x1={x} y1={y - 9} x2={x} y2={y - 4} stroke="#f26d21" strokeWidth="3" strokeLinecap="round" />
      <line x1={x} y1={y + 4} x2={x} y2={y + 9} stroke="#f26d21" strokeWidth="3" strokeLinecap="round" />

      {label ? (
        <text
          x={x + dx}
          y={y + 6}
          fill="#f26d21"
          fontSize="18"
          fontWeight="700"
          textAnchor={anchor}
          style={{ fontFamily: "var(--font-geist-sans, system-ui, sans-serif)" }}
        >
          {label}
        </text>
      ) : null}
    </g>
  );
}
