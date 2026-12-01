export type Ad = {
  id: string;
  name: string;
  placement: string;
  status: "DRAFT" | "ACTIVE" | "PAUSED" | "EXPIRED";
  imageUrl?: string | null;
  targetUrl?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
};

export const placements = {
  ENTRY_POPUP: "प्रवेश पपअप",
  HEADER: "गृहपृष्ठ ब्यानर",
  SIDEBAR: "साइडबार (पुरानो स्थान)",
  INLINE: "लेखभित्र (पुरानो स्थान)",
} as const;

export function placementName(placement: string) {
  return placements[placement as keyof typeof placements] || placement;
}

export function campaignStatus(ad: Ad) {
  if (ad.status === "DRAFT") return "मस्यौदा";
  if (ad.status === "PAUSED") return "रोकिएको";
  if (
    ad.status === "EXPIRED" ||
    (ad.endsAt && Date.parse(ad.endsAt) <= Date.now())
  )
    return "समाप्त";
  if (ad.startsAt && Date.parse(ad.startsAt) > Date.now()) return "तालिकाबद्ध";
  return "सक्रिय";
}

const nepal = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kathmandu",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export function toNepalInput(iso?: string | null) {
  return iso ? nepal.format(new Date(iso)).replace(" ", "T") : "";
}
export function fromNepalInput(value: string) {
  return value ? new Date(value + "+05:45").toISOString() : null;
}
