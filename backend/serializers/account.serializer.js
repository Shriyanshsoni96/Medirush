/** Role-shaped DTOs for accounts. Never return raw documents from controllers. */

export const serializeUser = (u) =>
  u && {
    id: String(u._id),
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    createdAt: u.createdAt,
  };

export const serializePharmacy = (p) =>
  p && {
    id: String(p._id),
    name: p.name,
    licenseNumber: p.licenseNumber,
    gstin: p.gstin,
    phone: p.phone,
    address: p.address,
    servicePincodes: p.servicePincodes,
    isOnline: p.isOnline,
    accountStatus: p.accountStatus,
    statusReason: p.statusReason,
    ratingAvg: p.ratingAvg,
    ratingCount: p.ratingCount,
    createdAt: p.createdAt,
  };

export const serializeRider = (r) =>
  r && {
    id: String(r._id),
    vehicleType: r.vehicleType,
    vehicleNumber: r.vehicleNumber,
    drivingLicenseNumber: r.drivingLicenseNumber,
    servicePincodes: r.servicePincodes,
    isOnline: r.isOnline,
    accountStatus: r.accountStatus,
    statusReason: r.statusReason,
    hasActiveDelivery: Boolean(r.currentDelivery),
    totalDeliveries: r.totalDeliveries,
    ratingAvg: r.ratingAvg,
    ratingCount: r.ratingCount,
    createdAt: r.createdAt,
  };

/** Admin listing: profile plus the owning user's contact details. */
export const serializeForAdmin = (profile, serializeProfile, userField) => ({
  ...serializeProfile(profile),
  account: serializeUser(profile[userField]),
});
