import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema({
  listing: { type: mongoose.Schema.Types.ObjectId, ref: "Listing", required: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  acceptedBid: { type: mongoose.Schema.Types.ObjectId, ref: "Bid", required: true },
  active: { type: Boolean, default: true }
}, { timestamps: true });

conversationSchema.index({ listing: 1, seller: 1, buyer: 1 }, { unique: true });
export default mongoose.model("Conversation", conversationSchema);
