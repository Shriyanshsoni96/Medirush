/**
 * Development seed accounts (Pune). All names, phones, emails and license numbers
 * are fictional. Emails use the reserved example.com domain.
 *
 * Pincodes: 411001 Camp · 411004 Deccan · 411007 Aundh · 411038 Kothrud · 411045 Baner
 */

export const admin = { name: 'MediRush Admin', email: 'admin@example.com', phone: '9000000001' };

export const customers = [
  {
    name: 'Aarav Mehta',
    email: 'aarav.mehta@example.com',
    phone: '9811100001',
    addresses: [
      { label: 'Home', line1: 'Flat 302, Shanti Heights, Karve Road', landmark: 'Near Kothrud Depot', city: 'Pune', state: 'Maharashtra', pincode: '411038', isDefault: true },
      { label: 'Office', line1: '4th Floor, Sai Business Park, FC Road', landmark: 'Opp. Fergusson College', city: 'Pune', state: 'Maharashtra', pincode: '411004' },
    ],
  },
  {
    name: 'Priya Deshpande',
    email: 'priya.deshpande@example.com',
    phone: '9811100002',
    addresses: [
      { label: 'Home', line1: 'B-12, Green Valley Society, ITI Road', landmark: 'Near Aundh Chest Hospital', city: 'Pune', state: 'Maharashtra', pincode: '411007', isDefault: true },
    ],
  },
  {
    name: 'Rohan Joshi',
    email: 'rohan.joshi@example.com',
    phone: '9811100003',
    addresses: [
      { label: 'Home', line1: '17, MG Road, Camp', landmark: 'Near Dorabjee Mall', city: 'Pune', state: 'Maharashtra', pincode: '411001', isDefault: true },
    ],
  },
];

/**
 * stockProfile drives generated inventory:
 *   full    – every catalog item, healthy stock
 *   most    – most items (a few gaps), healthy stock
 *   low     – about half the catalog, deliberately low stock (tests partial-availability messages)
 *   partial – a subset, used for the offline / pending pharmacies
 */
export const pharmacies = [
  {
    owner: { name: 'Sanjay Kulkarni', email: 'sanjeevani.kothrud@example.com', phone: '9822200001' },
    name: 'Sanjeevani Medical & General Stores',
    licenseNumber: 'MH-PUN-20B-104521',
    gstin: '27AABCS1234A1Z5',
    phone: '9822200001',
    address: { line1: 'Shop 4, Paud Road', landmark: 'Near Kothrud Bus Stand', city: 'Pune', state: 'Maharashtra', pincode: '411038' },
    servicePincodes: ['411038', '411004'],
    accountStatus: 'APPROVED',
    isOnline: true,
    stockProfile: 'full',
  },
  {
    owner: { name: 'Meera Patwardhan', email: 'deccan.wellness@example.com', phone: '9822200002' },
    name: 'Deccan Wellness Pharmacy',
    licenseNumber: 'MH-PUN-20B-118734',
    gstin: '27AADCD5678B1Z2',
    phone: '9822200002',
    address: { line1: '1185/A, Jangli Maharaj Road', landmark: 'Near Balgandharva Rangmandir', city: 'Pune', state: 'Maharashtra', pincode: '411004' },
    servicePincodes: ['411004', '411001', '411038'],
    accountStatus: 'APPROVED',
    isOnline: true,
    stockProfile: 'most',
  },
  {
    owner: { name: 'Faisal Qureshi', email: 'aundh.care@example.com', phone: '9822200003' },
    name: 'Aundh Care Chemists',
    licenseNumber: 'MH-PUN-20B-120956',
    phone: '9822200003',
    address: { line1: 'Shop 2, Parihar Chowk', landmark: 'Near Aundh Post Office', city: 'Pune', state: 'Maharashtra', pincode: '411007' },
    servicePincodes: ['411007', '411004'],
    accountStatus: 'APPROVED',
    isOnline: true,
    stockProfile: 'low',
  },
  {
    owner: { name: 'Nikhil Rao', email: 'camp.lifeline@example.com', phone: '9822200004' },
    name: 'Camp Lifeline Pharmacy',
    licenseNumber: 'MH-PUN-20B-099812',
    phone: '9822200004',
    address: { line1: '29, East Street, Camp', landmark: 'Near Westend Cinema', city: 'Pune', state: 'Maharashtra', pincode: '411001' },
    servicePincodes: ['411001'],
    accountStatus: 'APPROVED',
    isOnline: false,
    stockProfile: 'full',
  },
  {
    owner: { name: 'Kavita Jadhav', email: 'baner.healthpoint@example.com', phone: '9822200005' },
    name: 'Baner Health Point',
    licenseNumber: 'MH-PUN-20B-131478',
    phone: '9822200005',
    address: { line1: 'Shop 7, Baner Road', landmark: 'Near Balewadi Phata', city: 'Pune', state: 'Maharashtra', pincode: '411045' },
    servicePincodes: ['411045', '411007'],
    accountStatus: 'PENDING',
    isOnline: false,
    stockProfile: 'partial',
  },
];

