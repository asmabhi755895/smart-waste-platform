import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import { randomInt, createHmac, timingSafeEqual } from "node:crypto";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.post("/register", asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name?.trim() || !email?.trim() || !password || password.length < 8)
    return res.status(400).json({ message: "Name, valid email and password (at least 8 characters) are required." });
  const exists = await User.findOne({ email: email.toLowerCase().trim() });
  if (exists) return res.status(409).json({ message: "Email is already registered." });
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash });
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
}));

router.post("/login", asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email || "").toLowerCase().trim() }).select("+passwordHash");
  if (!user || !user.active || !(await bcrypt.compare(password || "", user.passwordHash)))
    return res.status(401).json({ message: "Invalid email or password." });
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
}));


// Request a password-reset OTP. The response does not disclose whether the email exists.
router.post("/forgot-password", asyncHandler(async (req, res) => {
  const email = String(req.body.email || "").toLowerCase().trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }

  const user = await User.findOne({ email }).select("+passwordResetOtpSentAt");

  if (!user || !user.active) {
    return res.status(404).json({
      message: "No active EcoLoop account was found with this email address."
    });
  }

  const genericMessage = "OTP sent successfully. Check your inbox and spam folder.";

  const now = Date.now();
  if (
    user.passwordResetOtpSentAt &&
    now - user.passwordResetOtpSentAt.getTime() < 60_000
  ) {
    return res.status(429).json({
      message: "Please wait 60 seconds before requesting another OTP."
    });
  }

  if (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD) {
    return res.status(503).json({
      message: "Email service is not configured. Please contact the administrator."
    });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(503).json({
      message: "Password reset is temporarily unavailable. Please try again later."
    });
  }

  const otp = String(randomInt(100000, 1000000));
  const otpHash = createHmac("sha256", process.env.JWT_SECRET)
    .update(`${email}:${otp}`)
    .digest("hex");

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_APP_PASSWORD.replace(/\s+/g, "")
    }
  });

  try {
    await transporter.sendMail({
      from: `"EcoLoop" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Your EcoLoop password reset code",
      text: `Your EcoLoop password reset OTP is ${otp}. It expires in 5 minutes. If you did not request this, ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px"><h2>EcoLoop password reset</h2><p>Use this code to reset your password:</p><div style="font-size:32px;font-weight:bold;letter-spacing:8px;padding:16px 0">${otp}</div><p>This code expires in 5 minutes. Do not share it with anyone.</p><p>If you did not request this, you can ignore this email.</p></div>`
    });
  } catch (error) {
    console.error("Gmail SMTP error:", error);
    return res.status(502).json({
      message: "Unable to send the OTP email right now. Please try again later."
    });
  }

  user.passwordResetOtpHash = otpHash;
  user.passwordResetOtpExpiresAt = new Date(now + 5 * 60_000);
  user.passwordResetOtpAttempts = 0;
  user.passwordResetOtpSentAt = new Date(now);
  await user.save();

  return res.json({ message: genericMessage });
}));

router.post("/reset-password", asyncHandler(async (req, res) => {
  const email = String(req.body.email || "").toLowerCase().trim();
  const otp = String(req.body.otp || "").trim();
  const newPassword = String(req.body.newPassword || "");

  if (!email || !/^\d{6}$/.test(otp) || newPassword.length < 8) {
    return res.status(400).json({
      message: "Enter the email, 6-digit OTP and a password of at least 8 characters."
    });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(503).json({
      message: "Password reset is temporarily unavailable. Please try again later."
    });
  }

  const user = await User.findOne({ email }).select(
    "+passwordHash +passwordResetOtpHash +passwordResetOtpExpiresAt +passwordResetOtpAttempts"
  );

  if (!user || !user.active || !user.passwordResetOtpHash || !user.passwordResetOtpExpiresAt) {
    return res.status(400).json({
      message: "Invalid or expired OTP. Request a new code."
    });
  }

  if (user.passwordResetOtpExpiresAt.getTime() < Date.now()) {
    user.passwordResetOtpHash = undefined;
    user.passwordResetOtpExpiresAt = undefined;
    user.passwordResetOtpAttempts = 0;
    await user.save();
    return res.status(400).json({ message: "OTP has expired. Request a new code." });
  }

  if (user.passwordResetOtpAttempts >= 5) {
    return res.status(429).json({
      message: "Too many incorrect attempts. Request a new OTP."
    });
  }

  const expected = Buffer.from(user.passwordResetOtpHash, "hex");
  const supplied = Buffer.from(
    createHmac("sha256", process.env.JWT_SECRET).update(`${email}:${otp}`).digest("hex"),
    "hex"
  );
  const valid = expected.length === supplied.length && timingSafeEqual(expected, supplied);

  if (!valid) {
    user.passwordResetOtpAttempts += 1;
    await user.save();
    return res.status(400).json({
      message: `Incorrect OTP. ${5 - user.passwordResetOtpAttempts} attempts remaining.`
    });
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.passwordResetOtpHash = undefined;
  user.passwordResetOtpExpiresAt = undefined;
  user.passwordResetOtpAttempts = 0;
  user.passwordResetOtpSentAt = undefined;
  await user.save();

  return res.json({
    message: "Password reset successful. You can now sign in with your new password."
  });
}));


// Update the authenticated user's display name. Email is intentionally immutable here.
router.patch("/profile", requireAuth, asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name || name.length > 80) {
    return res.status(400).json({ message: "Name is required and must be 80 characters or fewer." });
  }

  const user = await User.findById(req.user._id);
  if (!user || !user.active) {
    return res.status(404).json({ message: "Account not found." });
  }

  user.name = name;
  await user.save();

  return res.json({
    user: { id: user._id, name: user.name, email: user.email, role: user.role }
  });
}));

// Change password only after verifying the current password.
router.patch("/change-password", requireAuth, asyncHandler(async (req, res) => {
  const currentPassword = String(req.body.currentPassword || "");
  const newPassword = String(req.body.newPassword || "");

  if (!currentPassword || newPassword.length < 8) {
    return res.status(400).json({ message: "Enter your current password and a new password of at least 8 characters." });
  }

  const user = await User.findById(req.user._id).select("+passwordHash");
  if (!user || !user.active) {
    return res.status(404).json({ message: "Account not found." });
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    return res.status(400).json({ message: "Your current password is incorrect." });
  }

  if (await bcrypt.compare(newPassword, user.passwordHash)) {
    return res.status(400).json({ message: "Choose a password different from your current password." });
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();

  return res.json({ message: "Password changed successfully." });
}));


router.get("/me", requireAuth, (req, res) => {
  res.json({ user: { id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role } });
});

export default router;
