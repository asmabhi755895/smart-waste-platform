
import "dotenv/config";
import dns from "node:dns";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import { connectDB } from "./config/db.js";
import User from "./models/User.js";
import WasteItem from "./models/WasteItem.js";
import Agency from "./models/Agency.js";

// DNS workaround for local MongoDB Atlas SRV lookup issues
dns.setServers(["8.8.8.8", "8.8.4.4"]);

// Each item:
// name, category, material, aliases, recyclable, sellable, specialNote

const items = [
  // PLASTIC (10)
  ["Plastic Water Bottle", "Plastic", "PET", ["PET bottle", "water bottle"], true, true, "Empty and rinse the bottle. Keep the cap separate if local collection rules require it."],
  ["Plastic Milk Bottle", "Plastic", "HDPE", ["milk container", "milk can"], true, true, "Empty and rinse thoroughly before recycling."],
  ["Plastic Food Container", "Plastic", "PP", ["food box", "lunch container"], true, true, "Remove food residue and check whether the container is accepted locally."],
  ["Plastic Carry Bag", "Plastic", "LDPE", ["polythene bag", "shopping bag"], false, false, "Keep clean and dry. Many curbside programmes do not accept plastic bags; use an accepted collection point."],
  ["Plastic Bucket", "Plastic", "HDPE", ["old bucket", "broken bucket"], true, true, "Clean the bucket. Separate metal handles if possible."],
  ["Plastic Bottle Cap", "Plastic", "Mixed plastic", ["bottle cap", "plastic lid"], true, false, "Collect caps separately and check whether the local recycler accepts them."],
  ["Plastic Pipe", "Plastic", "PVC", ["PVC pipe", "water pipe"], false, true, "Do not burn PVC. Ask a recycler whether this type of pipe is accepted."],
  ["Plastic Packaging", "Plastic", "Mixed plastic", ["wrappers", "plastic packaging"], false, false, "Separate clean recyclable packaging from multilayer or contaminated wrappers."],
  ["Plastic Toys", "Plastic", "Mixed plastic", ["old plastic toy", "broken toy"], false, true, "Donate usable toys. Separate batteries and electronic parts before recycling."],
  ["Plastic Chair", "Plastic", "Mixed plastic", ["broken plastic chair"], true, true, "Check whether repair is possible. Clean and contact a plastic scrap buyer."],

  // PAPER (7)
  ["Newspaper", "Paper", "Paper", ["old newspaper"], true, true, "Keep dry and bundle neatly. Remove plastic covers and other non-paper material."],
  ["Cardboard Box", "Paper", "Cardboard", ["carton", "packing box"], true, true, "Flatten boxes and remove tape, plastic and food residue."],
  ["Old Notebook", "Paper", "Paper", ["used notebook", "school notebook"], true, true, "Remove plastic covers and metal spiral binding if required."],
  ["Office Paper", "Paper", "Paper", ["printer paper", "A4 paper"], true, true, "Keep clean and dry. Remove plastic folders and clips."],
  ["Paper Magazine", "Paper", "Coated paper", ["magazine", "old magazine"],  false, true, "Check local acceptance because coated pages may need separate processing."],
  ["Paper Egg Tray", "Paper", "Moulded paper", ["egg carton", "egg tray"], true, false, "Keep dry and free from food contamination."],
  ["Paper Shopping Bag", "Paper", "Paper", ["brown paper bag"], true, true, "Remove handles or plastic lining if present."],

  // METAL (6)
  ["Aluminium Can", "Metal", "Aluminium", ["soft drink can", "soda can"], true, true, "Empty and rinse. Handle sharp edges carefully."],
  ["Steel Food Can", "Metal", "Steel", ["tin can", "food tin"], true, true, "Empty and rinse. Avoid cuts from sharp edges."],
  ["Iron Scrap", "Metal", "Iron", ["iron pieces", "metal scrap"], true, true, "Keep metal pieces separate and protect yourself from sharp edges."],
  ["Copper Wire", "Metal", "Copper", ["electrical copper wire"], true, true, "Do not burn wire to remove insulation. Use an authorised scrap buyer."],
  ["Metal Utensils", "Metal", "Stainless steel", ["old steel plate", "metal vessel"], true, true, "Clean and separate from other household waste."],
  ["Metal Furniture Parts", "Metal", "Mixed metal", ["metal frame", "metal fittings"], true, true, "Remove non-metal parts when safe and practical."],

  // GLASS (5)
  ["Glass Bottle", "Glass", "Glass", ["glass jar"], true, true, "Empty and rinse. Separate by colour if your local collection system requires it."],
  ["Glass Jar", "Glass", "Glass", ["pickle jar", "food jar"], true, true, "Remove food residue and check local glass collection rules."],
  ["Broken Glass", "Glass", "Glass", ["shattered glass"], true, false, "Never put loose broken glass into a recycling bin. Wrap securely, label clearly and follow local disposal rules."],
  ["Window Glass", "Glass", "Flat glass", ["glass pane", "window pane"], false, true, "Keep separate from bottle glass. Contact a specialist glass recycler."],
  ["Glass Drinking Cup", "Glass", "Glassware", ["drinking glass", "glass tumbler"], false, false, "Donate intact items. Do not mix heat-resistant or decorative glass with bottle glass unless accepted."],

  // ELECTRONIC WASTE (8)
  ["Old Mobile Phone", "Electronic Waste", "E-waste", ["broken phone", "mobile"], true, true, "Remove personal data and accounts where possible. Give it to an authorised e-waste collector."],
  ["Laptop", "Electronic Waste", "E-waste", ["old laptop", "broken laptop"], true, true, "Back up and erase personal data. Remove accounts and hand it to an authorised e-waste recycler."],
  ["Desktop Computer", "Electronic Waste", "E-waste", ["old computer", "PC"], true, true, "Erase personal data and use an authorised e-waste collection service."],
  ["Mobile Charger", "Electronic Waste", "E-waste", ["phone charger", "adapter"], true, true, "Do not put electronic chargers in ordinary waste. Use an authorised e-waste collection point."],
  ["Computer Keyboard", "Electronic Waste", "E-waste", ["old keyboard"], true, true, "Keep electronic components intact and send to an authorised e-waste collector."],
  ["Computer Mouse", "Electronic Waste", "E-waste", ["old mouse"], true, true, "Remove batteries if present and send the device to an authorised collector."],
  ["Used Batteries", "Electronic Waste", "Battery", ["AA battery", "AAA battery", "household battery"], true, false, "Never burn, crush or dismantle batteries. Keep terminals from contacting metal and use an authorised battery collection point."],
  ["LED Bulb", "Electronic Waste", "Electronic components", ["LED lamp", "used LED"], true, false, "Do not crush. Keep separate and use an accepted e-waste or lamp collection service."],

  // FURNITURE (4)
  ["Broken Wooden Chair", "Furniture", "Wood", ["damaged chair"], false, true, "Check whether repair or reuse is possible. Watch for nails and splinters."],
  ["Old Wooden Table", "Furniture", "Wood", ["wooden table"], false, true, "Donate or repair if usable. Separate metal fittings only when safe."],
  ["Broken Sofa", "Furniture", "Mixed material", ["old sofa", "damaged couch"], false, true, "Check for repair or donation. Arrange bulky-waste collection if unusable."],
  ["Old Mattress", "Furniture", "Mixed material", ["used mattress", "damaged mattress"], false, false, "Keep dry and arrange an authorised bulky-waste collection or specialist recycling service."],

  // ORGANIC (5)
  ["Vegetable Peels", "Organic", "Organic matter", ["vegetable waste", "kitchen scraps"], true, false, "Put suitable uncooked vegetable scraps into a compost bin. Avoid adding plastic or packaging."],
  ["Fruit Peels", "Organic", "Organic matter", ["banana peel", "orange peel"], true, false, "Compost suitable fruit peels. Chop large pieces to help decomposition."],
  ["Tea Leaves", "Organic", "Organic matter", ["used tea leaves", "tea waste"], true, false, "Allow to cool and compost. Remove tea bags if they contain non-compostable material."],
  ["Coffee Grounds", "Organic", "Organic matter", ["used coffee", "coffee waste"], true, false, "Add moderate amounts to compost and mix with dry materials."],
  ["Dry Leaves", "Organic", "Garden waste", ["fallen leaves", "tree leaves"], true, false, "Compost or mulch where appropriate. Do not burn leaves."],

  // OTHER (5)
  ["Used Clothes", "Other", "Textile", ["old clothes", "worn clothes"], false, true, "Donate clean wearable clothes. Send damaged textiles to a textile collection programme if available."],
  ["Old Shoes", "Other", "Mixed material", ["worn shoes", "damaged footwear"], false, true, "Donate usable pairs. Separate materials only if a suitable recycler accepts them."],
  ["Rubber Tyre", "Other", "Rubber", ["old tyre", "used tyre"], true, true, "Do not burn or dump tyres. Contact an authorised tyre recycler or collection service."],
  ["Cooking Oil", "Other", "Used cooking oil", ["waste cooking oil", "used oil"], true, false, "Allow to cool and store in a sealed container. Never pour oil into drains; use an accepted collection service."],
  ["Paint Can", "Other", "Metal and paint residue", ["empty paint tin", "paint container"], false, true, "Keep paint residue contained. Follow local hazardous-waste instructions; do not pour paint into drains."]
];

