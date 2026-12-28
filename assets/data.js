/* =====================================================================
   HIT IT AUTOSPORT — SITE CONTENT
   This is the one file to edit for day-to-day changes:
   logo, blog list and the backup merch list.
   Everything else (hours, phone, builds, team, page text, hard parts) is edited in /admin.
   Save, then re-upload the folder to Cloudflare (or push to GitHub).
   ===================================================================== */
window.HIA = {

  settings: {
    // Free contact-form delivery from web3forms.com (enter your email there, paste the key here).
    // Leave blank and the form opens the visitor's email app instead.
    formAccessKey: "",

    // Owner admin (/admin) and live settings live in your Hit It HQ Supabase project.
    // This key is a public "publishable" key: anyone can read, only your login can change things.
    supabaseUrl: "https://fwikgcxmdibizkconcok.supabase.co",
    supabaseKey: "sb_publishable_6SQxrwoYjR0RLzQ6x_KpRw_8TScfGpU",

    // Backup copy only. Change phone, email, hours and socials in /admin > Business.
    email: "hititautosport@gmail.com",
    phone: "7043261245",
    phoneDisplay: "(704) 326-1245",
    city: "Thomasville, NC",
    hours: [
      ["Mon", "Closed"],
      ["Tue", "5:30 pm – 9:00 pm"],
      ["Wed", "5:30 pm – 9:00 pm"],
      ["Thu", "5:30 pm – 9:00 pm"],
      ["Fri", "5:30 pm – 9:00 pm"],
      ["Sat", "7:00 am – 5:30 pm"],
      ["Sun", "Closed"]
    ],
    socials: {
      instagram: "https://instagram.com/hit_it_autosport",
      tiktok: "",
      facebook: "https://www.facebook.com/hititautosport/"
    },
    // Logo in the menu and phone top bar.
    logo: "images/logo-badge-sm.png"
  },

  /* ---------- MERCH TENT backup list ----------
     Once Printify is connected, the Merch Tent loads designs, photos, sizes, colors and
     prices straight from your Printify API store, and this list is ignored.
     It's only shown when Printify isn't connected yet (like in the preview). */
  merch: [
    { name: "F100 H.I.A.", price: 19.53, from: true, type: "shirt", image: "images/merch/f100-hia.jpg", url: "" },
    { name: "HIA Orange Hex", price: 25.41, from: true, type: "shirt", image: "images/merch/hia-orange-hex.jpg", url: "" },
    { name: "Vintage H.I.A. F100", price: 20.83, from: true, type: "shirt", image: "images/merch/vintage-hia-f100.jpg", url: "" },
    { name: "H.I.A. Cyberpunk", price: 25.41, from: true, type: "shirt", image: "images/merch/hia-cyberpunk.jpg", url: "" },
    { name: "H.I.A. Drift100", price: 20.83, from: true, type: "shirt", image: "images/merch/hia-drift100.jpg", url: "" },
    { name: "H.I.A. Fox Mountain", price: 22.31, from: true, type: "shirt", image: "images/merch/hia-fox-mountain.jpg", url: "" },
    { name: "La Troca H.I.A. Fitted Shirt", price: 25.41, from: true, type: "shirt", image: "images/merch/la-troca-hia.jpg", url: "" },
    { name: "H.I.A. Fall Mountains Drift100", price: 23.85, from: true, type: "shirt", image: "images/merch/fall-mountains-drift100.jpg", url: "" },
    { name: "Fall Drift100 Sweatshirt", price: 24.40, from: true, type: "sweatshirt", image: "images/merch/fall-drift100-sweatshirt.jpg", url: "" },
    { name: "Offroad “Tourie” Shirt", price: 22.70, from: true, type: "shirt", image: "images/merch/offroad-tourie.jpg", url: "" },
    { name: "Ride Vintage Vibes 1950 Truck Shirt", price: 24.21, from: true, type: "shirt", image: "images/merch/1950-truck.jpg", url: "" },
    { name: "#44 “Purpdrank” Sweatshirt", price: 32.53, from: true, type: "sweatshirt", image: "images/merch/44-purpdrank-sweatshirt.jpg", url: "" },
    { name: "#44 “Purpdrank” Shirt", price: 25.00, from: false, type: "shirt", image: "images/merch/44-purpdrank-shirt.jpg", url: "" },
    { name: "H.I.A. “Timmie” Ranger Shirt", price: 22.70, from: true, type: "shirt", image: "images/merch/timmie-ranger-shirt.jpg", url: "" },
    { name: "Vintage Style Ranger H.I.A. “Timmie” Shirt", price: 24.21, from: true, type: "shirt", image: "images/merch/vintage-timmie-shirt.jpg", url: "" },
    { name: "H.I.A. “Timmie” Ranger Sweatshirt", price: 32.53, from: true, type: "sweatshirt", image: "images/merch/timmie-ranger-sweatshirt.jpg", url: "" },
    { name: "Purple Hex H.I.A. Logo", price: 22.70, from: true, type: "shirt", image: "images/merch/purple-hex.jpg", url: "" },
    { name: "Women’s Long Sleeve Fall Drift100", price: 25.00, from: false, type: "long sleeve", image: "images/merch/womens-ls-fall-drift100.jpg", url: "" }
  ],




  /* ---------- BLOG ----------
     Newest first. Each post is its own page named blog-<slug>.html.
     To add one: copy the newest blog-*.html file, change the words, then add a line here. */
  // Sponsors strip at the bottom of every page. Add { name, url, logo } for each one;
  // drop the logo file in /images/sponsors/ and use "images/sponsors/name.png". No logo? The name shows as text.
  sponsors: [
    { name: "Ron Sutton Race Technology", url: "https://ronsutton-racetechnology.com", logo: "images/sponsors/ron-sutton-race-technology.png" },
    { name: "Sweet Manufacturing", url: "https://sweetmanufacturing.com", logo: "images/sponsors/sweet-mfg.png" }
  ],

  blog: [
    {
      slug: "steeda-5-link",
      title: "Relic or Secret Weapon? Racing Steeda's Forgotten 5-Link",
      date: "2026-12-28",
      summary: "Steeda's original 5-Link never left the catalog, but almost nobody runs one. What it fixes, why it faded, how we put one under our '96 SN95, and a 3D model you can take apart.",
      tags: ["Suspension", "Autocross", "SN95", "Fox body", "3D"],
      image: "images/blog/steeda-5-link-card.jpg"
    },
    {
      slug: "hydraulic-handbrake-setup",
      title: "How Hard Do You Pull? Picking a Hydraulic Handbrake Setup That Locks",
      date: "2026-12-23",
      summary: "How many pounds it takes to lock the rears with a hydraulic handbrake, and how lever ratio, master cylinder, calipers and tires change it. Plus inline vs. standalone plumbing and a free calculator.",
      tags: ["Brakes", "Drift", "Handbrake", "Mustang", "Calculator"],
      image: "images/blog/handbrake-card.jpg"
    },
    {
      slug: "wheel-fitment-offset-camber",
      title: "Will Those Wheels Fit? Offset, Camber and Strut Clearance",
      date: "2026-12-22",
      summary: "How width and offset move a wheel, why camber plates and camber bolts aren't the same at the strut, how to measure your car, and a free 3D fitment calculator for any car.",
      tags: ["Wheels", "Tires", "Camber", "Mustang", "Calculator"],
      image: "images/blog/wheel-fitment-card.jpg"
    },
    {
      slug: "fleet-mechanic-toolbox",
      title: "What's in My Fleet Mechanic Toolbox and What It Cost",
      date: "2026-12-14",
      summary: "My whole basic setup, box included, for about $1,600, with every tool and price listed. Plus what the same box would cost in Snap-on, and why new techs don't need tool truck debt.",
      tags: ["Tools", "Fleet", "Budget", "New techs"],
      image: "images/blog/fleet-toolbox-wide.jpg"
    },
    {
      slug: "mustang-manual-brake-conversion",
      title: "Mustang Manual Brake Conversion: Big Brakes, No Booster",
      date: "2026-12-11",
      summary: "Going manual on an SN95 changes every brake number. Which calipers work, the 70–75% front bias to aim for, how to set a proportioning valve knee, and a free calculator to run your own combo.",
      tags: ["Brakes", "Manual brakes", "SN95", "Autocross", "Calculator"],
      image: "images/blog/manual-brakes-card.jpg"
    },
    {
      slug: "promaster-pentastar-engine-removal",
      title: "How to Pull a 3.6 Pentastar Out of a Ram ProMaster",
      date: "2026-12-10",
      summary: "The order I use as a fleet mechanic to pull the 3.6 from a ProMaster: front end, top side, under the van, then the hoist. Socket sizes and a full tool list included.",
      tags: ["How-to", "Pentastar", "Ram ProMaster", "Engine removal", "Hard parts"],
      image: "images/blog/pentastar-lift-plate.jpg"
    },
    {
      slug: "drift-rear-suspension",
      title: "A Rear Suspension Built Only for Drifting the Fox and SN95",
      date: "2026-12-08",
      summary: "There's almost nothing for the back of a 79–04 Mustang built for drifting. We're designing a solid-axle rear setup from scratch. Here are the anti-squat and roll numbers we're after, and why.",
      tags: ["Suspension", "Drift", "Fox body", "SN95"],
      image: "images/blog/fox-drift-rear-suspension.jpg"
    },
    {
      slug: "sweet-rack-install",
      title: "The Ron Sutton Rack Is In the 98: Install Notes",
      date: "2026-12-08",
      summary: "The prototype Sweet rack is installed and working in the 98 on a Maximum Motorsports K-member. A few fitment notes, how we sorted them, and a thank-you to Ron and Jody.",
      tags: ["Steering", "Install", "SN95", "Ron Sutton Race Technology", "Sweet Manufacturing"],
      image: "images/blog/sweet-rack-installed.jpg"
    },
    {
      slug: "ron-sutton-steering-rack",
      title: "Testing Ron Sutton Race Technology's New Mustang Power Rack",
      date: "2026-10-16",
      summary: "A new power rack for 1974–2004 Mustangs with your pick of ratio and torsion bar. We're testing it on several cars for lighter parking-lot steering on 315s and a quicker ratio for tight autocross elements.",
      tags: ["Steering", "Autocross", "Fox body", "SN95", "Ron Sutton Race Technology"],
      image: "images/blog/ron-sutton-rack.jpg"
    }
  ]
};
