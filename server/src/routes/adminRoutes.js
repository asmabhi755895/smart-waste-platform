import { Router } from "express";
import WasteItem from "../models/WasteItem.js";
import Agency from "../models/Agency.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();
router.use(requireAuth, requireAdmin);

router.post("/waste", asyncHandler(async (req, res) => {
  const item = await WasteItem.create(req.body);
  res.status(201).json({ item });
}));
router.put("/waste/:id", asyncHandler(async (req, res) => {
  const item = await WasteItem.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!item) return res.status(404).json({ message: "Waste item not found." });
  res.json({ item });
}));
router.post("/agencies", asyncHandler(async (req, res) => {
  const agency = await Agency.create(req.body);
  res.status(201).json({ agency });
}));
router.put("/agencies/:id", asyncHandler(async (req, res) => {
  const agency = await Agency.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!agency) return res.status(404).json({ message: "Agency not found." });
  res.json({ agency });
}));

export default router;
