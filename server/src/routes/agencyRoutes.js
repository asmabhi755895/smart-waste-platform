import { Router } from "express";
import Agency from "../models/Agency.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

const OVERPASS_SERVERS = [
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.vk.com/osm/tools/overpass/api/interpreter"
];

function isValidCoordinates(lat, lng) {
  return Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const dLat = radians(lat2 - lat1);
  const dLng = radians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(lat1)) *
    Math.cos(radians(lat2)) *
    Math.sin(dLng / 2) ** 2;

  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Discover public recycling / scrap locations from OpenStreetMap.
// Results are map listings and are not verified EcoLoop agencies.
router.get("/discover", asyncHandler(async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radiusKm = Math.min(Math.max(Number(req.query.radiusKm || 10), 1), 100);
  const material = String(req.query.material || "").trim();

  if (!isValidCoordinates(lat, lng) || !material) {
    return res.status(400).json({
      message: "Valid lat, lng and material are required."
    });
  }

  const radiusMeters = Math.round(radiusKm * 1000);
  const overpassQuery = `
    [out:json][timeout:25];
    (
      nwr(around:${radiusMeters},${lat},${lng})["amenity"="recycling"];
      nwr(around:${radiusMeters},${lat},${lng})["shop"="scrap_yard"];
      nwr(around:${radiusMeters},${lat},${lng})["shop"="waste"];
      nwr(around:${radiusMeters},${lat},${lng})["recycling_type"];
    );
    out center tags;
  `;

  let data = null;
  const errors = [];

  for (const endpoint of OVERPASS_SERVERS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Accept": "application/json",
          "User-Agent": "EcoLoop/1.0 (nearby recycling discovery)"
        },
        body: new URLSearchParams({ data: overpassQuery }).toString(),
        signal: AbortSignal.timeout(20000)
      });

      if (!response.ok) {
        const retryAfter = response.headers.get("retry-after");
        errors.push(`${endpoint}: HTTP ${response.status}${retryAfter ? ` (Retry-After: ${retryAfter})` : ""}`);
        continue;
      }

      const payload = await response.json();
      if (!payload || !Array.isArray(payload.elements)) {
        errors.push(`${endpoint}: invalid Overpass response`);
        continue;
      }

      data = payload;
      break;
    } catch (error) {
      errors.push(`${endpoint}: ${error?.cause?.code || error.message}`);
    }
  }

  if (!data) {
    console.error("All OpenStreetMap Overpass endpoints failed:", errors);
    return res.status(502).json({
      message: "Nearby shop discovery is temporarily unavailable. Please try again."
    });
  }

  const agencies = data.elements
    .map((element) => {
      const tags = element.tags || {};
      const shopLat = element.lat ?? element.center?.lat;
      const shopLng = element.lon ?? element.center?.lon;

      if (!Number.isFinite(shopLat) || !Number.isFinite(shopLng)) {
        return null;
      }

      // OpenStreetMap tags are optional, so check several common name/address fields.
      const shopName =
        tags.name ||
        tags["name:en"] ||
        tags.brand ||
        tags.operator ||
        "";

      const addressParts = [
        tags["addr:housenumber"],
        tags["addr:street"],
        tags["addr:place"],
        tags["addr:neighbourhood"],
        tags["addr:suburb"],
        tags["addr:city"] || tags["addr:town"] || tags["addr:village"],
        tags["addr:district"] || tags["addr:county"],
        tags["addr:state"],
        tags["addr:postcode"]
      ].filter(Boolean);

      const address = tags["addr:full"] || addressParts.join(", ");

      // Keep records only when OSM provides at least a name or address.
      // Coordinates alone are not enough to identify a useful shop listing.
      if (!shopName && !address) {
        return null;
      }

      const acceptedMaterials = [
        tags["recycling:accepted"],
        tags.recycling,
        tags.material
      ].filter(Boolean);

      return {
        _id: `osm-${element.type}-${element.id}`,
        id: `osm-${element.type}-${element.id}`,
        name: shopName || "Unnamed recycling location",
        address: address || "Address not provided by OpenStreetMap",
        phone: tags.phone || tags["contact:phone"] || "",
        acceptedMaterials,
        buyingPriceNote: "",
        openingHours: tags.opening_hours || "",
        verified: false,
        source: "OpenStreetMap",
        location: {
          type: "Point",
          coordinates: [shopLng, shopLat]
        },
        latitude: shopLat,
        longitude: shopLng,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${shopLat},${shopLng}`,
        distanceKm: Number(haversineKm(lat, lng, shopLat, shopLng).toFixed(2))
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  return res.json({ agencies });
}));

router.get("/nearby", asyncHandler(async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radiusKm = Math.min(Math.max(Number(req.query.radiusKm || 10), 1), 100);
  const material = String(req.query.material || "").trim();
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || !material)
    return res.status(400).json({ message: "Valid lat, lng and material are required." });

  const agencies = await Agency.aggregate([
    { $geoNear: {
      near: { type: "Point", coordinates: [lng, lat] },
      distanceField: "distanceMeters",
      maxDistance: radiusKm * 1000,
      spherical: true,
      query: { active: true, acceptedMaterials: { $regex: `^${material.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } }
    }},
    { $limit: 50 },
    { $project: {
      name: 1, address: 1, phone: 1, acceptedMaterials: 1, buyingPriceNote: 1,
      openingHours: 1, verified: 1, source: 1, location: 1,
      distanceKm: { $round: [{ $divide: ["$distanceMeters", 1000] }, 2] }
    }}
  ]);
  res.json({ agencies });
}));

export default router;
