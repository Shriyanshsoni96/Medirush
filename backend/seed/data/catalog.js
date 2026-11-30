/**
 * Development seed catalog. Products are common Indian over-the-counter items;
 * MRPs, selling prices and GST rates are realistic but ILLUSTRATIVE — not a price list.
 * Descriptions describe the product only; they are not medical advice.
 */

export const categories = [
  { slug: 'pain-relief', name: 'Pain Relief', icon: 'pill', sortOrder: 1, description: 'Tablets, balms, gels and sprays' },
  { slug: 'cold-and-cough', name: 'Cold and Cough', icon: 'thermometer', sortOrder: 2, description: 'Syrups, lozenges, rubs and nasal sprays' },
  { slug: 'vitamins-and-supplements', name: 'Vitamins and Supplements', icon: 'sparkles', sortOrder: 3, description: 'Multivitamins, minerals and nutrition' },
  { slug: 'first-aid', name: 'First Aid', icon: 'cross', sortOrder: 4, description: 'Antiseptics, bandages and dressings' },
  { slug: 'digestive-health', name: 'Digestive Health', icon: 'leaf', sortOrder: 5, description: 'Antacids, ORS and digestive aids' },
  { slug: 'personal-care', name: 'Personal Care', icon: 'heart', sortOrder: 6, description: 'Hygiene, oral and skin care' },
];

