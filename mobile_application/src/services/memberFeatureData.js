/**
 * Domain defaults and fallback catalog data for Member Mobile Application features
 * when backend endpoints are not yet configured or return empty.
 */

export const EMERGENCY_CONTACTS = [
  {
    id: "gate",
    title: "Society Security Gate",
    subtitle: "Main Gate Intercom · 24x7 Desk",
    phone: "+919825011223",
    icon: "shield-checkmark-outline",
    color: "#2563EB",
    bg: "#EFF6FF",
  },
  {
    id: "manager",
    title: "Facility Manager",
    subtitle: "Society Estate & Maintenance Office",
    phone: "+919825044556",
    icon: "business-outline",
    color: "#059669",
    bg: "#ECFDF5",
  },
  {
    id: "police",
    title: "Police Emergency",
    subtitle: "Local Police Control Room",
    phone: "100",
    icon: "call-outline",
    color: "#DC2626",
    bg: "#FEF2F2",
  },
  {
    id: "fire",
    title: "Fire & Rescue",
    subtitle: "Municipal Fire Brigade",
    phone: "101",
    icon: "flame-outline",
    color: "#EA580C",
    bg: "#FFF7ED",
  },
  {
    id: "ambulance",
    title: "Ambulance",
    subtitle: "Emergency Medical Services",
    phone: "108",
    icon: "medkit-outline",
    color: "#DC2626",
    bg: "#FEF2F2",
  },
];

export const HELPDESK_DEFAULT_CATEGORIES = [
  { category_id: "civil", category_name: "Civil" },
  { category_id: "electric", category_name: "Electric" },
  { category_id: "elevator_lift", category_name: "Elevator/Lift" },
  { category_id: "housekeeping", category_name: "Housekeeping" },
  { category_id: "plumbing", category_name: "Plumbing" },
  { category_id: "security_intercom", category_name: "Security or Intercom" },
  { category_id: "other", category_name: "Other" },
];

export const AMENITIES_CATALOG = [
  {
    id: "clubhouse",
    name: "Clubhouse",
    icon: "game-controller-outline",
    capacity: "25 Guests",
    rentalFee: 500,
    deposit: 1000,
    weeklyQuota: 2,
    description: "Indoor lounge, TT & carrom zone",
  },
  {
    id: "tennis_court",
    name: "Tennis Court",
    icon: "tennisball-outline",
    capacity: "4 Players",
    rentalFee: 200,
    deposit: 0,
    weeklyQuota: 2,
    description: "Floodlit synthetic hard court",
  },
  {
    id: "banquet_hall",
    name: "Banquet Hall",
    icon: "sparkles-outline",
    capacity: "120 Guests",
    rentalFee: 3500,
    deposit: 5000,
    weeklyQuota: 1,
    description: "Air-conditioned celebration hall",
  },
  {
    id: "swimming_pool",
    name: "Swimming Pool",
    icon: "water-outline",
    capacity: "15 Swimmers",
    rentalFee: 0,
    deposit: 0,
    weeklyQuota: 4,
    description: "Temperature-regulated lap pool",
  },
  {
    id: "guest_room",
    name: "Guest Rooms",
    icon: "bed-outline",
    capacity: "2 Adults",
    rentalFee: 1200,
    deposit: 1500,
    weeklyQuota: 2,
    description: "Furnished society guest suite",
  },
];

export const AMENITY_TIME_SLOTS = [
  "06:00 AM - 07:00 AM",
  "07:00 AM - 08:00 AM",
  "08:00 AM - 09:00 AM",
  "10:00 AM - 11:00 AM",
  "04:00 PM - 05:00 PM",
  "05:00 PM - 06:00 PM",
  "06:00 PM - 07:00 PM",
  "07:00 PM - 08:00 PM",
];

export const DEFAULT_POLLS = [
  {
    id: "poll_ev_chargers",
    title: "Install Shared EV Charging Points in Basement B1?",
    description: "Proposal to install 4 AC Type-2 EV chargers near Pillar B1-08 with pay-per-use metering.",
    type: "SINGLE",
    isPublicResults: true,
    closesAt: "15 Dec 2026",
    options: [
      { id: "opt_yes", label: "Yes, approve installation", votes: 42 },
      { id: "opt_no", label: "No, defer to next AGM", votes: 14 },
      { id: "opt_abstain", label: "Need cost breakdown first", votes: 10 },
    ],
  },
  {
    id: "poll_diwali_events",
    title: "Select Preferred Amenities for Annual Cultural Evening",
    description: "You may select multiple activities for the society winter gathering.",
    type: "MULTIPLE",
    isPublicResults: true,
    closesAt: "20 Dec 2026",
    options: [
      { id: "opt_dinner", label: "Community Dinner", votes: 54 },
      { id: "opt_kids", label: "Kids Magic & Games Zone", votes: 39 },
      { id: "opt_music", label: "Live Acoustic Band", votes: 31 },
    ],
  },
];

export const DEFAULT_DOCUMENTS = [
  {
    id: "doc_bylaws",
    folder: "Bylaws",
    title: "Registered Society Bye-Laws & Rules (2026)",
    updatedAt: "01 Apr 2026",
    fileSize: "1.4 MB",
    accessScope: "RESIDENT_TENANT",
  },
  {
    id: "doc_audit",
    folder: "Audit Reports",
    title: "FY 2025-26 Audited Balance Sheet & Income Statement",
    updatedAt: "18 Aug 2026",
    fileSize: "2.1 MB",
    accessScope: "OWNER_ONLY",
  },
  {
    id: "doc_agm",
    folder: "AGM Minutes",
    title: "Annual General Meeting Minutes — Resolution #14",
    updatedAt: "25 Sep 2026",
    fileSize: "840 KB",
    accessScope: "RESIDENT_TENANT",
  },
  {
    id: "doc_noc",
    folder: "Audit Reports",
    title: "Fire Safety NOC & Lift Fitness Certificate",
    updatedAt: "10 Nov 2026",
    fileSize: "620 KB",
    accessScope: "RESIDENT_TENANT",
  },
];
