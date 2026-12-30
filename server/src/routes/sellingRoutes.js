import { Router } from "express";
import WasteItem from "../models/WasteItem.js";
import { asyncHandler } from "../utils/asyncHandler.js";
const router = Router();

router.get("/:wasteItemId", asyncHandler(async (req, res) => {
  const item = await WasteItem.findOne({ _id: req.params.wasteItemId, active: true })
    .select("itemName category material sellable sellingPreparation buyerType priceNote");
  if (!item) return res.status(404).json({ message: "Selling information not found." });
  res.json({ sellingInfo: item });
}));

export default router;