export const riders = [
  {
    user: { name: 'Rahul Shinde', email: 'rahul.shinde@example.com', phone: '9833300001' },
    vehicleType: 'MOTORCYCLE',
    vehicleNumber: 'MH12AB1234',
    drivingLicenseNumber: 'MH1220190012345',
    servicePincodes: ['411038', '411004', '411001'],
    accountStatus: 'APPROVED',
    isOnline: true,
  },
  {
    user: { name: 'Imran Shaikh', email: 'imran.shaikh@example.com', phone: '9833300002' },
    vehicleType: 'EV_SCOOTER',
    vehicleNumber: 'MH12EV5678',
    drivingLicenseNumber: 'MH1220200067890',
    servicePincodes: ['411004', '411007', '411001'],
    accountStatus: 'APPROVED',
    isOnline: false,
  },
  {
    user: { name: 'Sneha Kulkarni', email: 'sneha.kulkarni@example.com', phone: '9833300003' },
    vehicleType: 'BICYCLE',
    servicePincodes: ['411038'],
    accountStatus: 'PENDING',
    isOnline: false,
  },
  {
    user: { name: 'Vikas Pawar', email: 'vikas.pawar@example.com', phone: '9833300004' },
    vehicleType: 'SCOOTER',
    vehicleNumber: 'MH14CD4321',
    drivingLicenseNumber: 'MH1420180054321',
    servicePincodes: ['411001'],
    accountStatus: 'SUSPENDED',
    statusReason: 'Repeated late deliveries (seed data)',
    isOnline: false,
  },
];

/**
 * Past delivered orders so "popular", "frequently ordered" and reorder have real data.
 * [customerEmail, pharmacyLicense, daysAgo, paymentMethod, [[medicineSlug, qty], ...], review?]
 */
export const pastOrders = [
  ['aarav.mehta@example.com', 'MH-PUN-20B-104521', 21, 'COD', [['dolo-650-tablet', 2], ['vicks-vaporub', 1], ['electral-ors-powder', 4]], { rating: 5, pharmacyRating: 5, riderRating: 5, comment: 'Quick delivery, well packed.' }],
  ['aarav.mehta@example.com', 'MH-PUN-20B-104521', 12, 'ONLINE', [['dolo-650-tablet', 1], ['digene-antacid-gel-mint', 1], ['limcee-vitamin-c-chewable', 2]], null],
  ['aarav.mehta@example.com', 'MH-PUN-20B-118734', 5, 'CARD', [['ensure-vanilla-nutrition-powder', 1], ['shelcal-500-tablet', 1]], { rating: 4, pharmacyRating: 4, comment: 'Good, rider called before arriving.' }],
  ['priya.deshpande@example.com', 'MH-PUN-20B-120956', 15, 'COD', [['crocin-advance-500-tablet', 1], ['strepsils-honey-and-lemon-lozenges', 2], ['honitus-cough-syrup', 1]], null],
  ['priya.deshpande@example.com', 'MH-PUN-20B-120956', 3, 'ONLINE', [['whisper-ultra-clean-xl-pads', 1], ['himalaya-purifying-neem-face-wash', 1], ['dolo-650-tablet', 1]], { rating: 5, pharmacyRating: 5, riderRating: 4 }],
  ['rohan.joshi@example.com', 'MH-PUN-20B-118734', 8, 'COD', [['electral-ors-powder', 6], ['eno-fruit-salt-lemon', 1]], null],
];