// [category, name, genericName, manufacturer, form, packSize, mrp, sellingPrice, gstRate, hsnCode, rx, tags, description]
const rows = [
  // Pain Relief
  ['pain-relief', 'Dolo 650 Tablet', 'Paracetamol 650 mg', 'Micro Labs', 'TABLET', 'Strip of 15 tablets', 34, 30.5, 5, '3004', false, ['fever', 'paracetamol'], 'Paracetamol tablet commonly used for fever and mild pain. Read the label before use.'],
  ['pain-relief', 'Crocin Advance 500 Tablet', 'Paracetamol 500 mg', 'Haleon', 'TABLET', 'Strip of 20 tablets', 40, 36, 5, '3004', false, ['fever', 'paracetamol'], 'Fast-dissolving paracetamol tablet for headache and fever.'],
  ['pain-relief', 'Saridon Tablet', 'Paracetamol + Propyphenazone + Caffeine', 'Bayer', 'TABLET', 'Strip of 10 tablets', 45, 42, 5, '3004', false, ['headache'], 'Combination tablet used for headache relief.'],
  ['pain-relief', 'Combiflam Tablet', 'Ibuprofen 400 mg + Paracetamol 325 mg', 'Sanofi', 'TABLET', 'Strip of 20 tablets', 48, 43, 5, '3004', false, ['ibuprofen', 'body pain'], 'Ibuprofen and paracetamol combination for body ache.'],
  ['pain-relief', 'Volini Pain Relief Spray', 'Diclofenac diethylamine + Methyl salicylate + Menthol', 'Sun Pharma', 'SPRAY', '40 g spray', 195, 175, 5, '3004', false, ['spray', 'muscle pain'], 'Topical spray for muscle and joint pain.'],
  ['pain-relief', 'Moov Pain Relief Cream', 'Diclofenac + Menthol + Methyl salicylate', 'Reckitt', 'CREAM', '50 g tube', 199, 179, 5, '3004', false, ['back pain', 'cream'], 'Topical cream for back and joint pain.'],
  ['pain-relief', 'Iodex Ultra Gel', 'Diclofenac + Menthol + Methyl salicylate', 'Haleon', 'GEL', '30 g tube', 125, 112, 5, '3004', false, ['gel', 'sprain'], 'Non-greasy gel for sprains and muscle pain.'],
  ['pain-relief', 'Zandu Balm', 'Menthol + Camphor + Wintergreen oil', 'Emami', 'OINTMENT', '25 ml jar', 135, 120, 5, '3004', false, ['balm', 'headache'], 'Ayurvedic balm for headache and body ache.'],
  ['pain-relief', 'Disprin Regular Tablet', 'Aspirin 350 mg', 'Reckitt', 'TABLET', 'Strip of 10 tablets', 12, 11, 5, '3004', false, ['aspirin', 'soluble'], 'Soluble aspirin tablet for headache.'],
  ['pain-relief', 'Amrutanjan Pain Balm', 'Camphor + Menthol + Eucalyptus oil', 'Amrutanjan', 'OINTMENT', '8 ml jar', 45, 42, 5, '3004', false, ['balm'], 'Classic pain balm for headache and cold.'],

  // Cold and Cough
  ['cold-and-cough', 'Vicks VapoRub', 'Menthol + Camphor + Eucalyptus oil', 'Procter & Gamble', 'OINTMENT', '50 ml jar', 165, 150, 5, '3004', false, ['blocked nose', 'rub'], 'Topical vapour rub for blocked nose and cold.'],
  ['cold-and-cough', 'Strepsils Honey & Lemon Lozenges', 'Amylmetacresol + Dichlorobenzyl alcohol', 'Reckitt', 'LOZENGE', 'Pack of 8 lozenges', 45, 42, 5, '3004', false, ['sore throat', 'lozenge'], 'Medicated lozenges for sore throat.'],
  ['cold-and-cough', 'Honitus Cough Syrup', 'Herbal formulation', 'Dabur', 'SYRUP', '100 ml bottle', 115, 104, 5, '3004', false, ['cough', 'herbal'], 'Ayurvedic cough syrup with honey and tulsi.'],
  ['cold-and-cough', 'Himalaya Koflet Syrup', 'Herbal formulation', 'Himalaya Wellness', 'SYRUP', '100 ml bottle', 110, 99, 5, '3004', false, ['cough', 'herbal'], 'Herbal cough syrup.'],
  ['cold-and-cough', 'Otrivin Oxy Nasal Spray', 'Xylometazoline 0.1%', 'Haleon', 'SPRAY', '10 ml spray', 110, 99, 5, '3004', false, ['blocked nose', 'nasal spray'], 'Nasal decongestant spray. Follow pack directions.'],
  ['cold-and-cough', 'Sinarest Tablet', 'Paracetamol + Phenylephrine + Chlorpheniramine', 'Centaur', 'TABLET', 'Strip of 10 tablets', 70, 63, 5, '3004', false, ['cold'], 'Combination tablet for common cold symptoms.'],
  ['cold-and-cough', 'Cofsils Lozenges', 'Herbal lozenges', 'Cipla Health', 'LOZENGE', 'Pack of 10 lozenges', 40, 36, 5, '3004', false, ['sore throat'], 'Soothing lozenges for throat irritation.'],
  ['cold-and-cough', 'Karvol Plus Inhalant Capsules', 'Aromatic oils', 'Dr. Reddy\'s', 'CAPSULE', 'Pack of 10 capsules', 78, 70, 5, '3004', false, ['steam', 'inhalant'], 'Inhalant capsules for steam inhalation.'],
  ['cold-and-cough', 'Montair LC Tablet', 'Montelukast 10 mg + Levocetirizine 5 mg', 'Cipla', 'TABLET', 'Strip of 10 tablets', 245, 220, 5, '3004', true, ['allergy'], 'Prescription medicine. A valid prescription must be shown at delivery.'],
  ['cold-and-cough', 'Allegra 120 mg Tablet', 'Fexofenadine 120 mg', 'Sanofi', 'TABLET', 'Strip of 10 tablets', 228, 205, 5, '3004', true, ['allergy'], 'Prescription medicine. A valid prescription must be shown at delivery.'],

  // Vitamins and Supplements
  ['vitamins-and-supplements', 'Revital H Men Capsules', 'Multivitamin + Ginseng', 'Sun Pharma', 'CAPSULE', 'Bottle of 30 capsules', 360, 324, 5, '2106', false, ['multivitamin'], 'Daily multivitamin with ginseng.'],
  ['vitamins-and-supplements', 'Becosules Capsules', 'Vitamin B complex + Vitamin C', 'Pfizer', 'CAPSULE', 'Strip of 20 capsules', 55, 50, 5, '3004', false, ['vitamin b'], 'B-complex with vitamin C capsules.'],
  ['vitamins-and-supplements', 'Limcee Vitamin C Chewable', 'Ascorbic acid 500 mg', 'Abbott', 'TABLET', 'Strip of 15 tablets', 26, 24, 5, '3004', false, ['vitamin c', 'chewable'], 'Orange-flavoured chewable vitamin C.'],
  ['vitamins-and-supplements', 'Supradyn Daily Multivitamin', 'Multivitamin + Minerals', 'Bayer', 'TABLET', 'Strip of 15 tablets', 70, 64, 5, '3004', false, ['multivitamin'], 'Multivitamin and multimineral tablet.'],
  ['vitamins-and-supplements', 'Shelcal 500 Tablet', 'Calcium 500 mg + Vitamin D3', 'Torrent', 'TABLET', 'Strip of 15 tablets', 122, 110, 5, '3004', false, ['calcium', 'vitamin d'], 'Calcium with vitamin D3.'],
  ['vitamins-and-supplements', 'Neurobion Forte Tablet', 'Vitamin B1 + B6 + B12', 'Procter & Gamble', 'TABLET', 'Strip of 30 tablets', 40, 37, 5, '3004', false, ['vitamin b12'], 'Vitamin B complex tablet.'],
  ['vitamins-and-supplements', 'Zincovit Tablet', 'Multivitamin + Zinc', 'Apex Labs', 'TABLET', 'Strip of 15 tablets', 110, 99, 5, '3004', false, ['zinc', 'multivitamin'], 'Multivitamin with zinc and grape seed extract.'],
  ['vitamins-and-supplements', 'Evion 400 Capsule', 'Vitamin E 400 mg', 'Procter & Gamble', 'CAPSULE', 'Strip of 10 capsules', 35, 32, 5, '3004', false, ['vitamin e'], 'Vitamin E capsules.'],
  ['vitamins-and-supplements', 'Ensure Vanilla Nutrition Powder', 'Complete nutrition powder', 'Abbott', 'POWDER', '400 g jar', 750, 699, 5, '2106', false, ['nutrition', 'protein'], 'Balanced adult nutrition drink powder.'],
  ['vitamins-and-supplements', 'Protinex Original Powder', 'Protein supplement', 'Danone', 'POWDER', '250 g jar', 499, 459, 5, '2106', false, ['protein'], 'Protein-rich nutritional supplement.'],

  // First Aid
  ['first-aid', 'Band-Aid Assorted Bandages', 'Adhesive bandages', 'Kenvue', 'BANDAGE', 'Pack of 20 strips', 60, 55, 5, '3005', false, ['bandage', 'cuts'], 'Assorted adhesive bandages for minor cuts.'],
  ['first-aid', 'Dettol Antiseptic Liquid', 'Chloroxylenol 4.8%', 'Reckitt', 'LIQUID', '250 ml bottle', 190, 175, 5, '3808', false, ['antiseptic'], 'Antiseptic liquid for first aid and personal hygiene.'],
  ['first-aid', 'Savlon Antiseptic Liquid', 'Chlorhexidine + Cetrimide', 'ITC', 'LIQUID', '200 ml bottle', 104, 95, 5, '3808', false, ['antiseptic'], 'Antiseptic liquid for cuts and wounds.'],
  ['first-aid', 'Betadine 10% Ointment', 'Povidone-iodine 10%', 'Win-Medicare', 'OINTMENT', '20 g tube', 129, 118, 5, '3004', false, ['antiseptic', 'wound'], 'Antiseptic ointment for minor wounds.'],
  ['first-aid', 'Soframycin Skin Cream', 'Framycetin sulphate 1%', 'Sanofi', 'CREAM', '30 g tube', 96, 87, 5, '3004', false, ['wound', 'cream'], 'Topical cream for minor cuts and burns.'],
  ['first-aid', 'Burnol Cream', 'Aminacrine + Cetrimide', 'Dr. Morepen', 'CREAM', '20 g tube', 60, 55, 5, '3004', false, ['burns'], 'Cream for minor burns.'],
  ['first-aid', 'Hansaplast Crepe Bandage 10 cm', 'Elastic crepe bandage', 'Beiersdorf', 'BANDAGE', '1 roll (10 cm x 4 m)', 210, 189, 5, '3005', false, ['bandage', 'sprain'], 'Elastic crepe bandage for support.'],
  ['first-aid', 'Surgical Absorbent Cotton', 'Absorbent cotton wool', 'Generic', 'OTHER', '100 g roll', 85, 76, 5, '3005', false, ['cotton'], 'Absorbent cotton roll for first aid.'],
  ['first-aid', 'Dr Trust Digital Thermometer', 'Digital thermometer', 'Dr Trust', 'DEVICE', '1 unit', 349, 299, 5, '9025', false, ['thermometer', 'device'], 'Digital thermometer with beep alert.'],
  ['first-aid', '3M Micropore Surgical Tape', 'Paper surgical tape 1 inch', '3M', 'BANDAGE', '1 roll', 105, 95, 5, '3005', false, ['tape'], 'Gentle paper tape for dressings.'],

  // Digestive Health
  ['digestive-health', 'Digene Antacid Gel Mint', 'Magnesium hydroxide + Aluminium hydroxide + Simethicone', 'Abbott', 'SUSPENSION', '200 ml bottle', 150, 138, 5, '3004', false, ['acidity', 'antacid'], 'Antacid gel for acidity and gas.'],
  ['digestive-health', 'Eno Fruit Salt Lemon', 'Sodium bicarbonate + Citric acid', 'Haleon', 'POWDER', '100 g bottle', 150, 139, 5, '3004', false, ['acidity'], 'Effervescent antacid powder.'],
  ['digestive-health', 'Gelusil MPS Liquid', 'Aluminium hydroxide + Magnesium hydroxide + Simethicone', 'Pfizer', 'SUSPENSION', '200 ml bottle', 145, 132, 5, '3004', false, ['acidity', 'antacid'], 'Antacid liquid for acidity and gas.'],
  ['digestive-health', 'Electral ORS Powder', 'Oral rehydration salts (WHO formula)', 'FDC', 'SACHET', '21.8 g sachet', 22, 21, 5, '3004', false, ['ors', 'hydration'], 'Oral rehydration salts sachet.'],
  ['digestive-health', 'Sat-Isabgol Husk', 'Psyllium husk', 'Sidhpur Sat-Isabgol', 'POWDER', '100 g pack', 160, 145, 5, '1211', false, ['fibre'], 'Natural psyllium husk fibre.'],
  ['digestive-health', 'Pudin Hara Pearls', 'Mint oil', 'Dabur', 'CAPSULE', 'Pack of 10 pearls', 30, 28, 5, '3004', false, ['gas', 'herbal'], 'Mint oil pearls for gas and indigestion.'],
  ['digestive-health', 'Hajmola Regular', 'Ayurvedic digestive tablets', 'Dabur', 'TABLET', 'Bottle of 120 tablets', 70, 63, 5, '3004', false, ['digestive'], 'Ayurvedic digestive tablets.'],
  ['digestive-health', 'Cremaffin Plus Syrup', 'Liquid paraffin + Milk of magnesia + Sodium picosulfate', 'Abbott', 'SYRUP', '225 ml bottle', 260, 235, 5, '3004', false, ['constipation'], 'Laxative syrup. Follow pack directions.'],
  ['digestive-health', 'Pan 40 Tablet', 'Pantoprazole 40 mg', 'Alkem', 'TABLET', 'Strip of 15 tablets', 155, 140, 5, '3004', true, ['acidity'], 'Prescription medicine. A valid prescription must be shown at delivery.'],
  ['digestive-health', 'Enterogermina Oral Suspension', 'Bacillus clausii spores', 'Sanofi', 'SUSPENSION', 'Pack of 5 x 5 ml', 305, 275, 5, '3004', false, ['probiotic'], 'Probiotic oral suspension.'],

  // Personal Care
  ['personal-care', 'Himalaya Purifying Neem Face Wash', 'Neem + Turmeric', 'Himalaya Wellness', 'LIQUID', '150 ml tube', 210, 189, 5, '3304', false, ['face wash', 'neem'], 'Soap-free herbal face wash.'],
  ['personal-care', 'Dettol Original Soap', 'Antibacterial soap', 'Reckitt', 'OTHER', 'Pack of 3 x 125 g', 165, 149, 5, '3401', false, ['soap'], 'Antibacterial bathing soap.'],
  ['personal-care', 'Colgate Strong Teeth Toothpaste', 'Calcium-boost toothpaste', 'Colgate-Palmolive', 'OTHER', '200 g tube', 125, 112, 5, '3306', false, ['toothpaste', 'oral care'], 'Cavity-protection toothpaste.'],
  ['personal-care', 'Sensodyne Fresh Gel Toothpaste', 'Potassium nitrate toothpaste', 'Haleon', 'GEL', '75 g tube', 160, 149, 5, '3306', false, ['toothpaste', 'sensitivity'], 'Toothpaste for sensitive teeth.'],
  ['personal-care', 'Listerine Cool Mint Mouthwash', 'Essential oils mouthwash', 'Kenvue', 'LIQUID', '250 ml bottle', 215, 195, 5, '3306', false, ['mouthwash', 'oral care'], 'Antiseptic mouthwash.'],
  ['personal-care', 'Nivea Soft Light Moisturising Cream', 'Moisturising cream', 'Beiersdorf', 'CREAM', '100 ml jar', 315, 284, 5, '3304', false, ['moisturiser', 'skin care'], 'Light moisturising cream for face and body.'],
  ['personal-care', 'Whisper Ultra Clean XL Pads', 'Sanitary pads', 'Procter & Gamble', 'OTHER', 'Pack of 30 pads', 399, 359, 0, '9619', false, ['sanitary pads', 'women'], 'XL sanitary pads with wings.'],
  ['personal-care', 'Dettol Hand Sanitizer', 'Ethyl alcohol 70%', 'Reckitt', 'LIQUID', '200 ml bottle', 100, 90, 5, '3808', false, ['sanitizer'], 'Alcohol-based hand sanitizer.'],
  ['personal-care', 'Vaseline Original Petroleum Jelly', 'White petroleum jelly', 'Hindustan Unilever', 'GEL', '85 g jar', 130, 117, 5, '2712', false, ['skin care', 'dry skin'], 'Pure petroleum jelly for dry skin.'],
  ['personal-care', 'Head & Shoulders Anti-Dandruff Shampoo', 'Zinc pyrithione shampoo', 'Procter & Gamble', 'LIQUID', '340 ml bottle', 380, 349, 5, '3305', false, ['shampoo', 'dandruff'], 'Anti-dandruff shampoo.'],
];

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/**
 * Generic pack illustrations (no brand artwork), served by the customer app from
 * customer-app/public/images/medicines/. Keep in sync with FORM_IMAGE in its catalog components.
 */
