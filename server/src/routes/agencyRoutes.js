import { Router } from "express";
import Agency from "../models/Agency.js";
import { asyncHandler } from "../utils/asyncHandler.js";
const router = Router();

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