// Category-specific guidance
const categoryGuides = {
  Plastic: {
    steps: [
      "Empty the item completely.",
      "Rinse off food or liquid residue when appropriate.",
      "Keep the item separate from other materials.",
      "Check the local collection programme before placing it in a recycling bin."
    ],
    precautions: [
      "Never burn plastic.",
      "Do not put heavily contaminated plastic into clean recycling.",
      "Follow local sorting rules."
    ],
    reuse: [
      "Reuse the item for storage if it is clean and suitable.",
      "Consider a safe craft or household reuse."
    ],
    preparation: [
      "Empty and clean the item.",
      "Keep it dry and separate by plastic type when possible."
    ],
    buyer: "Plastic scrap dealer"
  },

  Paper: {
    steps: [
      "Keep the paper clean and dry.",
      "Remove plastic, metal and other non-paper attachments where practical.",
      "Flatten boxes and bundle loose paper.",
      "Place it in an accepted paper recycling collection."
    ],
    precautions: [
      "Do not mix wet or food-contaminated paper with clean paper.",
      "Keep paper away from fire and moisture."
    ],
    reuse: [
      "Use it for packing or craft projects.",
      "Reuse blank sides for notes."
    ],
    preparation: [
      "Keep dry and bundle neatly.",
      "Remove non-paper attachments."
    ],
    buyer: "Paper scrap dealer"
  },

  Metal: {
    steps: [
      "Empty and clean the item if it contained food or liquid.",
      "Separate metal from non-metal parts where safe.",
      "Keep different metal types separate when possible.",
      "Take it to a metal collection point or scrap dealer."
    ],
    precautions: [
      "Sharp metal edges can cause cuts.",
      "Do not handle unknown chemical containers.",
      "Use gloves when handling sharp scrap."
    ],
    reuse: [
      "Reuse suitable containers or utensils.",
      "Consider repair or safe craft projects."
    ],
    preparation: [
      "Clean and dry the metal.",
      "Separate it from plastic, glass and general waste."
    ],
    buyer: "Metal scrap dealer"
  },

  Glass: {
    steps: [
      "Empty and rinse intact glass items.",
      "Separate bottle glass from ceramics, mirrors and other glass types.",
      "Use a local glass collection point if available.",
      "Follow special disposal instructions for broken glass."
    ],
    precautions: [
      "Broken glass can cause serious cuts.",
      "Never place loose broken glass in a collection bag.",
      "Wrap and label broken glass securely."
    ],
    reuse: [
      "Reuse intact jars and bottles when hygienic and suitable.",
      "Use suitable containers for storage or decoration."
    ],
    preparation: [
      "Keep intact glass separate by type.",
      "Do not mix broken glass with reusable bottles."
    ],
    buyer: "Glass recycler"
  },

  "Electronic Waste": {
    steps: [
      "Check whether the device can be repaired or reused.",
      "Back up and remove personal data where applicable.",
      "Remove batteries only if designed to be safely removable.",
      "Hand the item to an authorised e-waste collection point."
    ],
    precautions: [
      "Never burn, crush or dismantle electronic devices.",
      "Do not puncture or dismantle batteries.",
      "Keep damaged or swollen batteries away from heat and seek authorised handling."
    ],
    reuse: [
      "Repair the device if economical and safe.",
      "Donate working devices after removing personal data.",
      "Use authorised parts recovery services."
    ],
    preparation: [
      "Mention whether the device works.",
      "Disclose battery damage or swelling.",
      "Remove personal data before handing it over."
    ],
    buyer: "Authorised e-waste collector"
  },

  Furniture: {
    steps: [
      "Check whether the item can be repaired.",
      "Consider donation or resale if it is usable.",
      "Separate materials only when safe and practical.",
      "Arrange bulky-waste collection if it cannot be reused."
    ],
    precautions: [
      "Watch for nails, screws, splinters and unstable parts.",
      "Use help when moving heavy furniture.",
      "Do not dismantle unstable items without proper tools."
    ],
    reuse: [
      "Repair and repaint where practical.",
      "Reuse parts for other furniture projects.",
      "Donate usable furniture."
    ],
    preparation: [
      "Clean the item.",
      "Photograph damage and describe its condition.",
      "Mention dimensions and collection requirements."
    ],
    buyer: "Furniture refurbisher or scrap buyer"
  },

  Organic: {
    steps: [
      "Separate organic waste from plastic and other materials.",
      "Use suitable food and garden waste for composting.",
      "Mix wet materials with dry compost materials.",
      "Follow local composting or organic collection guidance."
    ],
    precautions: [
      "Do not add plastic or chemical waste to compost.",
      "Avoid attracting pests by keeping compost covered.",
      "Do not compost unsuitable meat or dairy waste in a basic home compost system."
    ],
    reuse: [
      "Make compost for plants.",
      "Use suitable dry leaves as garden mulch."
    ],
    preparation: [
      "Remove packaging and non-organic material.",
      "Keep the organic waste in a suitable container."
    ],
    buyer: ""
  },

  Other: {
    steps: [
      "Identify the material and check whether it needs special handling.",
      "Reuse or donate the item if it is still suitable.",
      "Separate different materials when practical.",
      "Use an authorised collection service when special disposal is required."
    ],
    precautions: [
      "Do not burn unknown materials.",
      "Do not pour oils, paints or chemicals into drains.",
      "Follow local hazardous-waste instructions."
    ],
    reuse: [
      "Consider donation, repair or material recovery.",
      "Reuse only when it is safe and hygienic."
    ],
    preparation: [
      "Clean the item where safe.",
      "Describe its condition and material accurately.",
      "Keep hazardous residues contained."
    ],
    buyer: "Relevant reuse or recycling buyer"
  }
};

