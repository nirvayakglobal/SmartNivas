export const HERO_METRICS = [
  {
    metricValue: "3",
    metricLabel: "Connected Apps & Portals",
  },
  {
    metricValue: "100%",
    metricLabel: "Digital Gate & Billing",
  },
  {
    metricValue: "EN • GU • HI",
    metricLabel: "Multilingual Mobile Apps",
  },
];

export const ECOSYSTEM_PILLARS = [
  {
    pillarKey: "society-admin",
    badgeText: "Desktop Web ERP",
    title: "Society Admin Portal",
    description:
      "A complete command center for managing committees and RWAs. Bulk-generate wings and flats, import resident directories via CSV, manage maintenance billing and expenses, publish digital notices, and audit live visitor registers.",
    highlights: [
      "Wing, floor & flat bulk provisioning",
      "Maintenance billing, TDS & expense ledgers",
      "Role-based committee access & approvals",
    ],
  },
  {
    pillarKey: "resident-member",
    badgeText: "Android & iOS App",
    title: "Resident Member Mobile App",
    description:
      "Designed for flat owners, tenants, and family members. Receive instant visitor approval rings at the gate, issue 6-digit guest passcodes, pay maintenance dues, raise helpdesk tickets, and track daily helpers.",
    highlights: [
      "1-tap visitor Approve, Deny & Leave at Gate",
      "Pre-approved 6-digit PIN & QR guest passes",
      "Dues, notices, polls, vehicles & amenities",
    ],
  },
  {
    pillarKey: "security-guard",
    badgeText: "Gate Mobile & Tablet App",
    title: "Security Guard Gate App",
    description:
      "Built for fast, accurate gate operations with zero friction. Guards capture walk-in visitor photos, scan pre-approved QR passes, check daily staff in and out, and operate within a verified society GPS geofence.",
    highlights: [
      "Camera photo capture & 1-tap frequent autofill",
      "QR code & 6-digit passcode verification",
      "Live inside register & GPS perimeter check",
    ],
  },
];

export const CORE_CAPABILITY_CARDS = [
  {
    badgeLabel: "Gate Security",
    title: "Walk-In Photo Entry & QR Passes",
    description:
      "Guards log guests, deliveries, cabs, and service visits with compressed photo capture, vehicle numbers, and instant 6-digit or QR pass verification.",
  },
  {
    badgeLabel: "Resident App",
    title: "Instant 1-Tap Visitor Approval",
    description:
      "Real-time push alerts notify flat residents the moment a visitor arrives. First-responder atomic approval prevents conflicting family decisions.",
  },
  {
    badgeLabel: "Finance & Billing",
    title: "Maintenance Dues & Accounting",
    description:
      "Generate monthly maintenance bills, track resident payments, manage vendor expenses and AMC contracts, and export clean financial reports.",
  },
  {
    badgeLabel: "Society Setup",
    title: "Bulk Wings, Flats & CSV Import",
    description:
      "Provision entire multi-wing towers in seconds, onboard hundreds of residents via CSV upload, and manage ownership transfers and app approvals.",
  },
  {
    badgeLabel: "Community Hub",
    title: "Notices, Polls, Docs & Helpdesk",
    description:
      "Keep every household informed with digital notice boards, society polls, shared documents, amenity bookings, and photo-backed complaint tracking.",
  },
  {
    badgeLabel: "Staff & Geofencing",
    title: "Daily Helpers & Guard GPS Fence",
    description:
      "Track maids, drivers, and milkmen with gate check-in/out logs, while GPS geofencing ensures security guards log entries from inside the society gate.",
  },
];

