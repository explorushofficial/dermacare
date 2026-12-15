import type {
  AnatomicalMapView,
  BodyAreaCategory,
  ObservationCondition,
  ObservationSeverity,
  PhotoViewOption,
} from "@/types/domain";

export const DEFAULT_PHOTO_VIEWS: PhotoViewOption[] = [
  // Face
  { id: "face_front", area: "face", key: "front", label: "Front", active: true },
  { id: "face_left_profile", area: "face", key: "left_profile", label: "Left profile", active: true },
  { id: "face_right_profile", area: "face", key: "right_profile", label: "Right profile", active: true },
  { id: "face_left_45", area: "face", key: "left_45", label: "Left 45-degree", active: true },
  { id: "face_right_45", area: "face", key: "right_45", label: "Right 45-degree", active: true },
  { id: "face_forehead", area: "face", key: "forehead_closeup", label: "Forehead close-up", active: true },
  { id: "face_left_cheek", area: "face", key: "left_cheek", label: "Left cheek", active: true },
  { id: "face_right_cheek", area: "face", key: "right_cheek", label: "Right cheek", active: true },
  { id: "face_chin_jawline", area: "face", key: "chin_jawline", label: "Chin and jawline", active: true },

  // Body
  { id: "body_front", area: "body", key: "body_front", label: "Front", active: true },
  { id: "body_back", area: "body", key: "body_back", label: "Back", active: true },
  { id: "body_left_side", area: "body", key: "body_left_side", label: "Left side", active: true },
  { id: "body_right_side", area: "body", key: "body_right_side", label: "Right side", active: true },
  { id: "body_closeup", area: "body", key: "body_closeup", label: "Close-up of affected region", active: true },

  // Hair
  { id: "hair_front_hairline", area: "hair", key: "front_hairline", label: "Front hairline", active: true },
  { id: "hair_top", area: "hair", key: "top", label: "Top", active: true },
  { id: "hair_crown", area: "hair", key: "crown", label: "Crown", active: true },
  { id: "hair_left_temple", area: "hair", key: "left_temple", label: "Left temple", active: true },
  { id: "hair_right_temple", area: "hair", key: "right_temple", label: "Right temple", active: true },
  { id: "hair_back_scalp", area: "hair", key: "back_scalp", label: "Back of scalp", active: true },
];

export const OBSERVATION_CONDITIONS: readonly ObservationCondition[] = [
  "Acne",
  "Hyperpigmentation",
  "Melasma",
  "Scarring",
  "Erythema",
  "Dryness",
  "Hair Thinning",
  "Other",
];

export const OBSERVATION_SEVERITIES: readonly ObservationSeverity[] = [
  "Mild",
  "Moderate",
  "Severe",
];

export interface AnatomicalRegionDef {
  key: string;
  label: string;
  views: AnatomicalMapView[];
  defaultX: number;
  defaultY: number;
}

export const FACE_REGIONS: readonly AnatomicalRegionDef[] = [
  { key: "forehead", label: "Forehead", views: ["front", "left_profile", "right_profile"], defaultX: 50, defaultY: 22 },
  { key: "glabella", label: "Glabella", views: ["front"], defaultX: 50, defaultY: 32 },
  { key: "left_temple", label: "Left temple", views: ["front", "left_profile"], defaultX: 74, defaultY: 33 },
  { key: "right_temple", label: "Right temple", views: ["front", "right_profile"], defaultX: 26, defaultY: 33 },
  { key: "under_eye", label: "Under-eye region", views: ["front", "left_profile", "right_profile"], defaultX: 37, defaultY: 44 },
  { key: "nose", label: "Nose", views: ["front", "left_profile", "right_profile"], defaultX: 50, defaultY: 50 },
  { key: "left_cheek", label: "Left cheek", views: ["front", "left_profile"], defaultX: 67, defaultY: 54 },
  { key: "right_cheek", label: "Right cheek", views: ["front", "right_profile"], defaultX: 33, defaultY: 54 },
  { key: "perioral", label: "Perioral region", views: ["front", "left_profile", "right_profile"], defaultX: 50, defaultY: 66 },
  { key: "chin", label: "Chin", views: ["front", "left_profile", "right_profile"], defaultX: 50, defaultY: 79 },
  { key: "jawline", label: "Jawline", views: ["front", "left_profile", "right_profile"], defaultX: 68, defaultY: 73 },
];

export const BODY_REGIONS: readonly AnatomicalRegionDef[] = [
  { key: "neck", label: "Neck", views: ["front", "back"], defaultX: 50, defaultY: 16 },
  { key: "shoulders", label: "Shoulders", views: ["front", "back"], defaultX: 30, defaultY: 22 },
  { key: "chest", label: "Chest", views: ["front"], defaultX: 50, defaultY: 28 },
  { key: "back", label: "Back", views: ["back"], defaultX: 50, defaultY: 32 },
  { key: "abdomen", label: "Abdomen", views: ["front"], defaultX: 50, defaultY: 42 },
  { key: "upper_arms", label: "Upper arms", views: ["front", "back"], defaultX: 22, defaultY: 33 },
  { key: "forearms", label: "Forearms", views: ["front", "back"], defaultX: 18, defaultY: 46 },
  { key: "hands", label: "Hands", views: ["front", "back"], defaultX: 15, defaultY: 56 },
  { key: "thighs", label: "Thighs", views: ["front", "back"], defaultX: 41, defaultY: 63 },
  { key: "lower_legs", label: "Lower legs", views: ["front", "back"], defaultX: 41, defaultY: 80 },
  { key: "feet", label: "Feet", views: ["front", "back"], defaultX: 41, defaultY: 93 },
];

export const CONSENT_TEMPLATES = {
  clinical_photography: {
    version: "v2026.1-clinical-photo",
    title: "Clinical Photography & Medical Record Consent",
    wording:
      "I authorize the clinic to capture and privately store clinical photographs of my skin, hair, or treated areas strictly for medical documentation, longitudinal treatment evaluation, and doctor-patient consultation. I understand these images will NOT be published or used for marketing, and I may revoke this consent at any time.",
  },
  marketing_publication: {
    version: "v2026.1-marketing-pub",
    title: "Optional De-identified Educational / Publication Consent",
    wording:
      "I separately authorize the clinic to use de-identified clinical photographs for medical education or clinic showcase only after explicit doctor review. Declining this consent does not affect my clinical treatment or clinical photography care.",
  },
  patient_communication: {
    version: "v2026.1-communication",
    title: "Care Reminders & Routine Follow-up Communication Consent",
    wording:
      "I consent to receive appointment reminders, skincare routine refill checks, and follow-up scheduling messages from the clinic via approved communication channels.",
  },
} as const;

export function getBodyAreaLabel(area: BodyAreaCategory): string {
  if (area === "face") return "Face";
  if (area === "body") return "Body";
  return "Hair & Scalp";
}