// Build records using the existing WasteItem schema
const sampleItems = items.map(
  ([itemName, category, material, aliases, recyclable, sellable, specialNote]) => {
    const guide = categoryGuides[category];

    return {
      itemName,
      category,
      material,
      aliases,
      recyclable,
      sellable,

      disposalSteps: [
        specialNote,
        ...guide.steps
      ],

      precautions: guide.precautions,

      reuseIdeas: guide.reuse,

      sellingPreparation: sellable
        ? guide.preparation
        : [],

      buyerType: sellable
        ? guide.buyer
        : "",

      priceNote: sellable
        ? "Contact buyers for the current rate. Prices depend on material, quantity, condition and local demand."
        : "No general selling recommendation. Check for a suitable reuse or authorised collection option.",

      active: true
    };
  }
);

async function seedDatabase() {
  try {
    await connectDB();

    // Create or update the admin account
    const email = String(
      process.env.ADMIN_EMAIL || "admin@example.com"
    ).toLowerCase();

    const password =
      process.env.ADMIN_PASSWORD || "ChangeThisPassword123!";

    const passwordHash = await bcrypt.hash(password, 12);

    await User.findOneAndUpdate(
      { email },
      {
        $set: {
          name: process.env.ADMIN_NAME || "Project Admin",
          passwordHash,
          role: "admin",
          active: true
        }
      },
      { upsert: true, new: true }
    );

    console.log("Admin account ready.");

    // Insert only missing waste items.
    // Existing records are not deleted or overwritten.
    let inserted = 0;
    let existing = 0;

    for (const item of sampleItems) {
      const result = await WasteItem.findOneAndUpdate(
        { itemName: item.itemName },
        { $setOnInsert: item },
        { upsert: true, new: true }
      );

      if (result) {
        // Check whether it existed before the upsert
        const count = await WasteItem.countDocuments({
          itemName: item.itemName
        });

        if (count === 1) {
          inserted++;
        }
      }
    }

    console.log(`Seed processed ${sampleItems.length} waste guides.`);

    // Demonstration agency - clearly marked as unverified
    await Agency.findOneAndUpdate(
      { name: "Sample Recycling Point (Demo)" },
      {
        $setOnInsert: {
          name: "Sample Recycling Point (Demo)",
          address: "Demonstration record – replace with a verified local address",
          phone: "",
          location: {
            type: "Point",
            coordinates: [76.6548, 10.7867]
          },
          acceptedMaterials: ["Plastic", "Paper", "Metal"],
          buyingPriceNote:
            "Demo record only. Confirm accepted materials and rates before use.",
          source: "admin",
          verified: false,
          active: true
        }
      },
      { upsert: true }
    );

    const total = await WasteItem.countDocuments({ active: true });

    console.log("--------------------------------");
    console.log("EcoLoop seed completed!");
    console.log(`Waste guides in database: ${total}`);
    console.log("--------------------------------");

  } catch (error) {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedDatabase();
