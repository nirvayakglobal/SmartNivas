export const NAVIGATION_ITEMS = [
  { href: "#top", label: "Home", isPrimaryActive: true },
  { href: "#roles", label: "Role Apps" },
  { href: "#security", label: "Gate Security" },
  {
    href: "#management-tools",
    label: "Features",
    dropdownItems: [
      { href: "#management-tools", label: "All Platform Features" },
      { href: "#roles", label: "Role-Based Apps" },
      { href: "#demo-video", label: "Product Demo Video" },
    ],
  },
  { href: "#privacy", label: "Data Privacy" },
  { href: "#contact", label: "Contact" },
];

export const HERO_TRUST_HIGHLIGHTS = [
  {
    highlightKey: "secure-access",
    title: "100%",
    subtitle: "Secure Access",
  },
  {
    highlightKey: "real-time",
    title: "Real-Time",
    subtitle: "Monitoring",
  },
  {
    highlightKey: "community",
    title: "Smarter",
    subtitle: "Community Living",
  },
];

export const ROLE_ECOSYSTEM_CARDS = [
  {
    roleKey: "society-admin",
    title: "Society Admin Portal",
    description:
      "Manage wings & flats, CSV resident imports, maintenance billing, expense ledgers, committees, and live visitor registers.",
    learnMoreHref: "#management-tools",
    accentTone: "blue",
    deviceVariant: "laptop",
  },
  {
    roleKey: "security-guard",
    title: "Security Guard Gate App",
    description:
      "GPS-geofenced gate operations in EN, HI & GU with walk-in photo capture, 6-digit QR pass verification, and daily staff logs.",
    learnMoreHref: "#security",
    accentTone: "emerald",
    deviceVariant: "phone-guard",
  },
  {
    roleKey: "resident-member",
    title: "Resident Mobile App",
    description:
      "1-tap visitor Approve/Deny alerts, guest passcodes, maintenance payments, SOS, helpdesk, amenities, and society notices.",
    learnMoreHref: "#privacy",
    accentTone: "indigo",
    deviceVariant: "phone-resident",
  },
];

export const GATE_SECURITY_BULLETS = [
  "Walk-In Photo Entry, 6-Digit PIN & QR Pass Scan",
  "GPS-Geofenced Gate Perimeter & Daily Staff Logs",
  "Instant Push Alerts & Live Inside Visitor Register",
];

export const PLATFORM_CAPABILITY_CATEGORIES = [
  { categoryKey: "ALL", label: "All Features" },
  { categoryKey: "WEB_ADMIN", label: "Society Admin Web Portal" },
  { categoryKey: "MEMBER_APP", label: "Resident Member App" },
  { categoryKey: "GUARD_APP", label: "Security Guard Gate App" },
];

export const COMMITTEE_MANAGEMENT_TOOLS = [
  // Society Admin Web Portal
  {
    toolKey: "wings-flats-csv",
    categoryKey: "WEB_ADMIN",
    moduleBadge: "Web Portal",
    title: "Wings, Flats & CSV Onboarding",
    description:
      "Bulk-generate towers and units, import residents via CSV, and manage occupancy & ownership transfers.",
    iconTone: "indigo",
  },
  {
    toolKey: "committee-rbac",
    categoryKey: "WEB_ADMIN",
    moduleBadge: "Web Portal",
    title: "Committee & RBAC Access Matrix",
    description:
      "Assign committee portfolios and granular role-based permissions across every admin module.",
    iconTone: "violet",
  },
  {
    toolKey: "maintenance-billing",
    categoryKey: "WEB_ADMIN",
    moduleBadge: "Web Portal",
    title: "Maintenance Billing & Income",
    description:
      "Generate monthly or yearly bills, verify resident payment proofs, and track dues & collections.",
    iconTone: "emerald",
  },
  {
    toolKey: "expenses-amc",
    categoryKey: "WEB_ADMIN",
    moduleBadge: "Web Portal",
    title: "Expenses, Vendors & AMC",
    description:
      "Record expense vouchers, manage vendor payables, TDS/GST deductions, and AMC renewals.",
    iconTone: "amber",
  },
  {
    toolKey: "financial-reports",
    categoryKey: "WEB_ADMIN",
    moduleBadge: "Web Portal",
    title: "Financial Reports & Audits",
    description:
      "Export income & expense statements, collection summaries, and society audit reports.",
    iconTone: "blue",
  },
  {
    toolKey: "society-ads",
    categoryKey: "WEB_ADMIN",
    moduleBadge: "Web Portal",
    title: "Society Advertisements",
    description:
      "Publish targeted community banners to the resident app and track impressions, clicks & feedback.",
    iconTone: "green",
  },

  // Resident Member Mobile App
  {
    toolKey: "visitor-approval",
    categoryKey: "MEMBER_APP",
    moduleBadge: "Member App",
    title: "1-Tap Visitor Approval & PIN",
    description:
      "Approve, deny, or choose Leave at Gate from push alerts, and issue 6-digit guest QR/PIN passes.",
    iconTone: "blue",
  },
  {
    toolKey: "member-payments",
    categoryKey: "MEMBER_APP",
    moduleBadge: "Member App",
    title: "Dues Payment & Receipts",
    description:
      "Check pending flat maintenance dues, upload payment proof, and access payment history.",
    iconTone: "emerald",
  },
  {
    toolKey: "helpdesk-tickets",
    categoryKey: "MEMBER_APP",
    moduleBadge: "Member App",
    title: "Helpdesk & Photo Complaints",
    description:
      "Raise maintenance complaints with photo attachments and track live resolution updates.",
    iconTone: "amber",
  },
  {
    toolKey: "amenities-vehicles",
    categoryKey: "MEMBER_APP",
    moduleBadge: "Member App",
    title: "Amenities, Vehicles & Family",
    description:
      "Book society amenities, register vehicles & parking slots, and manage family member logins.",
    iconTone: "violet",
  },
  {
    toolKey: "notices-polls-vault",
    categoryKey: "MEMBER_APP",
    moduleBadge: "Member App",
    title: "Notices, Polls & Document Vault",
    description:
      "Read digital notices, vote in society polls, download shared documents, and view emergency contacts.",
    iconTone: "indigo",
  },
  {
    toolKey: "member-sos-staff",
    categoryKey: "MEMBER_APP",
    moduleBadge: "Member App",
    title: "Daily Staff & 1-Tap SOS",
    description:
      "Track household helpers' gate attendance and trigger instant emergency SOS alerts.",
    iconTone: "green",
  },

  // Security Guard Gate App
  {
    toolKey: "guard-walkin-qr",
    categoryKey: "GUARD_APP",
    moduleBadge: "Guard App",
    title: "Walk-In Photo & QR Scanner",
    description:
      "Capture visitor photos, use 1-tap frequent visitor autofill, and scan 6-digit QR guest passes.",
    iconTone: "blue",
  },
  {
    toolKey: "guard-geofence-inside",
    categoryKey: "GUARD_APP",
    moduleBadge: "Guard App",
    title: "GPS Geofence & Inside Register",
    description:
      "Verify guard presence within the society GPS perimeter and track active visitors inside until exit.",
    iconTone: "emerald",
  },
  {
    toolKey: "guard-staff-multilang",
    categoryKey: "GUARD_APP",
    moduleBadge: "Guard App",
    title: "Daily Staff & 3-Language UI",
    description:
      "Check domestic staff in and out by code with full English, Hindi, and Gujarati support.",
    iconTone: "indigo",
  },
];

export const DATA_PRIVACY_HIGHLIGHTS = [
  "Complete Data Isolation",
  "Highest Privacy Standards",
];
