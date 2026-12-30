import { Router } from "express";
import mongoose from "mongoose";
import Bid from "../models/Bid.js";
import Listing from "../models/Listing.js";
import Conversation from "../models/Conversation.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.post("/:bidId/accept", requireAuth, asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const bid = await Bid.findById(req.params.bidId).session(session);
      if (!bid) throw Object.assign(new Error("Bid not found."), { status: 404 });
      const listing = await Listing.findById(bid.listing).session(session);
      if (!listing) throw Object.assign(new Error("Listing not found."), { status: 404 });
      if (!listing.seller.equals(req.user._id)) throw Object.assign(new Error("Only the seller can accept a bid."), { status: 403 });
      if (listing.status !== "open" || bid.status !== "pending") throw Object.assign(new Error("This listing or bid is no longer open."), { status: 409 });

      listing.status = "accepted";
      listing.acceptedBid = bid._id;
      await listing.save({ session });

      bid.status = "accepted";
      await bid.save({ session });
      await Bid.updateMany({ listing: listing._id, _id: { $ne: bid._id }, status: "pending" }, { $set: { status: "not_selected" } }, { session });

      const conversation = await Conversation.findOneAndUpdate(
        { listing: listing._id, seller: listing.seller, buyer: bid.buyer },
        { $setOnInsert: { listing: listing._id, seller: listing.seller, buyer: bid.buyer, acceptedBid: bid._id, active: true } },
        { new: true, upsert: true, session }
      );
      result = { listing, bid, conversation };
    });
  } catch (err) {
    return res.status(err.status || 500).json({ message: err.message || "Could not accept bid." });
  } finally {
    await session.endSession();
  }
  res.json(result);
}));

export default router;
