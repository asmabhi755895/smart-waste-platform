import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import User from "./models/User.js";
import WasteItem from "./models/WasteItem.js";
import Agency from "./models/Agency.js";

await connectDB();

const email = String(process.env.ADMIN_EMAIL || "admin@example.com").toLowerCase();
const password = process.env.ADMIN_PASSWORD || "ChangeThisPassword123!";
const passwordHash = await bcrypt.hash(password, 12);
await User.findOneAndUpdate(
  { email },
  { $set: { name: process.env.ADMIN_NAME || "Project Admin", passwordHash, role: "admin", active: true } },
  { upsert: true, new: true }
);

const sampleItems = [
  { itemName:"Plastic Water Bottle", aliases:["PET bottle","water bottle"], category:"Plastic", material:"PET", recyclable:true, disposalSteps:["Empty the bottle.","Rinse if required by the local collection programme.","Keep it separate from general waste.","Place it in an accepted plastic collection stream."], precautions:["Do not burn plastic.","Follow local sorting rules."], reuseIdeas:["Use as a temporary plant container where safe."], sellable:true, sellingPreparation:["Empty and separate from other materials."], buyerType:"Plastic scrap dealer", priceNote:"Contact the buyer for the current rate." },
  { itemName:"Newspaper", aliases:["old newspaper"], category:"Paper", material:"Paper", recyclable:true, disposalSteps:["Keep dry.","Tie or bundle neatly.","Place in paper recycling collection."], precautions:["Do not mix with wet or food-contaminated waste."], reuseIdeas:["Packing or craft material."], sellable:true, sellingPreparation:["Keep dry and remove non-paper items."], buyerType:"Paper scrap dealer" },
  { itemName:"Aluminium Can", aliases:["soft drink can"], category:"Metal", material:"Aluminium", recyclable:true, disposalSteps:["Empty the can.","Rinse if needed.","Separate from other waste and send to metal recycling."], precautions:["Handle sharp edges carefully."], reuseIdeas:["Craft projects with safe edges."], sellable:true, sellingPreparation:["Empty and keep separate."], buyerType:"Metal scrap dealer" },
  { itemName:"Broken Wooden Chair", aliases:["damaged chair"], category:"Furniture", material:"Wood", recyclable:false, disposalSteps:["Check whether repair or reuse is possible.","Separate metal fittings if local rules permit.","Contact a local reuse or waste service."], precautions:["Watch for nails, splinters and unstable parts."], reuseIdeas:["Repair, parts recovery or upcycling."], sellable:true, sellingPreparation:["Photograph damage and describe condition."], buyerType:"Furniture refurbisher or scrap buyer" },
  { itemName:"Old Mobile Phone", aliases:["broken phone","mobile"], category:"Electronic Waste", material:"E-waste", recyclable:true, disposalSteps:["Do not put in ordinary household waste.","Remove personal data and accounts where possible.","Hand over to an authorised e-waste collection point."], precautions:["Do not dismantle a damaged battery.","Do not burn or crush electronic devices."], reuseIdeas:["Repair or authorised parts recovery."], sellable:true, sellingPreparation:["State whether it works and disclose battery condition."], buyerType:"Authorised e-waste collector" },
  { itemName:"Glass Bottle", aliases:["glass jar"], category:"Glass", material:"Glass", recyclable:true, disposalSteps:["Empty and rinse.","Keep separate from ceramics and other materials.","Use a local glass collection point if available."], precautions:["Wrap broken glass securely and label it."], reuseIdeas:["Refill or reuse where hygienic and suitable."], sellable:true, sellingPreparation:["Separate by type and avoid broken glass where possible."], buyerType:"Glass recycler" }
];
for (const item of sampleItems) {
  await WasteItem.findOneAndUpdate({ itemName: item.itemName }, { $setOnInsert: item }, { upsert: true });
}

// Demonstration agency in Palakkad area. Clearly unverified placeholder; replace with real confirmed agency details.
await Agency.findOneAndUpdate(
  { name: "Sample Recycling Point (Demo)" },
  { $setOnInsert: {
    name: "Sample Recycling Point (Demo)",
    address: "Demonstration record – replace with a verified local address",
    phone: "",
    location: { type: "Point", coordinates: [76.6548, 10.7867] },
    acceptedMaterials: ["Plastic", "Paper", "Metal"],
    buyingPriceNote: "Demo record only. Confirm accepted materials and rates before use.",
    source: "admin", verified: false, active: true
  }},
  { upsert: true }
);

console.log(`Seed complete. Admin: ${email}`);
await mongoose.disconnect();
