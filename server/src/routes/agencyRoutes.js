import { Router } from "express";
import Agency from "../models/Agency.js";
import { asyncHandler } from "../utils/asyncHandler.js";
const router = Router();


// Discover nearby recycling and scrap-related places from OpenStreetMap.
// These are public map listings, not verified EcoLoop agencies.
router.get("/discover", asyncHandler(async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radiusKm = Math.min(Math.max(Number(req.query.radiusKm || 10), 1), 100);
  const material = String(req.query.material || "").trim();

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180 ||
    !material
  ) {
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

  let response;
  try {
const overpassServers = [
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass-api.de/api/interpreter"
];

let lastError;

for (const server of overpassServers) {
  try {
    response = await fetch(server, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "EcoLoop/1.0"
      },
      body: new URLSearchParams({ data: overpassQuery }),
      signal: AbortSignal.timeout(25000)
    });

    if (response.ok) break;

    lastError = new Error(
      `Overpass server ${server} returned ${response.status}`
    );

    console.error(lastError.message);
  } catch (error) {
    lastError = error;
    console.error(`Overpass server failed: ${server}`, error.message);
  }

  response = null;
}

if (!response) {
  console.error("All Overpass servers failed:", lastError);

  return res.status(502).json({
    message: "Nearby shop discovery is temporarily unavailable. Please try again."
  });
}

if (!response.ok) {
  return res.status(502).json({
    message: "Map service is temporarily unavailable. Please try again."
  });
}
  } catch (error) {
    console.error("OpenStreetMap Overpass request failed:", error);
    return res.status(502).json({
      message: "Nearby shop discovery is temporarily unavailable. Please try again."
    });
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("Overpass API error:", response.status, detail.slice(0, 500));
    return res.status(502).json({
      message: "The map service is temporarily unavailable. Please try again."
    });
  }

  const data = await response.json();
  const elements = Array.isArray(data.elements) ? data.elements : [];

  const toRadians = (degrees) => degrees * Math.PI / 180;
  const distanceKm = (aLat, aLng, bLat, bLng) => {
    const dLat = toRadians(bLat - aLat);
    const dLng = toRadians(bLng - aLng);
    const value =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRadians(aLat)) *
      Math.cos(toRadians(bLat)) *
      Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
  };

  const agencies = elements.map((element) => {
    const tags = element.tags || {};
    const shopLat = element.lat ?? element.center?.lat;
    const shopLng = element.lon ?? element.center?.lon;

    if (!Number.isFinite(shopLat) || !Number.isFinite(shopLng)) return null;

    const addressParts = [
      tags["addr:housenumber"],
      tags["addr:street"],
      tags["addr:suburb"],
      tags["addr:city"] || tags["addr:town"] || tags["addr:village"]
    ].filter(Boolean);

    const acceptedMaterials = [
      tags["recycling:accepted"],
      tags.recycling,
      tags.material
    ].filter(Boolean);

    return {
      _id: `osm-${element.type}-${element.id}`,
      name: tags.name || tags.brand || "Recycling / Scrap Collection Point",
      address: addressParts.join(", ") || tags["addr:full"] || "",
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
      distanceKm: Number(distanceKm(lat, lng, shopLat, shopLng).toFixed(2))
    };
  }).filter(Boolean).sort((a, b) => a.distanceKm - b.distanceKm);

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
