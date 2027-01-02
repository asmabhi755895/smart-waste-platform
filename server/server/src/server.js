import "dotenv/config";
import express from "express";
import http from "http";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import rateLimit from "express-rate-limit";
import { Server } from "socket.io";
import { connectDB } from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import wasteRoutes from "./routes/wasteRoutes.js";
import sellingRoutes from "./routes/sellingRoutes.js";
import agencyRoutes from "./routes/agencyRoutes.js";
import listingRoutes from "./routes/listingRoutes.js";
import bidRoutes from "./routes/bidRoutes.js";
import conversationRoutes from "./routes/conversationRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import Conversation from "./models/Conversation.js";
import dns from "node:dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);
dns.setDefaultResultOrder("ipv4first");
const app = express();
const server = http.createServer(app);
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173").split(",").map(s => s.trim());

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(rateLimit({ windowMs: 60 * 1000, limit: 180, standardHeaders: "draft-7", legacyHeaders: false }));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use("/uploads", express.static(path.resolve(__dirname, "../uploads")));

const io = new Server(server, { cors: { origin: allowedOrigins, methods: ["GET","POST"] } });
app.set("io", io);

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication required"));
    const jwt = await import("jsonwebtoken");
    const payload = jwt.default.verify(token, process.env.JWT_SECRET);
    socket.userId = payload.id;
    next();
  } catch { next(new Error("Invalid socket token")); }
});

io.on("connection", socket => {
  socket.on("join-conversation", async conversationId => {
    const c = await Conversation.findById(conversationId).catch(() => null);
    if (c && (String(c.seller) === socket.userId || String(c.buyer) === socket.userId)) {
      socket.join(String(conversationId));
    }
  });
});

app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "smart-waste-api" }));
app.use("/api/auth", authRoutes);
app.use("/api/waste", wasteRoutes);
app.use("/api/selling", sellingRoutes);
app.use("/api/agencies", agencyRoutes);
app.use("/api/listings", listingRoutes);
app.use("/api/bids", bidRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/admin", adminRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.name === "ValidationError") return res.status(400).json({ message: err.message });
  if (err.code === 11000) return res.status(409).json({ message: "A record with this value already exists." });
  res.status(err.status || 500).json({ message: err.message || "Internal server error." });
});

const port = process.env.PORT || 5000;
await connectDB();
server.listen(port, "0.0.0.0", () => console.log(`API listening on ${port}`));
