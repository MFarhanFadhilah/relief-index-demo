// Generates data/opportunities.json from the 20 claims approved by Team 211's
// blind AI verification (Experiment 2) on 2026-11-11.
// Only facts from the approved claim table are used. Each row carries its E2 case id and
// the approved claim verbatim; every requirement is listed in a `// req:` comment under
// its claim so a reviewer can trace it (tests/search.test.ts enforces this). Do not add listings here
// unless they have been verified against their source.
//
// Run: node scripts/build-data.mjs
import { writeFileSync } from "node:fs";

const REVIEWED = "2026-11-11";
const VERIFICATION =
  "Published claim matched cited source in Team 211 blind AI verification (E2), 2026-11-11. Current availability not checked.";
const NCVOAD_URL = "https://www.ncvoad.org/volunteer/";
const NCVOAD = "NC VOAD volunteer directory";
const NECHAMA_URL = "https://www.nechama.org/deployments/hurricane-isaias";
const UWTX_URL = "https://www.uwtexas.org/floodrelief";

const HELENE = "Hurricane Helene";
const ISAIAS = "Hurricane Isaias";
const TXFLOODS = "Texas floods (San Angelo)";

const rows = [
  {
    id: "ri-001",
    // claim (E2-001): "Help survivors from home by returning Crisis Cleanup phone calls and logging requests"
    // req: (none published in the claim)
    evidenceCaseId: "E2-001",
    publishedClaim: "Help survivors from home by returning Crisis Cleanup phone calls and logging requests",
    title: "Return Crisis Cleanup calls from home",
    organization: "NECHAMA",
    disaster: ISAIAS,
    state: "FL",
    area: "Florida Panhandle (Escambia County, FL)",
    counties: ["Escambia"],
    waysToHelp: ["volunteer_remote"],
    remoteFriendly: true,
    summary:
      "NECHAMA lists a way to help Hurricane Isaias survivors from home: returning Crisis Cleanup phone calls and logging survivors' requests.",
    requirements: [],
    sourceUrl: NECHAMA_URL,
    tags: ["phone", "remote", "crisis cleanup", "data entry"],
  },
  {
    id: "ri-002",
    // claim (E2-003): "Online donation path supporting the Isaias response"
    // req: (none published in the claim)
    evidenceCaseId: "E2-003",
    publishedClaim: "Online donation path supporting the Isaias response",
    title: "Donate to NECHAMA's Hurricane Isaias response",
    organization: "NECHAMA",
    disaster: ISAIAS,
    state: "FL",
    area: "Florida Panhandle, FL",
    counties: [],
    waysToHelp: ["donate_money"],
    remoteFriendly: true,
    summary:
      "NECHAMA's Isaias deployment page provides an online donation path supporting its response in the Florida Panhandle.",
    requirements: [],
    sourceUrl: NECHAMA_URL,
    tags: ["donation", "fund", "online"],
  },
  {
    id: "ri-003",
    // claim (E2-022): "In-person debris and tree removal; volunteer signup route provided"
    // req: "Sign up through the volunteer route on NECHAMA's page"
    evidenceCaseId: "E2-022",
    publishedClaim: "In-person debris and tree removal; volunteer signup route provided",
    title: "In-person debris and tree removal",
    organization: "NECHAMA",
    disaster: ISAIAS,
    state: "FL",
    area: "Florida Panhandle, FL",
    counties: [],
    waysToHelp: ["volunteer_onsite"],
    remoteFriendly: false,
    summary:
      "NECHAMA lists in-person debris and tree removal for its Hurricane Isaias response, with a volunteer signup route on its deployment page.",
    requirements: ["Sign up through the volunteer route on NECHAMA's page"],
    sourceUrl: NECHAMA_URL,
    tags: ["debris", "tree removal", "cleanup"],
  },
  {
    id: "ri-004",
    // claim (E2-033): "Isaias recovery fund supporting local recovery through partner groups"
    // req: (none published in the claim)
    evidenceCaseId: "E2-033",
    publishedClaim: "Isaias recovery fund supporting local recovery through partner groups",
    title: "Give to the Isaias recovery fund",
    organization: "United Way of West Florida",
    disaster: ISAIAS,
    state: "FL",
    area: "Escambia & Santa Rosa Counties, FL",
    counties: ["Escambia", "Santa Rosa"],
    waysToHelp: ["donate_money"],
    remoteFriendly: true,
    summary:
      "United Way of West Florida's Isaias recovery fund supports local recovery through partner groups in Escambia and Santa Rosa Counties.",
    requirements: [],
    sourceUrl: "https://www.uwwf.org/press-room",
    tags: ["donation", "fund"],
  },
  {
    id: "ri-005",
    // claim (E2-002): "Skilled construction and related support volunteers"
    // req: "Skilled construction and related support roles"
    evidenceCaseId: "E2-002",
    publishedClaim: "Skilled construction and related support volunteers",
    title: "Skilled construction and support volunteers",
    organization: "Resilient Recovery NC",
    disaster: HELENE,
    state: "NC",
    area: "McDowell, Mitchell, Avery, Buncombe, Rutherford, Yancey & Watauga Counties, NC",
    counties: ["McDowell", "Mitchell", "Avery", "Buncombe", "Rutherford", "Yancey", "Watauga"],
    waysToHelp: ["volunteer_onsite", "offer_skills"],
    remoteFriendly: false,
    summary:
      "Resilient Recovery NC is seeking skilled construction volunteers and related support volunteers for Helene recovery across seven western NC counties.",
    requirements: ["Skilled construction and related support roles"],
    sourceUrl: NCVOAD_URL,
    viaAggregator: NCVOAD,
    tags: ["construction", "skilled trades", "rebuild"],
  },
  {
    id: "ri-006",
    // claim (E2-007): "Cleanup/construction volunteering; trip cost $77/person/day"
    // req: "Trip cost: $77 per person per day"
    evidenceCaseId: "E2-007",
    publishedClaim: "Cleanup/construction volunteering; trip cost $77/person/day",
    title: "Cleanup and construction volunteer trips",
    organization: "Rice and Beans Ministries",
    disaster: HELENE,
    state: "NC",
    area: "Yancey & Mitchell Counties, NC",
    counties: ["Yancey", "Mitchell"],
    waysToHelp: ["volunteer_onsite"],
    remoteFriendly: false,
    summary:
      "Rice and Beans Ministries hosts cleanup and construction volunteers in Yancey and Mitchell Counties. The published trip cost is $77 per person per day.",
    requirements: ["Trip cost: $77 per person per day"],
    sourceUrl: NCVOAD_URL,
    viaAggregator: NCVOAD,
    tags: ["construction", "cleanup", "debris"],
  },
  {
    id: "ri-007",
    // claim (E2-011): "Debris cleanup and construction volunteering; no lodging or meals provided"
    // req: "No lodging or meals provided"
    evidenceCaseId: "E2-011",
    publishedClaim: "Debris cleanup and construction volunteering; no lodging or meals provided",
    title: "Debris cleanup and construction volunteering",
    organization: "Hearts With Hands",
    disaster: HELENE,
    state: "NC",
    area: "Buncombe, Henderson & McDowell Counties, NC",
    counties: ["Buncombe", "Henderson", "McDowell"],
    waysToHelp: ["volunteer_onsite"],
    remoteFriendly: false,
    summary:
      "Hearts With Hands lists debris cleanup and construction volunteering in Buncombe, Henderson and McDowell Counties. No lodging or meals are provided.",
    requirements: ["No lodging or meals provided"],
    sourceUrl: NCVOAD_URL,
    viaAggregator: NCVOAD,
    tags: ["construction", "debris", "cleanup"],
  },
  {
    id: "ri-008",
    // claim (E2-013): "Warehouse volunteering including sorting donated goods"
    // req: (none published in the claim)
    evidenceCaseId: "E2-013",
    publishedClaim: "Warehouse volunteering including sorting donated goods",
    title: "Warehouse volunteering in Swannanoa",
    organization: "Hearts With Hands",
    disaster: HELENE,
    state: "NC",
    area: "Swannanoa, Buncombe County, NC",
    counties: ["Buncombe"],
    waysToHelp: ["volunteer_onsite"],
    remoteFriendly: false,
    summary:
      "Hearts With Hands lists warehouse volunteering in Swannanoa, including sorting donated goods.",
    requirements: [],
    sourceUrl: NCVOAD_URL,
    viaAggregator: NCVOAD,
    tags: ["warehouse", "sorting", "logistics"],
  },
  {
    id: "ri-009",
    // claim (E2-012): "Construction and rebuilding volunteers"
    // req: (none published in the claim)
    evidenceCaseId: "E2-012",
    publishedClaim: "Construction and rebuilding volunteers",
    title: "Construction and rebuilding volunteers",
    organization: "Community Organized Relief Efforts (CORE)",
    disaster: HELENE,
    state: "NC",
    area: "Black Mountain & Swannanoa, Buncombe County, NC",
    counties: ["Buncombe"],
    waysToHelp: ["volunteer_onsite", "offer_skills"],
    remoteFriendly: false,
    summary:
      "CORE is seeking construction and rebuilding volunteers in Black Mountain and Swannanoa.",
    requirements: [],
    sourceUrl: NCVOAD_URL,
    viaAggregator: NCVOAD,
    tags: ["construction", "rebuild"],
  },
  {
    id: "ri-010",
    // claim (E2-021): "Winter weatherizing of campers, including foam-board skirting"
    // req: (none published in the claim)
    evidenceCaseId: "E2-021",
    publishedClaim: "Winter weatherizing of campers, including foam-board skirting",
    title: "Winter weatherizing for campers",
    organization: "The Beacon Network",
    disaster: HELENE,
    state: "NC",
    area: "Yancey County, NC",
    counties: ["Yancey"],
    waysToHelp: ["volunteer_onsite"],
    remoteFriendly: false,
    summary:
      "The Beacon Network lists volunteer work weatherizing campers for winter in Yancey County, including foam-board skirting.",
    requirements: [],
    sourceUrl: NCVOAD_URL,
    viaAggregator: NCVOAD,
    tags: ["weatherizing", "light carpentry", "winter"],
  },
  {
    id: "ri-011",
    // claim (E2-026): "Construction and property cleanup volunteering"
    // req: (none published in the claim)
    evidenceCaseId: "E2-026",
    publishedClaim: "Construction and property cleanup volunteering",
    title: "Construction and property cleanup in Burnsville",
    organization: "North American Lutheran Church Disaster Response",
    disaster: HELENE,
    state: "NC",
    area: "Burnsville, Yancey County, NC",
    counties: ["Yancey"],
    waysToHelp: ["volunteer_onsite"],
    remoteFriendly: false,
    summary:
      "North American Lutheran Church Disaster Response lists construction and property cleanup volunteering in Burnsville.",
    requirements: [],
    sourceUrl: NCVOAD_URL,
    viaAggregator: NCVOAD,
    tags: ["construction", "cleanup", "debris"],
  },
  {
    id: "ri-012",
    // claim (E2-031): "Rebuilding volunteers; lodging and meals provided"
    // req: "Lodging and meals provided"
    evidenceCaseId: "E2-031",
    publishedClaim: "Rebuilding volunteers; lodging and meals provided",
    title: "Rebuilding volunteers, lodging and meals provided",
    organization: "Fuller Center Disaster ReBuilders",
    disaster: HELENE,
    state: "NC",
    area: "Buncombe & McDowell Counties, NC",
    counties: ["Buncombe", "McDowell"],
    waysToHelp: ["volunteer_onsite", "offer_skills"],
    remoteFriendly: false,
    summary:
      "Fuller Center Disaster ReBuilders is seeking rebuilding volunteers in Buncombe and McDowell Counties. Lodging and meals are provided.",
    requirements: ["Lodging and meals provided"],
    sourceUrl: NCVOAD_URL,
    viaAggregator: NCVOAD,
    tags: ["construction", "rebuild"],
  },
  {
    id: "ri-013",
    // claim (E2-036): "Short-term mission volunteers for 2–5 consecutive days"
    // req: "Serve 2–5 consecutive days"
    evidenceCaseId: "E2-036",
    publishedClaim: "Short-term mission volunteers for 2–5 consecutive days",
    title: "Short-term mission volunteers (2–5 days)",
    organization: "Asheville Dream Center",
    disaster: HELENE,
    state: "NC",
    area: "Buncombe County, NC",
    counties: ["Buncombe"],
    waysToHelp: ["volunteer_onsite"],
    remoteFriendly: false,
    summary:
      "Asheville Dream Center is seeking short-term mission volunteers who can serve 2 to 5 consecutive days.",
    requirements: ["Serve 2–5 consecutive days"],
    sourceUrl: NCVOAD_URL,
    viaAggregator: NCVOAD,
    tags: ["mission trip", "short-term"],
  },
  {
    id: "ri-014",
    // claim (E2-038): "Volunteer roles including onsite sorting and receiving donations"
    // req: (none published in the claim)
    evidenceCaseId: "E2-038",
    publishedClaim: "Volunteer roles including onsite sorting and receiving donations",
    title: "Sort and receive donations in Ashe County",
    organization: "Lost Province Center / Old Lansing School",
    disaster: HELENE,
    state: "NC",
    area: "Ashe County, NC",
    counties: ["Ashe"],
    waysToHelp: ["volunteer_onsite"],
    remoteFriendly: false,
    summary:
      "Lost Province Center / Old Lansing School lists volunteer roles that include sorting and receiving donations onsite.",
    requirements: [],
    sourceUrl: NCVOAD_URL,
    viaAggregator: NCVOAD,
    tags: ["warehouse", "sorting", "logistics"],
  },
  {
    id: "ri-015",
    // claim (E2-039): "Volunteer teams, preferably serving 3–7-day periods"
    // req: "Volunteers serve in teams"
    // req: "Preferred service period: 3–7 days"
    evidenceCaseId: "E2-039",
    publishedClaim: "Volunteer teams, preferably serving 3–7-day periods",
    title: "Volunteer teams for Spruce Pine & Bakersville",
    organization: "RISE Disaster Relief and Recovery",
    disaster: HELENE,
    state: "NC",
    area: "Spruce Pine & Bakersville, Mitchell County, NC",
    counties: ["Mitchell"],
    waysToHelp: ["volunteer_onsite"],
    remoteFriendly: false,
    summary:
      "RISE Disaster Relief and Recovery hosts volunteer teams in Mitchell County and prefers teams that can serve 3 to 7 days.",
    requirements: ["Volunteers serve in teams", "Preferred service period: 3–7 days"],
    sourceUrl: NCVOAD_URL,
    viaAggregator: NCVOAD,
    tags: ["teams", "groups"],
  },
  {
    id: "ri-016",
    // claim (E2-029): "Home-rebuild volunteers; register at least two weeks before arrival"
    // req: "Register at least two weeks before arrival"
    evidenceCaseId: "E2-029",
    publishedClaim: "Home-rebuild volunteers; register at least two weeks before arrival",
    title: "Home rebuild volunteers (register 2 weeks ahead)",
    organization: "Baptists on Mission",
    disaster: HELENE,
    state: "NC",
    area: "Western North Carolina",
    counties: [],
    waysToHelp: ["volunteer_onsite", "offer_skills"],
    remoteFriendly: false,
    summary:
      "Baptists on Mission is seeking volunteers to rebuild homes in western North Carolina. Volunteers must register at least two weeks before they arrive.",
    requirements: ["Register at least two weeks before arrival"],
    sourceUrl:
      "https://baptistsonmission.org/missions/disaster-response/hurricane-helene/get-involved/",
    tags: ["construction", "rebuild"],
  },
  {
    id: "ri-017",
    // claim (E2-023): "Designated donations to the Helene appeal support relief and rebuilding"
    // req: (none published in the claim)
    evidenceCaseId: "E2-023",
    publishedClaim: "Designated donations to the Helene appeal support relief and rebuilding",
    title: "Designated donations to the Helene appeal",
    organization: "Baptists on Mission",
    disaster: HELENE,
    state: "NC",
    area: "Western North Carolina",
    counties: [],
    waysToHelp: ["donate_money"],
    remoteFriendly: true,
    summary:
      "Baptists on Mission accepts designated donations to its Hurricane Helene appeal, which supports relief and rebuilding.",
    requirements: [],
    sourceUrl: "https://baptistsonmission.org/missions/disaster-response/hurricane-helene/",
    tags: ["donation", "fund"],
  },
  {
    id: "ri-018",
    // claim (E2-014): "Form to join San Angelo volunteer alerts; wait to be contacted, do not self-deploy"
    // req: "Sign up using the alerts form, then wait to be contacted"
    // req: "Do not self-deploy"
    evidenceCaseId: "E2-014",
    publishedClaim: "Form to join San Angelo volunteer alerts; wait to be contacted, do not self-deploy",
    title: "Join San Angelo volunteer alerts",
    organization: "United Ways of Texas",
    disaster: TXFLOODS,
    state: "TX",
    area: "San Angelo, TX",
    counties: [],
    waysToHelp: ["volunteer_onsite"],
    remoteFriendly: true,
    summary:
      "United Ways of Texas offers a form to join San Angelo flood volunteer alerts. You can sign up from anywhere. Then wait to be contacted; do not self-deploy.",
    requirements: [
      "Sign up using the alerts form, then wait to be contacted",
      "Do not self-deploy",
    ],
    sourceUrl: UWTX_URL,
    tags: ["alerts", "signup", "remote"],
  },
  {
    id: "ri-019",
    // claim (E2-018): "Home rebuilding for adults 18+, with registration and construction tasks"
    // req: "Adults 18+ only"
    // req: "Registration required"
    // req: "Construction tasks"
    evidenceCaseId: "E2-018",
    publishedClaim: "Home rebuilding for adults 18+, with registration and construction tasks",
    title: "Home rebuilding in San Angelo (18+)",
    organization: "Texans on Mission / Mid Texas Global Methodists",
    disaster: TXFLOODS,
    state: "TX",
    area: "San Angelo, TX",
    counties: [],
    waysToHelp: ["volunteer_onsite", "offer_skills"],
    remoteFriendly: false,
    summary:
      "Texans on Mission and Mid Texas Global Methodists are seeking adult volunteers to help rebuild homes in San Angelo. Registration is required, and the tasks are construction work.",
    requirements: ["Adults 18+ only", "Registration required", "Construction tasks"],
    sourceUrl: "https://www.texansonmission.org/rebuild-san-angelo/",
    tags: ["construction", "rebuild"],
  },
  {
    id: "ri-020",
    // claim (E2-032): "Disaster Relief Fund for Concho Valley recovery"
    // req: (none published in the claim)
    evidenceCaseId: "E2-032",
    publishedClaim: "Disaster Relief Fund for Concho Valley recovery",
    title: "Disaster Relief Fund for the Concho Valley",
    organization: "San Angelo Area Foundation",
    disaster: TXFLOODS,
    state: "TX",
    area: "Concho Valley / San Angelo, TX",
    counties: [],
    waysToHelp: ["donate_money"],
    remoteFriendly: true,
    summary:
      "San Angelo Area Foundation's Disaster Relief Fund supports flood recovery in the Concho Valley. It is listed on the United Ways of Texas flood relief page.",
    requirements: [],
    sourceUrl: UWTX_URL,
    viaAggregator: "United Ways of Texas flood relief page",
    tags: ["donation", "fund"],
  },
];

const out = rows.map((r) => ({
  ...r,
  sourceLastReviewed: REVIEWED,
  activeStatus: "not_confirmed",
  verification: VERIFICATION,
}));

writeFileSync(new URL("../data/opportunities.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
console.log(`Wrote ${out.length} listings`);
