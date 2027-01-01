import mongoose from "mongoose";

const bidSchema = new mongoose.Schema({
  listing: { type: mongoose.Schema.Types.ObjectId, ref: "Listing", required: true, index: true },
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  amount: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ["pending", "accepted", "not_selected", "withdrawn"], default: "pending" }
}, { timestamps: true });

bidSchema.index({ listing: 1, amount: -1 });
export default mongoose.model("Bid", bidSchema);
