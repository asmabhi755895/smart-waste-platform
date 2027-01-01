import { Router } from "express";
import WasteItem from "../models/WasteItem.js";
import { asyncHandler } from "../utils/asyncHandler.js";
const router = Router();

router.get("/", asyncHandler(async (req, res) => {
  const q = String(req.query.q || "").trim();
  const category = String(req.query.category || "").trim();
  const filter = { active: true };
  if (category) filter.category = new RegExp(`^${category.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
  if (q) filter.$or = [
    { itemName: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") },
    { aliases: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") },
    { material: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }
  ];
  const items = await WasteItem.find(filter).sort({ category: 1, itemName: 1 }).limit(100);
  res.json({ items });
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const item = await WasteItem.findOne({ _id: req.params.id, active: true });
  if (!item) return res.status(404).json({ message: "Waste item not found." });
  res.json({ item });
}));

export default router;
