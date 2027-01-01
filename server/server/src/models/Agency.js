import mongoose from "mongoose";

const agencySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  address: { type: String, required: true, trim: true },
  phone: { type: String, default: "" },
  location: {
    type: { type: String, enum: ["Point"], default: "Point" },
    coordinates: { type: [Number], required: true }
  },
  acceptedMaterials: [{ type: String, trim: true }],
  buyingPriceNote: { type: String, default: "Contact agency for current rates." },
  openingHours: { type: String, default: "" },
  source: { type: String, enum: ["admin", "agency", "external"], default: "admin" },
  verified: { type: Boolean, default: false },
  active: { type: Boolean, default: true }
}, { timestamps: true });

agencySchema.index({ location: "2dsphere" });
export default mongoose.model("Agency", agencySchema);
