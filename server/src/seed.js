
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
  ["Paint Can", "Other", "Metal and paint residue", ["empty paint tin", "paint container"], false, true, "Keep paint residue contained. Follow local hazardous-waste instructions; do not pour paint into drains."],

  // ADDITIONAL PLASTIC (10) — brings Plastic to 20
  ["Shampoo Bottle", "Plastic", "HDPE", ["empty shampoo bottle", "conditioner bottle"], true, true, "Empty and rinse the bottle. Keep the pump separate because it may contain mixed materials."],
  ["Detergent Bottle", "Plastic", "HDPE", ["laundry detergent container", "cleaning liquid bottle"], true, true, "Use up the contents safely and rinse only when appropriate. Do not mix leftover cleaning chemicals."],
  ["Plastic Food Wrapper", "Plastic", "Multilayer plastic", ["snack wrapper", "chips packet"], false, false, "Most multilayer snack wrappers are not accepted in ordinary plastic recycling. Keep separate and check for a specialist collection programme."],
  ["Plastic Water Can", "Plastic", "PET or polycarbonate", ["large water jar", "water dispenser bottle"], true, true, "Return a reusable water can to its supplier where possible. For damaged cans, check the resin type and local acceptance."],
  ["Plastic Crate", "Plastic", "HDPE or PP", ["milk crate", "storage crate"], true, true, "Reuse or return the crate if it belongs to a supplier. Otherwise clean it and ask a recycler to confirm the plastic type."],
  ["Plastic Drum", "Plastic", "HDPE", ["plastic barrel", "storage drum"], true, true, "Do not handle drums that held unknown chemicals. Empty and clean only if the previous contents are known and safe."],
  ["Plastic Hanger", "Plastic", "Mixed plastic", ["clothes hanger", "plastic coat hanger"], false, true, "Reuse intact hangers. Separate metal hooks if easy and safe; mixed-material hangers may not be accepted by all recyclers."],
  ["Plastic Mat", "Plastic", "Mixed plastic", ["plastic floor mat", "PVC mat"], false, true, "Clean and dry the mat. Check its material because PVC and mixed-material mats may need a specialist recycler."],
  ["Plastic Garden Pot", "Plastic", "PP or HDPE", ["nursery pot", "plant pot"], true, true, "Remove soil and plant residue. Reuse nursery pots or check whether the recycler accepts the plastic type."],
  ["Plastic Water Tank", "Plastic", "HDPE", ["overhead plastic tank", "storage water tank"], true, true, "Arrange safe removal of large tanks. Do not cut or dismantle a tank at height; ask a suitable plastic recycler about collection."],

  // ADDITIONAL PAPER (8) — brings Paper to 15
  ["Textbook", "Paper", "Paper", ["old textbook", "school book"], true, true, "Donate usable books first. For damaged books, remove hard covers or non-paper binding only if the recycler requests it."],
  ["Paperback Book", "Paper", "Paper", ["old paperback", "novel"], true, true, "Donate or exchange readable books. Keep damaged paper books dry for paper recovery."],
  ["Paper Envelope", "Paper", "Paper", ["mail envelope", "office envelope"], true, true, "Remove plastic windows or metallic decorations when practical. Check whether windowed envelopes are accepted."],
  ["Paper Receipt", "Paper", "Thermal paper", ["billing receipt", "thermal receipt"], false, false, "Thermal receipts may contain chemical coatings and are often excluded from paper recycling. Follow local waste instructions."],
  ["Paper Cup", "Paper", "Paper with lining", ["disposable paper cup", "tea cup"], false, false, "Many disposable paper cups have a plastic lining. Keep separate and check for a dedicated collection option."],
  ["Paper Plate", "Paper", "Paper with possible coating", ["disposable plate", "paper dinner plate"], false, false, "Food-soiled or coated plates may not be accepted with clean paper. Compost only if the plate is confirmed suitable for composting."],
  ["Corrugated Cardboard", "Paper", "Corrugated cardboard", ["shipping carton", "corrugated box"], true, true, "Flatten and keep dry. Remove plastic strapping, foam and excessive tape."],
  ["Paper Calendar", "Paper", "Paper", ["old calendar", "wall calendar"], true, true, "Remove metal spirals, plastic hangers and other non-paper parts before paper recycling."],

  // ADDITIONAL METAL (8) — brings Metal to 14
  ["Aluminium Foil", "Metal", "Aluminium", ["kitchen foil", "used aluminium foil"], true, true, "Remove food residue and keep clean foil separate. Very small or heavily soiled pieces may not be accepted."],
  ["Aluminium Cookware", "Metal", "Aluminium", ["old aluminium pot", "aluminium pan"], true, true, "Clean the cookware and separate non-metal handles where practical. Do not sell cookware with unknown chemical contamination."],
  ["Brass Fittings", "Metal", "Brass", ["brass tap", "brass plumbing fitting"], true, true, "Separate brass from other scrap where possible. Ensure fittings are disconnected safely before handing them to a buyer."],
  ["Steel Utensil", "Metal", "Stainless steel", ["steel bowl", "steel spoon"], true, true, "Clean and bundle stainless-steel utensils separately from aluminium and other metals."],
  ["Metal Roofing Sheet", "Metal", "Steel or aluminium", ["tin roofing sheet", "GI sheet"], true, true, "Handle sheet edges carefully because they can be sharp. Identify the metal and arrange safe transport."],
  ["Iron Gate", "Metal", "Iron or steel", ["old metal gate", "steel gate"], true, true, "Arrange help or suitable lifting equipment for heavy gates. Remove attached non-metal parts only when safe."],
  ["Metal Bicycle Parts", "Metal", "Mixed metal", ["cycle scrap", "bicycle frame parts"], true, true, "Reuse or repair usable parts first. Separate rubber, plastic and metal components where practical."],
  ["Stainless Steel Sink", "Metal", "Stainless steel", ["old kitchen sink", "steel sink"], true, true, "Remove plumbing connections safely and keep the stainless-steel sink separate from attached fittings."],

  // ADDITIONAL GLASS (5) — brings Glass to 10
  ["Glass Beverage Bottle", "Glass", "Container glass", ["soft drink glass bottle", "beer bottle"], true, true, "Return refillable bottles through the supplier where possible. Otherwise empty, rinse and follow local colour-sorting rules."],
  ["Glass Medicine Bottle", "Glass", "Container glass", ["medicine vial", "syrup bottle"], false, false, "Do not reuse medicine containers for food. Follow pharmacy or local collection instructions, especially if residue remains."],
  ["Mirror", "Glass", "Coated flat glass", ["mirror glass", "broken mirror"], false, false, "Mirrors are not usually accepted with bottle glass. Protect sharp edges and ask a specialist or local waste service."],
  ["Ceramic Cup", "Glass", "Ceramic", ["porcelain cup", "broken ceramic mug"], false, false, "Ceramics are not container glass and can contaminate glass recycling. Wrap broken pieces securely and follow local disposal guidance."],
  ["Glass Tabletop", "Glass", "Flat or tempered glass", ["glass table top", "tempered glass panel"], false, true, "Keep separate from bottles and jars. Tempered or laminated glass needs a specialist handler; protect edges during transport."],

  // ADDITIONAL ELECTRONIC WASTE (15) — brings Electronic Waste to 23
  ["Tablet", "Electronic Waste", "E-waste", ["old tablet", "broken tablet"], true, true, "Back up and erase personal data, remove accounts and hand the device to an authorised e-waste collector."],
  ["Television", "Electronic Waste", "E-waste", ["old TV", "broken television"], true, true, "Do not open the television. Arrange collection through an authorised e-waste channel; older display types may require special handling."],
  ["Computer Monitor", "Electronic Waste", "E-waste", ["LCD monitor", "LED monitor"], true, true, "Do not dismantle the display. Protect the screen and use an authorised e-waste collection service."],
  ["Printer", "Electronic Waste", "E-waste", ["old printer", "broken printer"], true, true, "Remove personal documents from memory if applicable. Keep ink or toner cartridges contained and follow the collector's instructions."],
  ["Printer Cartridge", "Electronic Waste", "Consumable electronic component", ["ink cartridge", "toner cartridge"], true, true, "Keep cartridges sealed to prevent leaks. Use manufacturer take-back or an accepted cartridge collection programme."],
  ["Wi-Fi Router", "Electronic Waste", "E-waste", ["old router", "broadband modem"], true, true, "Reset the device and remove stored account details where possible. Send it to an authorised e-waste collector."],
  ["Set-Top Box", "Electronic Waste", "E-waste", ["DTH box", "cable TV box"], true, true, "Return leased equipment to the service provider. Otherwise erase account information where possible and use an authorised collector."],
  ["Power Bank", "Electronic Waste", "Lithium-ion battery and electronics", ["portable charger", "damaged power bank"], true, false, "Do not puncture, crush or open it. If swollen, hot or damaged, keep it away from heat and seek authorised battery handling."],
  ["Laptop Battery", "Electronic Waste", "Lithium-ion battery", ["notebook battery", "removable laptop battery"], true, false, "Never dismantle, puncture or burn the battery. Cover exposed terminals where safe and use an authorised battery collection point."],
  ["Mobile Phone Battery", "Electronic Waste", "Lithium-ion battery", ["phone battery", "replacement mobile battery"], true, false, "Do not place in household waste or scrap piles. Protect terminals from short circuits and use an authorised battery collection service."],
  ["Desktop Motherboard", "Electronic Waste", "Printed circuit board", ["computer motherboard", "PC board"], true, true, "Do not burn or chemically process circuit boards. Hand them intact to an authorised e-waste recycler."],
  ["Computer RAM", "Electronic Waste", "Electronic component", ["memory module", "RAM stick"], true, true, "Keep components dry and avoid bending contacts. Use an authorised e-waste recycler or a legitimate parts-reuse channel."],
  ["Hard Disk Drive", "Electronic Waste", "Electronic component", ["HDD", "computer hard drive"], true, true, "Securely erase or physically destroy data through a trusted service before recycling. Do not discard storage devices with personal data."],
  ["Electric Fan", "Electronic Waste", "Electrical appliance", ["table fan", "ceiling fan"], true, true, "Unplug before handling. Do not dismantle the motor or wiring unless qualified; use an authorised e-waste collection service."],
  ["Electric Kettle", "Electronic Waste", "Electrical appliance", ["old kettle", "broken electric kettle"], true, true, "Unplug and allow it to cool. Keep electrical parts intact and hand the appliance to an authorised e-waste collector."],

  // ADDITIONAL FURNITURE (5) — brings Furniture to 9
  ["Wooden Door", "Furniture", "Wood", ["old door", "wooden door panel"], false, true, "Reuse or donate a usable door. Check for nails, glass and coatings before arranging reuse or material recovery."],
  ["Wooden Cupboard", "Furniture", "Wood and mixed fittings", ["old wardrobe", "wooden cabinet"], false, true, "Donate or repair if usable. Empty it before moving and arrange help for heavy furniture."],
  ["Plastic Storage Cabinet", "Furniture", "Mixed plastic", ["plastic cupboard", "plastic drawer unit"], true, true, "Clean the cabinet and identify its plastic type if marked. Separate metal fittings when safe and practical."],
  ["Office Desk", "Furniture", "Wood and metal", ["computer table", "work desk"], false, true, "Donate or repair if usable. Separate wood and metal only when safe; describe the dimensions for collection."],
  ["Bookshelf", "Furniture", "Wood or engineered board", ["book rack", "wooden shelf"], false, true, "Reuse or donate a stable shelf. Keep damaged engineered boards separate and avoid breaking them indoors."],

  // ADDITIONAL ORGANIC (10) — brings Organic to 15
  ["Cooked Rice", "Organic", "Food waste", ["leftover rice", "rice scraps"], true, false, "Compost only in a suitable managed system. Keep it covered because cooked food can attract pests; do not leave it exposed."],
  ["Bread and Bakery Waste", "Organic", "Food waste", ["stale bread", "old bread"], true, false, "Use safe, unspoiled food first where appropriate. Compost small amounts in a managed system and keep pests away."],
  ["Eggshells", "Organic", "Calcium-rich organic matter", ["egg shells", "crushed eggshell"], true, false, "Rinse if needed, dry and crush before adding small amounts to compost. They break down slowly."],
  ["Coconut Shell", "Organic", "Coconut biomass", ["dry coconut shell", "copra shell"], true, true, "Keep dry and separate from food waste. It may be suitable for biomass use or specialist coir and coconut processing."],
  ["Coconut Husk", "Organic", "Coir biomass", ["coconut fibre", "coir waste"], true, true, "Keep free of plastic and chemicals. Reuse as garden mulch or send to a coir processor where available."],
  ["Coffee Husk", "Organic", "Agricultural biomass", ["coffee skin", "coffee processing waste"], true, true, "Keep dry and free from contaminants. Use only through a suitable composting or agricultural biomass programme."],
  ["Flower Waste", "Organic", "Plant matter", ["wilted flowers", "temple flower waste"], true, false, "Remove plastic thread, foil and decorations. Compost suitable flowers or use an organised flower-waste programme."],
  ["Grass Clippings", "Organic", "Garden waste", ["lawn clippings", "cut grass"], true, false, "Compost in thin layers mixed with dry leaves. Avoid adding grass treated recently with chemicals unless the product guidance permits it."],
  ["Small Branches and Twigs", "Organic", "Wood and garden waste", ["tree twigs", "pruned branches"], true, false, "Keep separate from general waste. Chop only with suitable tools and use for compost browns, mulch or approved green-waste collection."],
  ["Animal Manure", "Organic", "Animal waste", ["cow dung", "farm manure"], true, false, "Compost or process through a suitable managed system before use. Avoid direct handling and follow hygiene precautions."],

  // ADDITIONAL OTHER MATERIALS (9) — brings Other to 14
  ["Cotton Clothing", "Other", "Cotton textile", ["old cotton clothes", "cotton fabric"], false, true, "Donate clean wearable clothing. Keep damaged fabric dry and check for a textile collection or reuse programme."],
  ["Polyester Clothing", "Other", "Synthetic textile", ["old synthetic clothes", "polyester fabric"], false, true, "Donate wearable clothing. Synthetic textiles need a suitable textile recovery channel and should not be burned."],
  ["Curtains", "Other", "Textile", ["old curtain", "window curtain"], false, true, "Wash and donate usable curtains. Keep damaged textiles separate and check local textile collection options."],
  ["School Bag", "Other", "Mixed textile and plastic", ["old backpack", "damaged school bag"], false, true, "Donate a usable bag. For damaged bags, separate components only if a recycler accepts them."],
  ["Rubber Slippers", "Other", "Rubber or EVA", ["old slippers", "worn flip flops"], false, true, "Donate only if clean and usable. Otherwise check for a footwear or rubber recovery programme; do not burn."],
  ["Used Engine Oil", "Other", "Used lubricating oil", ["waste motor oil", "old vehicle oil"], true, false, "Store in a sealed, labelled, leak-proof container. Never pour it into soil or drains; hand it to an authorised used-oil collection facility."],
  ["Pesticide Container", "Other", "Chemical-contaminated packaging", ["empty pesticide bottle", "agrochemical container"], false, false, "Do not reuse, burn, puncture or rinse into drains. Keep separate and follow the product label and authorised hazardous-container collection instructions."],
  ["Expired Medicines", "Other", "Pharmaceutical waste", ["old tablets", "expired medicine"], false, false, "Do not flush medicines or put them in ordinary recycling. Ask a pharmacy or local authorised take-back service about safe disposal."],
  ["Sanitary Waste", "Other", "Personal hygiene waste", ["used sanitary pad", "diaper waste"], false, false, "Wrap securely and place in the designated sanitary-waste stream according to local municipal instructions. Do not mix with recyclables."]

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