export const WALKTHROUGH_STEPS = [
  {
    stepNumber: "01",
    stepTag: "Society Admin Portal",
    title: "Command Center & Live Telemetry",
    description:
      "Managing committees get a real-time overview of total flats, pending resident app approvals, active visitors inside, open helpdesk tickets, and monthly billing collection.",
    deviceType: "desktop",
    previewTitle: "Society Admin Dashboard",
    previewSubtitle: "Shilp Serenity Co-op Housing Society",
    previewStats: [
      { label: "Total Flats", value: "66" },
      { label: "Visitors Inside", value: "14" },
      { label: "Pending Dues", value: "₹18,400" },
    ],
    previewRows: [
      { label: "Wing A • Flat A-402", status: "Owner Occupied", tone: "blue" },
      { label: "Main Gate • Ramesh Patel", status: "Approved (Guest)", tone: "emerald" },
      { label: "Helpdesk #HD-108", status: "In Progress", tone: "amber" },
    ],
  },
  {
    stepNumber: "02",
    stepTag: "Society Admin Portal",
    title: "Wings, Flats & CSV Resident Onboarding",
    description:
      "Bulk-generate wings and floors, import resident lists from CSV, approve mobile app registrations, and manage flat occupancy and ownership transfers effortlessly.",
    deviceType: "desktop",
    previewTitle: "Resident Directory & Flats",
    previewSubtitle: "Wing A • 11 Floors • 66 Units Provisioned",
    previewStats: [
      { label: "Approved Residents", value: "142" },
      { label: "Pending Requests", value: "3" },
      { label: "Vehicles Linked", value: "89" },
    ],
    previewRows: [
      { label: "A-101 • Mehta Family", status: "App Active", tone: "emerald" },
      { label: "A-204 • Shah Household", status: "App Active", tone: "emerald" },
      { label: "B-301 • New Tenant", status: "Awaiting Approval", tone: "amber" },
    ],
  },
  {
    stepNumber: "03",
    stepTag: "Security Guard Gate App",
    title: "Walk-In Entry & Passcode Scanning",
    description:
      "At the gate, guards select the destination flat, capture a visitor photo, or scan a 6-digit QR pass in seconds—available in English, Gujarati, and Hindi.",
    deviceType: "mobile-guard",
    previewTitle: "GATE SECURITY • MAIN GATE",
    previewSubtitle: "Inside Society Zone (GPS Verified)",
    previewVisitor: {
      name: "Ramesh Patel",
      category: "DELIVERY • Zomato",
      flat: "Wing A - 402",
      phone: "+91 98765 43210",
    },
  },
  {
    stepNumber: "04",
    stepTag: "Resident Member App",
    title: "1-Tap Gate Approval & Pre-Approved Passes",
    description:
      "Residents see the visitor's photo and details on their phone and tap Approve, Deny, or Leave at Gate. For expected guests, share a 6-digit PIN or QR pass beforehand.",
    deviceType: "mobile-resident",
    previewTitle: "Incoming Gate Visitor",
    previewSubtitle: "Main Gate • Waiting for your decision",
    previewVisitor: {
      name: "Ramesh Patel",
      category: "DELIVERY • Zomato",
      flat: "Flat A-402",
      passcode: "482915",
    },
  },
  {
    stepNumber: "05",
    stepTag: "Society Admin Portal",
    title: "Maintenance Billing, Expenses & Reports",
    description:
      "Automate monthly maintenance invoices, record society vendor expenses, track AMC renewals, and download audit-ready income & expense statements.",
    deviceType: "desktop",
    previewTitle: "Maintenance & Accounting",
    previewSubtitle: "FY 2026-27 • Automated Ledger",
    previewStats: [
      { label: "Collected (Dec)", value: "₹2,46,000" },
      { label: "Expenses", value: "₹84,500" },
      { label: "Collection Rate", value: "93%" },
    ],
    previewRows: [
      { label: "A-402 • Dec Maintenance", status: "Paid • ₹3,500", tone: "emerald" },
      { label: "Lift AMC • Kone Elevators", status: "Scheduled", tone: "blue" },
      { label: "B-102 • Dec Maintenance", status: "Due • ₹3,500", tone: "amber" },
    ],
  },
  {
    stepNumber: "06",
    stepTag: "Member & Admin Sync",
    title: "Notices, Polls, Helpdesk & Daily Staff",
    description:
      "Committee notices and society polls sync instantly to every resident's phone, while daily helpers and domestic staff are tracked cleanly at every gate.",
    deviceType: "mobile-resident",
    previewTitle: "Community & Daily Staff",
    previewSubtitle: "Flat A-402 • Everything in one place",
    previewNotices: [
      { title: "Water Tank Cleaning Notice", meta: "Today • 10:00 AM - 2:00 PM" },
      { title: "AGM Voting Poll Open", meta: "Closes in 2 days • 74% voted" },
      { title: "Savita Ben (Housekeeping)", meta: "Checked in at Main Gate • 8:15 AM" },
    ],
  },
];

export const DEMO_SIMULATION_STAGES = [
  {
    stageKey: "guard-entry",
    stepLabel: "Step 1 of 4",
    actorLabel: "Security Guard Gate App",
    headline: "Guard logs walk-in visitor at Main Gate",
    detail:
      "Ramesh Patel (Zomato Delivery) arrives for Flat A-402. Guard captures a photo and taps Notify Resident.",
    badgeText: "GPS Geofence Verified",
  },
  {
    stageKey: "push-alert",
    stepLabel: "Step 2 of 4",
    actorLabel: "Instant Push Notification",
    headline: "Resident phone rings with visitor photo",
    detail:
      "All registered family members in Flat A-402 receive a real-time gate approval alert within seconds.",
    badgeText: "Real-Time Sync",
  },
  {
    stageKey: "resident-approve",
    stepLabel: "Step 3 of 4",
    actorLabel: "Resident Member Mobile App",
    headline: "Resident approves entry with 1 tap",
    detail:
      "Resident taps Approve (or Leave at Gate). Atomic locking ensures only the first decision is recorded.",
    badgeText: "Approved by Flat A-402",
  },
  {
    stageKey: "admin-register",
    stepLabel: "Step 4 of 4",
    actorLabel: "Society Admin Portal",
    headline: "Live Visitor Register updates automatically",
    detail:
      "Committee admins see the timestamped entry, photo, gate, and exit status in the Society Visitor Log Register.",
    badgeText: "Audit Trail Logged",
  },
];
