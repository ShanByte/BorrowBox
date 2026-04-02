type CoordinateHint = {
  latitude: number;
  longitude: number;
};

type EstimateLocationInput = {
  addressText?: string | null;
  city?: string | null;
  pincode?: string | null;
};

const INDIA_FALLBACK_COORDINATES: CoordinateHint = {
  latitude: 22.9734,
  longitude: 78.6569
};

const PINCODE_PREFIX_HINTS: Record<string, CoordinateHint> = {
  "110": { latitude: 28.6139, longitude: 77.209 },
  "122": { latitude: 28.4595, longitude: 77.0266 },
  "201": { latitude: 28.5355, longitude: 77.391 },
  "226": { latitude: 26.8467, longitude: 80.9462 },
  "302": { latitude: 26.9124, longitude: 75.7873 },
  "380": { latitude: 23.0225, longitude: 72.5714 },
  "395": { latitude: 21.1702, longitude: 72.8311 },
  "400": { latitude: 19.076, longitude: 72.8777 },
  "411": { latitude: 18.5204, longitude: 73.8567 },
  "440": { latitude: 21.1458, longitude: 79.0882 },
  "500": { latitude: 17.385, longitude: 78.4867 },
  "560": { latitude: 12.9716, longitude: 77.5946 },
  "600": { latitude: 13.0827, longitude: 80.2707 },
  "700": { latitude: 22.5726, longitude: 88.3639 }
};

const CITY_HINTS: Record<string, CoordinateHint> = {
  AHMEDABAD: { latitude: 23.0225, longitude: 72.5714 },
  BANGALORE: { latitude: 12.9716, longitude: 77.5946 },
  BENGALURU: { latitude: 12.9716, longitude: 77.5946 },
  CHENNAI: { latitude: 13.0827, longitude: 80.2707 },
  DELHI: { latitude: 28.6139, longitude: 77.209 },
  GURGAON: { latitude: 28.4595, longitude: 77.0266 },
  GURUGRAM: { latitude: 28.4595, longitude: 77.0266 },
  HYDERABAD: { latitude: 17.385, longitude: 78.4867 },
  JAIPUR: { latitude: 26.9124, longitude: 75.7873 },
  KOLKATA: { latitude: 22.5726, longitude: 88.3639 },
  LUCKNOW: { latitude: 26.8467, longitude: 80.9462 },
  MUMBAI: { latitude: 19.076, longitude: 72.8777 },
  NAGPUR: { latitude: 21.1458, longitude: 79.0882 },
  "NEW DELHI": { latitude: 28.6139, longitude: 77.209 },
  NOIDA: { latitude: 28.5355, longitude: 77.391 },
  PUNE: { latitude: 18.5204, longitude: 73.8567 },
  SURAT: { latitude: 21.1702, longitude: 72.8311 },
  THANE: { latitude: 19.2183, longitude: 72.9781 }
};

function normalizeCityKey(city?: string | null): string | null {
  if (!city) {
    return null;
  }

  const normalized = city
    .trim()
    .toUpperCase()
    .replace(/[^A-Z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return normalized.length > 0 ? normalized : null;
}

function roundCoordinate(value: number): number {
  return Number(value.toFixed(6));
}

function createDeterministicOffset(seed: string): CoordinateHint {
  let latitudeHash = 0;
  let longitudeHash = 0;

  for (let index = 0; index < seed.length; index += 1) {
    const code = seed.charCodeAt(index);
    latitudeHash = (latitudeHash * 31 + code) % 1000;
    longitudeHash = (longitudeHash * 17 + code) % 1000;
  }

  return {
    latitude: ((latitudeHash % 140) - 70) / 7000,
    longitude: ((longitudeHash % 140) - 70) / 7000
  };
}

export function normalizePincode(pincode?: string | null): string {
  if (!pincode) {
    return "";
  }

  return pincode
    .trim()
    .replace(/\s+/g, "")
    .replace(/[^0-9A-Za-z]/g, "")
    .toUpperCase();
}

function getBaseCoordinates(input: EstimateLocationInput): CoordinateHint {
  const normalizedPincode = normalizePincode(input.pincode);
  const normalizedCity = normalizeCityKey(input.city);
  const numericPincode = normalizedPincode.replace(/\D/g, "");

  if (numericPincode.length >= 3) {
    const prefixHint = PINCODE_PREFIX_HINTS[numericPincode.slice(0, 3)];
    if (prefixHint) {
      return prefixHint;
    }
  }

  if (normalizedCity && CITY_HINTS[normalizedCity]) {
    return CITY_HINTS[normalizedCity];
  }

  return INDIA_FALLBACK_COORDINATES;
}

export function estimateCoordinatesFromAddress(input: EstimateLocationInput): CoordinateHint {
  const base = getBaseCoordinates(input);
  const offsetSeed = [
    normalizePincode(input.pincode),
    normalizeCityKey(input.city) ?? "",
    input.addressText?.trim() ?? ""
  ]
    .filter(Boolean)
    .join("|");
  const offset = createDeterministicOffset(offsetSeed || "borrowbox");

  return {
    latitude: roundCoordinate(base.latitude + offset.latitude),
    longitude: roundCoordinate(base.longitude + offset.longitude)
  };
}

export function buildStructuredAddress(input: {
  addressText: string;
  city?: string | null;
  pincode?: string | null;
  note?: string | null;
}): string {
  const pieces = [
    input.addressText.trim(),
    [input.city?.trim(), normalizePincode(input.pincode)]
      .filter((value): value is string => Boolean(value && value.trim()))
      .join(" - "),
    input.note?.trim() ? `Notes: ${input.note.trim()}` : ""
  ].filter(Boolean);

  return pieces.join(", ");
}
