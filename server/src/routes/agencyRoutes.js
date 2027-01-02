
import { Router } from "express";
import Agency from "../models/Agency.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

const OVERPASS_URLS = [
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
];
const materialTags = {
  plastic: ["recycling:plastic"],
  paper: ["recycling:paper"],
  metal: ["recycling:metal", "recycling:scrap_metal"],
  glass: ["recycling:glass"],
  "electronic waste": [
    "recycling:electrical_appliances",
    "recycling:small_electrical_appliances",
    "recycling:computers",
    "recycling:batteries"
  ],
  furniture: ["recycling:furniture"],
  organic: ["recycling:green_waste", "recycling:organic"]
};

// Existing MongoDB agency search.
router.get("/nearby", asyncHandler(async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radiusKm = Math.min(Math.max(Number(req.query.radiusKm || 10), 1), 100);
  const material = String(req.query.material || "").trim();

  if (
    !Number.isFinite(lat) || !Number.isFinite(lng) ||
    Math.abs(lat) > 90 || Math.abs(lng) > 180 || !material
  ) {
    return res.status(400).json({
      message: "Valid lat, lng and material are required."
    });
  }

  const escaped = material.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const agencies = await Agency.aggregate([
    {
      $geoNear: {
        near: { type: "Point", coordinates: [lng, lat] },
        distanceField: "distanceMeters",
        maxDistance: radiusKm * 1000,
        spherical: true,
        query: {
          active: true,
          acceptedMaterials: {
            $regex: `^${escaped}$`,
            $options: "i"
          }
        }
      }
    },
    { $limit: 50 },
    {
      $project: {
        name: 1,
        address: 1,
        phone: 1,
        acceptedMaterials: 1,
        buyingPriceNote: 1,
        openingHours: 1,
        verified: 1,
        source: 1,
        location: 1,
        distanceKm: {
          $round: [{ $divide: ["$distanceMeters", 1000] }, 2]
        }
      }
    }
  ]);

  res.json({ agencies });
}));

// Automatic OpenStreetMap discovery.
router.get("/discover", asyncHandler(async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radiusKm = Number(req.query.radiusKm || 10);
  const material = String(req.query.material || "")
    .trim()
    .toLowerCase();

  if (
    !Number.isFinite(lat) || !Number.isFinite(lng) ||
    Math.abs(lat) > 90 || Math.abs(lng) > 180 ||
    !material ||
    !Number.isFinite(radiusKm) ||
    radiusKm < 1 || radiusKm > 100
  ) {
    return res.status(400).json({
      message: "Valid location, material and radius (1–100 km) are required."
    });
  }

  const radiusMeters = Math.round(radiusKm * 1000);

  const query = `
    [out:json][timeout:25];
    (
      nwr(around:${radiusMeters},${lat},${lng})["shop"="scrap"];
      nwr(around:${radiusMeters},${lat},${lng})["amenity"="recycling"];
      nwr(around:${radiusMeters},${lat},${lng})["recycling_type"];
    );
    out center tags;
  `;

 let response = null;
let lastError = null;

for (const url of OVERPASS_URLS) {
  try {
    console.log("Trying Overpass server:", url);

    const currentResponse = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "EcoLoopWasteFinder/1.0"
      },
      body: new URLSearchParams({ data: query }),
      signal: AbortSignal.timeout(60000)
    });

    if (currentResponse.ok) {
      response = currentResponse;
      console.log("Overpass server connected:", url);
      break;
    }

    const errorBody = await currentResponse.text();

    lastError = `${url} returned HTTP ${currentResponse.status}: ${errorBody.slice(0, 300)}`;

    console.error(lastError);

  } catch (error) {
    lastError = `${url}: ${error.message}`;
    console.error("Overpass connection failed:", lastError);
  }
}

if (!response) {
  console.error("All Overpass servers failed:", lastError);

  return res.status(503).json({
    message: "Nearby search is temporarily unavailable. Please try again."
  });
}

  if (!response.ok) {
    throw Object.assign(
      new Error("Nearby search is temporarily unavailable. Please try again."),
      { status: 503 }
    );
  }

  const data = await response.json();
  const relevantTags = materialTags[material] || [];

  function distanceKm(aLat, aLng) {
    const rad = value => value * Math.PI / 180;
    const dLat = rad(aLat - lat);
    const dLng = rad(aLng - lng);

    const value =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(lat)) *
      Math.cos(rad(aLat)) *
      Math.sin(dLng / 2) ** 2;

    return 6371 * 2 * Math.atan2(
      Math.sqrt(value),
      Math.sqrt(1 - value)
    );
  }

  const uniqueShops = new Map();

  for (const place of data.elements || []) {
    const tags = place.tags || {};

    const placeLat = place.lat ?? place.center?.lat;
    const placeLng = place.lon ?? place.center?.lon;

    if (!Number.isFinite(placeLat) || !Number.isFinite(placeLng)) {
      continue;
    }

    const name =
      tags.name ||
      tags["name:en"] ||
      tags.operator ||
      tags.brand;

    // Avoid displaying completely unidentified locations.
    if (!name) continue;

    const distance = distanceKm(placeLat, placeLng);

    if (distance > radiusKm) continue;

    const matchingTags = relevantTags.filter(
      tag => String(tags[tag] || "").toLowerCase() === "yes"
    );

    const materialMatch =
      matchingTags.length > 0 ? "tagged_match" : "not_confirmed";

const address =
  tags["addr:full"] ||
  [
    tags["addr:housenumber"],
    tags["addr:street"],
    tags["addr:neighbourhood"],
    tags["addr:suburb"],
    tags["addr:city"] ||
    tags["addr:town"] ||
    tags["addr:village"],
    tags["addr:state"],
    tags["addr:postcode"]
  ].filter(Boolean).join(", ") ||
  tags["is_in"] ||
  tags["addr:district"] ||
  tags.operator ||
  "Address not available";

const mapsUrl =
  `https://www.google.com/maps/search/?api=1&query=${placeLat},${placeLng}`;

const shop = {
  id: `${place.type}-${place.id}`,
  name,
  address,
  phone: tags.phone || tags["contact:phone"] || "",
  website: tags.website || tags["contact:website"] || "",
  openingHours: tags.opening_hours || "",
  distanceKm: Number(distance.toFixed(2)),
  latitude: placeLat,
  longitude: placeLng,

  mapsUrl: `https://www.google.com/maps/search/?api=1&query=${placeLat},${placeLng}`,

  materialMatch,
  source: "OpenStreetMap",
  verified: false
};

    // Remove duplicates with the same name and nearby coordinates.
    const duplicateKey =
      `${name.toLowerCase().trim()}-${placeLat.toFixed(4)}-${placeLng.toFixed(4)}`;

    if (!uniqueShops.has(duplicateKey)) {
      uniqueShops.set(duplicateKey, shop);
    }
  }

  const shops = [...uniqueShops.values()];

  // Matching material tags first, then nearest distance.
  shops.sort((a, b) => {
    if (a.materialMatch !== b.materialMatch) {
      return a.materialMatch === "tagged_match" ? -1 : 1;
    }

    return a.distanceKm - b.distanceKm;
  });

  res.json({
    shops,
    count: shops.length,
    material,
    radiusKm,
    source: "OpenStreetMap",
    note:
      "Material matches are based on OpenStreetMap tags. Contact facilities to confirm current acceptance, prices and availability."
  });
}));

export default router;
