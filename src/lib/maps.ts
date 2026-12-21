export const MOBILE_STOP_CAP = 5;

// Google Maps mobile directions allow one start, three stops along the way, and one end.

export interface MapsStop {
  name: string;
  query: string;
}

export interface MapsRoute {
  url: string | null;
  usedStops: MapsStop[];
  capped: boolean;
  note: string | null;
}

function encodeQuery(value: string): string {
  return encodeURIComponent(value);
}

export function buildMapsRoute(
  stops: MapsStop[],
  options?: { mobile?: boolean; cap?: number },
): MapsRoute {
  const cap = options?.mobile ? (options.cap ?? MOBILE_STOP_CAP) : Number.POSITIVE_INFINITY;
  const capped = Number.isFinite(cap) && stops.length > cap;
  const usedStops = capped ? stops.slice(0, cap) : stops;
  const note = capped
    ? `Google Maps mobile URLs cap at ${cap} stops. This route uses the first ${cap}.`
    : null;

  if (usedStops.length === 0) {
    return { url: null, usedStops, capped, note };
  }

  if (usedStops.length === 1) {
    return {
      url: `https://www.google.com/maps/search/?api=1&query=${encodeQuery(usedStops[0].query)}`,
      usedStops,
      capped,
      note,
    };
  }

  const origin = usedStops[0];
  const destination = usedStops[usedStops.length - 1];
  const waypoints = usedStops.slice(1, -1);
  const params = new URLSearchParams({
    api: "1",
    origin: origin.query,
    destination: destination.query,
    travelmode: "driving",
  });
  if (waypoints.length > 0) {
    params.set("waypoints", waypoints.map((stop) => stop.query).join("|"));
  }

  return {
    url: `https://www.google.com/maps/dir/?${params.toString()}`,
    usedStops,
    capped,
    note,
  };
}