export const FORM_IMAGE = {
  TABLET: 'tablet',
  CAPSULE: 'capsule',
  SYRUP: 'bottle',
  SUSPENSION: 'bottle',
  LIQUID: 'bottle',
  DROPS: 'bottle',
  SPRAY: 'spray',
  GEL: 'tube',
  CREAM: 'tube',
  OINTMENT: 'jar',
  POWDER: 'powder',
  SACHET: 'powder',
  LOZENGE: 'lozenge',
  BANDAGE: 'bandage',
  DEVICE: 'device',
  OTHER: 'box',
};

export const medicines = rows.map(
  ([category, name, genericName, manufacturer, form, packSize, mrp, sellingPrice, gstRate, hsnCode, rx, tags, description]) => ({
    categorySlug: category,
    name,
    slug: slugify(name),
    genericName,
    manufacturer,
    form,
    packSize,
    mrp,
    sellingPrice,
    gstRate,
    hsnCode,
    requiresPrescription: rx,
    tags,
    description,
    images: [`/images/medicines/${FORM_IMAGE[form] ?? 'box'}.svg`],
  })
);

/** Shopping collections (NOT prescriptions or recommendations). Items reference medicine slugs. */
export const templates = [
  {
    slug: 'first-aid-essentials',
    image: '/images/collections/first-aid-essentials.svg',
    name: 'First Aid Essentials',
    description: 'Stock a home first-aid kit in one tap.',
    sortOrder: 1,
    items: [
      ['band-aid-assorted-bandages', 1],
      ['dettol-antiseptic-liquid', 1],
      ['betadine-10-ointment', 1],
      ['hansaplast-crepe-bandage-10-cm', 1],
      ['3m-micropore-surgical-tape', 1],
      ['surgical-absorbent-cotton', 1],
      ['dr-trust-digital-thermometer', 1],
    ],
  },
  {
    slug: 'personal-care-essentials',
    image: '/images/collections/personal-care-essentials.svg',
    name: 'Personal Care Essentials',
    description: 'Everyday hygiene and self-care staples.',
    sortOrder: 2,
    items: [
      ['himalaya-purifying-neem-face-wash', 1],
      ['dettol-original-soap', 1],
      ['colgate-strong-teeth-toothpaste', 1],
      ['listerine-cool-mint-mouthwash', 1],
      ['dettol-hand-sanitizer', 1],
      ['vaseline-original-petroleum-jelly', 1],
    ],
  },
  {
    slug: 'daily-healthcare-essentials',
    image: '/images/collections/daily-healthcare-essentials.svg',
    name: 'Daily Healthcare Essentials',
    description: 'Commonly kept household health products.',
    sortOrder: 3,
    items: [
      ['dolo-650-tablet', 1],
      ['electral-ors-powder', 3],
      ['vicks-vaporub', 1],
      ['digene-antacid-gel-mint', 1],
      ['limcee-vitamin-c-chewable', 2],
      ['becosules-capsules', 1],
    ],
  },
];
