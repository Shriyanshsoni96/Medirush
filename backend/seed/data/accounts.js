/**
 * Development seed accounts (Indore, Madhya Pradesh). All names, phones, emails and license numbers
 * are fictional. Emails use the reserved example.com domain.
 *
 * Pincodes: 452001 Rajwada · 452003 Malharganj · 452010 Vijay Nagar · 452014 Rajendra Nagar · 452016 Nipania
 */

export const admin = { name: 'MediRush Admin', email: 'admin@example.com', phone: '9000000001' };

export const customers = [
  {
    name: 'Aarav Mehta',
    email: 'aarav.mehta@example.com',
    phone: '9811100001',
    addresses: [
      { label: 'Home', line1: 'Flat 302, Shanti Heights, Scheme No. 54', landmark: 'Near C21 Mall', city: 'Indore', state: 'Madhya Pradesh', pincode: '452010', isDefault: true },
      { label: 'Office', line1: '4th Floor, Sai Business Park, MG Road', landmark: 'Near Rajwada Palace', city: 'Indore', state: 'Madhya Pradesh', pincode: '452001' },
    ],
  },
  {
    name: 'Priya Deshpande',
    email: 'priya.deshpande@example.com',
    phone: '9811100002',
    addresses: [
      { label: 'Home', line1: 'B-12, Green Valley Society, AB Road', landmark: 'Near Rajendra Nagar Railway Station', city: 'Indore', state: 'Madhya Pradesh', pincode: '452014', isDefault: true },
    ],
  },
  {
    name: 'Rohan Joshi',
    email: 'rohan.joshi@example.com',
    phone: '9811100003',
    addresses: [
      { label: 'Home', line1: '17, Juna Risala Road, Malharganj', landmark: 'Near Malharganj Police Station', city: 'Indore', state: 'Madhya Pradesh', pincode: '452003', isDefault: true },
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
    owner: { name: 'Sanjay Kulkarni', email: 'sanjeevani.vijaynagar@example.com', phone: '9822200001' },
    name: 'Sanjeevani Medical & General Stores',
    licenseNumber: 'MP-IND-20B-104521',
    gstin: '23AABCS1234A1Z5',
    phone: '9822200001',
    address: { line1: 'Shop 4, Vijay Nagar Square, AB Road', landmark: 'Near Vijay Nagar Bus Stop', city: 'Indore', state: 'Madhya Pradesh', pincode: '452010' },
    servicePincodes: ['452010', '452001'],
    accountStatus: 'APPROVED',
    isOnline: true,
    stockProfile: 'full',
  },
  {
    owner: { name: 'Meera Patwardhan', email: 'rajwada.wellness@example.com', phone: '9822200002' },
    name: 'Rajwada Wellness Pharmacy',
    licenseNumber: 'MP-IND-20B-118734',
    gstin: '23AADCD5678B1Z2',
    phone: '9822200002',
    address: { line1: '118/A, Jawahar Marg', landmark: 'Near Sarafa Bazaar', city: 'Indore', state: 'Madhya Pradesh', pincode: '452001' },
    servicePincodes: ['452001', '452003', '452010'],
    accountStatus: 'APPROVED',
    isOnline: true,
    stockProfile: 'most',
  },
  {
    owner: { name: 'Faisal Qureshi', email: 'rajendranagar.care@example.com', phone: '9822200003' },
    name: 'Rajendra Nagar Care Chemists',
    licenseNumber: 'MP-IND-20B-120956',
    phone: '9822200003',
    address: { line1: 'Shop 2, Annapurna Road', landmark: 'Near Rajendra Nagar Post Office', city: 'Indore', state: 'Madhya Pradesh', pincode: '452014' },
    servicePincodes: ['452014', '452001'],
    accountStatus: 'APPROVED',
    isOnline: true,
    stockProfile: 'low',
  },
  {
    owner: { name: 'Nikhil Rao', email: 'malharganj.lifeline@example.com', phone: '9822200004' },
    name: 'Malharganj Lifeline Pharmacy',
    licenseNumber: 'MP-IND-20B-099812',
    phone: '9822200004',
    address: { line1: '29, Malharganj Main Road', landmark: 'Near Bada Ganpati', city: 'Indore', state: 'Madhya Pradesh', pincode: '452003' },
    servicePincodes: ['452003'],
    accountStatus: 'APPROVED',
    isOnline: false,
    stockProfile: 'full',
  },
  {
    owner: { name: 'Kavita Jadhav', email: 'nipania.healthpoint@example.com', phone: '9822200005' },
    name: 'Nipania Health Point',
    licenseNumber: 'MP-IND-20B-131478',
    phone: '9822200005',
    address: { line1: 'Shop 7, Nipania Main Road', landmark: 'Near Bombay Hospital', city: 'Indore', state: 'Madhya Pradesh', pincode: '452016' },
    servicePincodes: ['452016', '452014'],
    accountStatus: 'PENDING',
    isOnline: false,
    stockProfile: 'partial',
  },
];

export const riders = [
  {
    user: { name: 'Rahul Shinde', email: 'rahul.shinde@example.com', phone: '9833300001' },
    vehicleType: 'MOTORCYCLE',
    vehicleNumber: 'MP09AB1234',
    drivingLicenseNumber: 'MP0920190012345',
    servicePincodes: ['452010', '452001', '452003'],
    accountStatus: 'APPROVED',
    isOnline: true,
  },
  {
    user: { name: 'Imran Shaikh', email: 'imran.shaikh@example.com', phone: '9833300002' },
    vehicleType: 'EV_SCOOTER',
    vehicleNumber: 'MP09EV5678',
    drivingLicenseNumber: 'MP0920200067890',
    servicePincodes: ['452001', '452014', '452003'],
    accountStatus: 'APPROVED',
    isOnline: false,
  },
  {
    user: { name: 'Sneha Kulkarni', email: 'sneha.kulkarni@example.com', phone: '9833300003' },
    vehicleType: 'BICYCLE',
    servicePincodes: ['452010'],
    accountStatus: 'PENDING',
    isOnline: false,
  },
  {
    user: { name: 'Vikas Pawar', email: 'vikas.pawar@example.com', phone: '9833300004' },
    vehicleType: 'SCOOTER',
    vehicleNumber: 'MP09CD4321',
    drivingLicenseNumber: 'MP0920180054321',
    servicePincodes: ['452003'],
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
  ['aarav.mehta@example.com', 'MP-IND-20B-104521', 21, 'COD', [['dolo-650-tablet', 2], ['vicks-vaporub', 1], ['electral-ors-powder', 4]], { rating: 5, pharmacyRating: 5, riderRating: 5, comment: 'Quick delivery, well packed.' }],
  ['aarav.mehta@example.com', 'MP-IND-20B-104521', 12, 'ONLINE', [['dolo-650-tablet', 1], ['digene-antacid-gel-mint', 1], ['limcee-vitamin-c-chewable', 2]], null],
  ['aarav.mehta@example.com', 'MP-IND-20B-118734', 5, 'CARD', [['ensure-vanilla-nutrition-powder', 1], ['shelcal-500-tablet', 1]], { rating: 4, pharmacyRating: 4, comment: 'Good, rider called before arriving.' }],
  ['priya.deshpande@example.com', 'MP-IND-20B-120956', 15, 'COD', [['crocin-advance-500-tablet', 1], ['strepsils-honey-and-lemon-lozenges', 2], ['honitus-cough-syrup', 1]], null],
  ['priya.deshpande@example.com', 'MP-IND-20B-120956', 3, 'ONLINE', [['whisper-ultra-clean-xl-pads', 1], ['himalaya-purifying-neem-face-wash', 1], ['dolo-650-tablet', 1]], { rating: 5, pharmacyRating: 5, riderRating: 4 }],
  ['rohan.joshi@example.com', 'MP-IND-20B-118734', 8, 'COD', [['electral-ors-powder', 6], ['eno-fruit-salt-lemon', 1]], null],
];
