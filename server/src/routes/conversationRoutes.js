import { Router } from "express";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

async function getMemberConversation(id, userId) {
  const c = await Conversation.findById(id).populate("seller", "name").populate("buyer", "name").populate("listing", "title");
  if (!c) return null;
  if (!c.seller._id.equals(userId) && !c.buyer._id.equals(userId)) return false;
  return c;
}

router.get("/", requireAuth, asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({ $or: [{ seller: req.user._id }, { buyer: req.user._id }] })
    .populate("seller", "name").populate("buyer", "name").populate("listing", "title").sort({ updatedAt: -1 });
  res.json({ conversations });
}));

router.get("/:id/messages", requireAuth, asyncHandler(async (req, res) => {
  const conversation = await getMemberConversation(req.params.id, req.user._id);
  if (conversation === false) return res.status(403).json({ message: "Not a conversation participant." });
  if (!conversation) return res.status(404).json({ message: "Conversation not found." });
  const messages = await Message.find({ conversation: conversation._id }).populate("sender", "name").sort({ createdAt: 1 }).limit(300);
  res.json({ conversation, messages });
}));

router.post("/:id/messages", requireAuth, asyncHandler(async (req, res) => {
  const conversation = await getMemberConversation(req.params.id, req.user._id);
  if (conversation === false) return res.status(403).json({ message: "Not a conversation participant." });
  if (!conversation || !conversation.active) return res.status(404).json({ message: "Conversation unavailable." });
  const body = String(req.body.body || "").trim();
  if (!body || body.length > 3000) return res.status(400).json({ message: "Message must contain 1–3000 characters." });
  const message = await Message.create({ conversation: conversation._id, sender: req.user._id, body });
  await Conversation.findByIdAndUpdate(conversation._id, { updatedAt: new Date() });
  const populated = await message.populate("sender", "name");
  req.app.get("io")?.to(conversation._id.toString()).emit("new-message", populated);
  res.status(201).json({ message: populated });
}));

export default router;
