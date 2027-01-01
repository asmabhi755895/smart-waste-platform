import mongoose from "mongoose";

const wasteItemSchema = new mongoose.Schema({
  itemName: { type: String, required: true, trim: true },
  aliases: [{ type: String, trim: true }],
  category: { type: String, required: true, trim: true },
  material: { type: String, required: true, trim: true },
  recyclable: { type: Boolean, default: false },
  disposalSteps: [{ type: String }],
  precautions: [{ type: String }],
  reuseIdeas: [{ type: String }],
  sellable: { type: Boolean, default: false },
  sellingPreparation: [{ type: String }],
  buyerType: { type: String, default: "" },
  priceNote: { type: String, default: "Contact buyers for the current rate." },
  active: { type: Boolean, default: true }
}, { timestamps: true });

wasteItemSchema.index({ itemName: "text", aliases: "text", category: "text", material: "text" });
export default mongoose.model("WasteItem", wasteItemSchema);
