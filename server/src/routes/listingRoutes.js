import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import mongoose from "mongoose";
import Listing from "../models/Listing.js";
import Bid from "../models/Bid.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();
const uploadDir = path.resolve("uploads");
fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname).toLowerCase()}`)
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg","image/png","image/webp"];
    cb(allowed.includes(file.mimetype) ? null : new Error("Only JPG, PNG and WebP images are allowed."), allowed.includes(file.mimetype));
  }
});

router.get("/", asyncHandler(async (req, res) => {
  const { q, category } = req.query;
  const filter = { status: "open" };
  if (category) filter.category = category;
  if (q) filter.$or = [{ title: new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }, { description: new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }];
  const listings = await Listing.find(filter).populate("seller", "name").sort({ createdAt: -1 }).limit(60);
  res.json({ listings });
}));

router.get("/mine", requireAuth, asyncHandler(async (req, res) => {
  const listings = await Listing.find({ seller: req.user._id }).sort({ createdAt: -1 });
  res.json({ listings });
}));

router.post("/", requireAuth, upload.array("photos", 5), asyncHandler(async (req, res) => {
  const { title, description, category, items, condition, startingBid, locationText } = req.body;
  if (!title?.trim() || !description?.trim() || !category?.trim() || Number(startingBid) < 1)
    return res.status(400).json({ message: "Title, description, category and a starting bid of at least ₹1 are required." });
  let parsedItems = [];
  try { parsedItems = items ? JSON.parse(items) : []; } catch { return res.status(400).json({ message: "Items must be a JSON array." }); }
  if (!Array.isArray(parsedItems)) return res.status(400).json({ message: "Items must be a list." });
  const photos = (req.files || []).map(f => `/uploads/${f.filename}`);
  const listing = await Listing.create({
    seller: req.user._id, title, description, category, items: parsedItems,
    condition, startingBid: Number(startingBid), locationText, photos
  });
  res.status(201).json({ listing });
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id).populate("seller", "name");
  if (!listing) return res.status(404).json({ message: "Listing not found." });
  const bids = listing.status === "open" ? await Bid.find({ listing: listing._id, status: "pending" }).populate("buyer", "name").sort({ amount: -1 }) : [];
  res.json({ listing, bids });
}));

router.get("/:id/bids", requireAuth, asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) return res.status(404).json({ message: "Listing not found." });
  if (!listing.seller.equals(req.user._id)) return res.status(403).json({ message: "Only the seller can view all bids." });
  const bids = await Bid.find({ listing: listing._id }).populate("buyer", "name email").sort({ amount: -1 });
  res.json({ bids });
}));

router.post("/:id/bids", requireAuth, asyncHandler(async (req, res) => {
  const amount = Number(req.body.amount);
  if (!Number.isFinite(amount) || amount < 1) return res.status(400).json({ message: "Enter a valid bid amount." });
  const listing = await Listing.findById(req.params.id);
  if (!listing) return res.status(404).json({ message: "Listing not found." });
  if (listing.seller.equals(req.user._id)) return res.status(400).json({ message: "You cannot bid on your own listing." });
  if (listing.status !== "open") return res.status(409).json({ message: "Bidding is closed for this listing." });
  const minimum = Math.max(listing.startingBid, listing.highestBid + 1);
  if (amount < minimum) return res.status(400).json({ message: `Bid must be at least ₹${minimum}.` });
  const bid = await Bid.create({ listing: listing._id, buyer: req.user._id, amount });
  listing.highestBid = amount;
  listing.bidCount += 1;
  await listing.save();
  res.status(201).json({ bid, listing });
}));

router.patch("/:id/status", requireAuth, asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) return res.status(404).json({ message: "Listing not found." });
  if (!listing.seller.equals(req.user._id)) return res.status(403).json({ message: "Only the seller can update this listing." });
  if (!["cancelled","completed"].includes(req.body.status)) return res.status(400).json({ message: "Invalid status." });
  if (listing.status === "accepted" && req.body.status === "cancelled") return res.status(409).json({ message: "An accepted listing cannot be cancelled." });
  listing.status = req.body.status;
  await listing.save();
  res.json({ listing });
}));

export default router;
