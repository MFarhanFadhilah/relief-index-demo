export type WayToHelp =
  | "volunteer_onsite"
  | "volunteer_remote"
  | "donate_money"
  | "donate_supplies"
  | "offer_skills";

export type Disaster = "Hurricane Helene" | "Hurricane Isaias" | "Texas floods (San Angelo)";

export type ActiveStatus = "not_confirmed" | "confirmed_active" | "closed";

export type Opportunity = {
  id: string;
  title: string;
  organization: string;
  disaster: Disaster;
  state: string;
  area: string;
  counties: string[];
  waysToHelp: WayToHelp[];
  remoteFriendly: boolean;
  summary: string;
  requirements: string[];
  sourceUrl: string;
  viaAggregator?: string;
  sourceLastReviewed: string;
  activeStatus: ActiveStatus;
  verification: string;
  /** Team 211 Experiment 2 case id, e.g. "E2-006". */
  evidenceCaseId: string;
  /** The claim exactly as the E2 verifier approved it. */
  publishedClaim: string;
  tags: string[];
};

export const WAYS_TO_HELP: WayToHelp[] = [
  "volunteer_onsite",
  "volunteer_remote",
  "donate_money",
  "donate_supplies",
  "offer_skills",
];

export const WAY_LABELS: Record<WayToHelp, string> = {
  volunteer_onsite: "Volunteer onsite",
  volunteer_remote: "Volunteer remotely",
  donate_money: "Donate money",
  donate_supplies: "Donate supplies",
  offer_skills: "Offer skills",
};

export const DISASTERS: Disaster[] = [
  "Hurricane Helene",
  "Hurricane Isaias",
  "Texas floods (San Angelo)",
];

export const DISASTER_SHORT: Record<Disaster, string> = {
  "Hurricane Helene": "Helene",
  "Hurricane Isaias": "Isaias",
  "Texas floods (San Angelo)": "Texas floods",
};

export const STATUS_LABELS: Record<ActiveStatus, string> = {
  not_confirmed: "Not confirmed active",
  confirmed_active: "Confirmed active",
  closed: "Closed",
};
