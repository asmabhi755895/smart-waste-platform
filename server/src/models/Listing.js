import mongoose from "mongoose";

const listingSchema = new mongoose.Schema({
  seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 2500 },
  category: { type: String, required: true, trim: true },
  items: [{ type: String, trim: true }],
  condition: { type: String, enum: ["Reusable", "Damaged", "Scrap", "Mixed", "Other"], default: "Mixed" },
  photos: [{ type: String }],
  startingBid: { type: Number, required: true, min: 1 },
  highestBid: { type: Number, default: 0 },
  bidCount: { type: Number, default: 0 },
  locationText: { type: String, default: "" },
  status: { type: String, enum: ["open", "accepted", "completed", "cancelled", "expired"], default: "open", index: true },
  acceptedBid: { type: mongoose.Schema.Types.ObjectId, ref: "Bid", default: null }
}, { timestamps: true });

export default mongoose.model("Listing", listingSchema);
