import { DEMO_CLINICS, DEMO_DOCTORS } from "./demo-foundation";

export interface PublicDoctor {
  id: string;
  slug: string;
  displayName: string;
  initials: string;
  qualifications: string[];
  experienceYears: number;
  specializations: string[];
  clinicId: string;
  clinicName: string;
  clinicBranch: string;
  city: string;
  languages: string[];
  consultationTypes: ("In-clinic" | "Online")[];
  feePaise: number;
  verificationStatus: "verified" | "pending";
  registrationNo?: string;
  bio: string;
  nextAvailableLabel: string;
  isDemo: true;
}

export interface DermatologyService {
  slug: string;
  title: string;
  category: "skin" | "hair";
  featuredSpecialization?: boolean;
  shortDescription: string;
  overview: string;
  commonSymptoms: string[];
  whenToConsult: string[];
  treatmentOptions: string[];
  faqs: { q: string; a: string }[];
}

export const PUBLIC_DOCTORS: PublicDoctor[] = [
  {
    id: DEMO_DOCTORS[0].id,
    slug: "dr-meera-patil",
    displayName: DEMO_DOCTORS[0].displayName,
    initials: "MP",
    qualifications: DEMO_DOCTORS[0].qualifications,
    experienceYears: 11,
    specializations: DEMO_DOCTORS[0].specializations,
    clinicId: DEMO_CLINICS[0].id,
    clinicName: DEMO_CLINICS[0].name,
    clinicBranch: DEMO_CLINICS[0].branchName,
    city: DEMO_CLINICS[0].city,
    languages: ["English", "Kannada", "Hindi", "Marathi"],
    consultationTypes: ["In-clinic", "Online"],
    feePaise: DEMO_DOCTORS[0].feePaise,
    verificationStatus: DEMO_DOCTORS[0].verificationStatus,
    registrationNo: DEMO_DOCTORS[0].registrationNo,
    bio: "Consultant dermatologist focusing on evidence-based management of adult and adolescent acne, melasma, barrier repair, and chronic inflammatory skin conditions.",
    nextAvailableLabel: "Tomorrow, 10:00 AM",
    isDemo: true,
  },
  {
    id: DEMO_DOCTORS[1].id,
    slug: "dr-rohan-deshmukh",
    displayName: DEMO_DOCTORS[1].displayName,
    initials: "RD",
    qualifications: DEMO_DOCTORS[1].qualifications,
    experienceYears: 8,
    specializations: DEMO_DOCTORS[1].specializations,
    clinicId: DEMO_CLINICS[0].id,
    clinicName: DEMO_CLINICS[0].name,
    clinicBranch: DEMO_CLINICS[0].branchName,
    city: DEMO_CLINICS[0].city,
    languages: ["English", "Hindi", "Kannada"],
    consultationTypes: ["In-clinic"],
    feePaise: DEMO_DOCTORS[1].feePaise,
    verificationStatus: DEMO_DOCTORS[1].verificationStatus,
    registrationNo: DEMO_DOCTORS[1].registrationNo,
    bio: "Dermatologist and procedural specialist focusing on trichoscopy-guided hair loss care, microneedling for post-acne scars, and laser-assisted skin protocols.",
    nextAvailableLabel: "Tomorrow, 11:30 AM",
    isDemo: true,
  },
  {
    id: DEMO_DOCTORS[2].id,
    slug: "dr-ananya-joshi",
    displayName: DEMO_DOCTORS[2].displayName,
    initials: "AJ",
    qualifications: DEMO_DOCTORS[2].qualifications,
    experienceYears: 9,
    specializations: DEMO_DOCTORS[2].specializations,
    clinicId: DEMO_CLINICS[1].id,
    clinicName: DEMO_CLINICS[1].name,
    clinicBranch: DEMO_CLINICS[1].branchName,
    city: DEMO_CLINICS[1].city,
    languages: ["English", "Marathi", "Hindi"],
    consultationTypes: ["In-clinic", "Online"],
    feePaise: DEMO_DOCTORS[2].feePaise,
    verificationStatus: DEMO_DOCTORS[2].verificationStatus,
    registrationNo: DEMO_DOCTORS[2].registrationNo,
    bio: "Clinical dermatologist managing atopic dermatitis, psoriasis, pediatric rashes, and fungal skin infections with structured follow-up care.",
    nextAvailableLabel: "Today, 04:30 PM",
    isDemo: true,
  },
];

export const DERMATOLOGY_SERVICES: DermatologyService[] = [
  {
    slug: "acne",
    title: "Acne",
    category: "skin",
    featuredSpecialization: true,
    shortDescription:
      "Structured evaluation and medical treatment plans for comedonal, inflammatory, and hormonal acne.",
    overview:
      "Acne vulgaris involves follicular inflammation, excess sebum, and microbial colonization. Early dermatologist assessment helps reduce active breakouts and lower the risk of long-term post-inflammatory marks or scarring.",
    commonSymptoms: [
      "Persistent blackheads and whiteheads (comedones)",
      "Tender red papules or pus-filled pustules",
      "Deep cystic nodules along the jawline, cheeks, or back",
      "Post-acne dark spots or early textural changes",
    ],
    whenToConsult: [
      "Over-the-counter cleansers have not improved breakouts after 6–8 weeks",
      "Lesions are painful, deep, or leaving dark marks and scars",
      "Acne flares cyclically or alongside irregular cycles",
    ],
    treatmentOptions: [
      "Targeted topical retinoids and antimicrobial regimens",
      "Prescription oral therapy when clinically indicated",
      "Adjunctive salicylic or mandelic chemical peels",
      "Barrier-safe non-comedogenic skincare guidance",
    ],
    faqs: [
      {
        q: "How long does medical acne treatment typically take?",
        a: "Most prescription regimens require 6 to 12 weeks of consistent use before meaningful clearing is assessed at follow-up.",
      },
      {
        q: "Do I need an in-clinic visit or is online consultation suitable?",
        a: "Mild-to-moderate acne reviews can begin online with clear photographs, while severe nodulocystic acne or procedural peels are evaluated in-clinic.",
      },
    ],
  },
  {
    slug: "acne-scars",
    title: "Acne Scars",
    category: "skin",
    shortDescription:
      "Procedural assessment for ice-pick, boxcar, and rolling scars tailored to Indian skin phototypes.",
    overview:
      "Post-acne scarring occurs when deeper dermal inflammation heals with altered collagen architecture. Treatment planning begins only after active acne is stabilized and depends on scar depth and skin type.",
    commonSymptoms: [
      "Indented boxcar, rolling, or narrow ice-pick depressions",
      "Uneven cheek or temple texture under angled light",
      "Raised keloidal or hypertrophic scars on jawline or chest",
    ],
    whenToConsult: [
      "Active breakouts are controlled and textured depressions persist",
      "You want an assessment of realistic session counts before procedures",
    ],
    treatmentOptions: [
      "Medical microneedling / collagen induction sessions",
      "Targeted subcision for tethered rolling scars",
      "Fractional resurfacing protocols suited to darker skin tones",
      "Intralesional therapy for raised hypertrophic scars",
    ],
    faqs: [
      {
        q: "Can acne scars be erased in a single session?",
        a: "Scar remodelling is gradual and usually requires a staged series of sessions spaced 4–6 weeks apart; outcomes vary by scar type and skin healing response.",
      },
    ],
  },
  {
    slug: "pigmentation",
    title: "Pigmentation",
    category: "skin",
    featuredSpecialization: true,
    shortDescription:
      "Diagnosis-first care for post-inflammatory hyperpigmentation, sun spots, and uneven tone.",
    overview:
      "Hyperpigmentation in Indian skin frequently stems from sun exposure, post-acne inflammation, friction, or hormonal triggers. Identifying pigment depth guides safe topical and procedural choices.",
    commonSymptoms: [
      "Localized dark patches following healed rashes or breakouts",
      "Uneven facial or neck tone and sun-exposed tanning",
      "Freckles or solar lentigines on cheeks and forearms",
    ],
    whenToConsult: [
      "Dark spots persist for months or darken with sun exposure",
      "Prior fairness or steroid-containing creams caused thinning or rebound darkening",
    ],
    treatmentOptions: [
      "Broad-spectrum photoprotection including visible-light tinted sunscreens",
      "Clinically supervised pigment-modulating topicals",
      "Gentle superficial brightening peels",
    ],
    faqs: [
      {
        q: "Why should steroid-based brightening creams be avoided?",
        a: "Unsupervised steroid creams can cause skin thinning, visible blood vessels, and severe rebound pigmentation once stopped.",
      },
    ],
  },
  {
    slug: "melasma",
    title: "Melasma",
    category: "skin",
    shortDescription:
      "Long-term pigment control combining medical topicals, photoprotection, and cautious maintenance.",
    overview:
      "Melasma presents as symmetric brownish patches across the cheeks, forehead, or upper lip. Because UV, visible light, and heat can trigger recurrence, management prioritizes gentle, sustained control rather than harsh peeling.",
    commonSymptoms: [
      "Symmetrical brown or slate-grey patches on cheeks, nose bridge, or forehead",
      "Darkening after midday sun or kitchen heat exposure",
    ],
    whenToConsult: [
      "Facial patches gradually expand or recur after home remedies",
      "You need a pregnancy-safe or maintenance-focused regimen",
    ],
    treatmentOptions: [
      "Dermatologist-prescribed depigmenting combinations",
      "Strict iron-oxide tinted sunscreen routines",
      "Low-irritation superficial peels when appropriate",
    ],
    faqs: [
      {
        q: "Is melasma permanently cured?",
        a: "Melasma is a chronic tendency that responds well to medical care, though ongoing sun protection and maintenance are essential to minimize recurrence.",
      },
    ],
  },
  {
    slug: "eczema",
    title: "Eczema",
    category: "skin",
    featuredSpecialization: true,
    shortDescription:
      "Barrier-focused care for atopic, contact, and hand eczema to calm itching and prevent flares.",
    overview:
      "Eczema (dermatitis) weakens the skin barrier, leading to dry, itchy, inflamed patches. Dermatologists identify environmental or contact triggers and build both flare-control and daily maintenance plans.",
    commonSymptoms: [
      "Intense itching, dryness, and redness in skin folds or hands",
      "Scaly, cracked, or weeping patches during flares",
      "Recurring reactions after fragrances, metals, or detergents",
    ],
    whenToConsult: [
      "Itching disrupts sleep or daily work",
      "Skin shows signs of secondary infection such as yellow crusting or warmth",
    ],
    treatmentOptions: [
      "Ceramide-rich barrier repair emollients",
      "Short-course targeted anti-inflammatory topicals",
      "Allergen avoidance and gentle cleanser guidance",
    ],
    faqs: [
      {
        q: "Can eczema be managed without strong daily steroids?",
        a: "Yes. Anti-inflammatory creams are typically used briefly for acute flares, while daily moisturizers and non-steroidal options maintain remission.",
      },
    ],
  },
  {
    slug: "psoriasis",
    title: "Psoriasis",
    category: "skin",
    shortDescription:
      "Medical evaluation for plaque, scalp, and nail psoriasis with structured severity tracking.",
    overview:
      "Psoriasis is an immune-mediated inflammatory condition causing well-demarcated scaly plaques on the skin or scalp. Comprehensive care monitors skin, scalp, nail, and joint symptoms together.",
    commonSymptoms: [
      "Raised red plaques with silvery-white scales on elbows, knees, or back",
      "Thickened scalp scaling beyond ordinary dandruff",
      "Nail pitting or joint stiffness alongside skin plaques",
    ],
    whenToConsult: [
      "Plaques spread, crack, or involve the scalp, nails, or joints",
      "Over-the-counter coal tar or moisturizers no longer keep plaques comfortable",
    ],
    treatmentOptions: [
      "Topical vitamin D analogues, keratolytics, and anti-inflammatories",
      "Phototherapy or systemic medical therapy when widespread",
      "Structured PASI progress monitoring across visits",
    ],
    faqs: [
      {
        q: "Is psoriasis contagious?",
        a: "No. Psoriasis is a non-infectious immune-mediated condition and cannot spread through touch.",
      },
    ],
  },
  {
    slug: "skin-allergies",
    title: "Skin Allergies",
    category: "skin",
    featuredSpecialization: true,
    shortDescription:
      "Prompt assessment for urticaria (hives), contact dermatitis, and cosmetic reactions.",
    overview:
      "Allergic skin reactions range from sudden itchy hives to delayed rashes caused by hair dyes, metals, plants, or topical products. Pinpointing triggers prevents repeated episodes.",
    commonSymptoms: [
      "Sudden raised itchy welts (urticaria) that shift locations",
      "Red, swollen, or blistering rash where a product touched skin",
      "Recurring reactions after hair colour, footwear, or jewellery",
    ],
    whenToConsult: [
      "Hives persist beyond a few days or recur frequently",
      "Seek urgent emergency care immediately if swelling affects lips, tongue, or breathing",
    ],
    treatmentOptions: [
      "Non-sedating antihistamine regimens",
      "Targeted topical calming therapy",
      "Structured trigger diary and patch-testing guidance",
    ],
    faqs: [
      {
        q: "Should I stop suspected creams before my appointment?",
        a: "Bring photos or packaging of all products used over the preceding two weeks so your dermatologist can review ingredients accurately.",
      },
    ],
  },
  {
    slug: "laser-procedures",
    title: "Laser Procedures",
    category: "skin",
    featuredSpecialization: true,
    shortDescription:
      "Dermatologist-supervised laser hair reduction, pigment toning, and scar protocols.",
    overview:
      "Medical lasers require precise wavelength and fluence selection for melanin-rich Indian skin. Every procedure begins with a physician assessment, consent review, and test-patch evaluation where indicated.",
    commonSymptoms: [
      "Unwanted facial or body hair growth (including PCOS-associated hirsutism)",
      "Stubborn post-acne textural scars or targeted pigment lesions",
    ],
    whenToConsult: [
      "Before booking laser sessions, to verify skin readiness and rule out photosensitivity or recent isotretinoin use",
    ],
    treatmentOptions: [
      "Diode / Nd:YAG laser hair reduction protocols",
      "Q-switched toning for select dermal pigment indications",
      "Fractional resurfacing planned by a dermatologist",
    ],
    faqs: [
      {
        q: "Are laser sessions safe on darker Indian skin tones?",
        a: "When appropriate wavelengths, cooling, and conservative settings are selected by a trained dermatologist, risk of post-inflammatory marks is minimized.",
      },
    ],
  },
  {
    slug: "chemical-peels",
    title: "Chemical Peels",
    category: "skin",
    shortDescription:
      "Controlled medical exfoliation for acne, dullness, and superficial hyperpigmentation.",
    overview:
      "Medical chemical peels use calibrated organic acids (such as salicylic, glycolic, mandelic, or lactic acid) to accelerate epidermal turnover under clinical supervision.",
    commonSymptoms: [
      "Comedonal congestion and mild post-acne marks",
      "Photodamage and uneven superficial skin tone",
    ],
    whenToConsult: [
      "You want structured in-clinic exfoliation paired with pre- and post-peel sun care",
    ],
    treatmentOptions: [
      "Salicylic acid peels for oily, acne-prone skin",
      "Mandelic or lactic peels for sensitive pigment-prone skin",
      "Glycolic peels for superficial texture and brightness",
    ],
    faqs: [
      {
        q: "Will my skin visibly peel off for days?",
        a: "Most superficial dermatology peels cause only mild dryness or micro-flaking for 2–4 days when strict sunscreen and moisturizer are followed.",
      },
    ],
  },
  {
    slug: "skin-rejuvenation",
    title: "Skin Rejuvenation",
    category: "skin",
    featuredSpecialization: true,
    shortDescription:
      "Evidence-guided hydration, barrier restoration, and photoaging care.",
    overview:
      "Skin rejuvenation focuses on protecting dermal collagen, repairing UV-related dullness, and supporting healthy skin texture without exaggerated promises.",
    commonSymptoms: [
      "Dull, dehydrated complexion and fine sun-induced lines",
      "Uneven tone and compromised skin barrier from harsh products",
    ],
    whenToConsult: [
      "You prefer a physician-guided regimen over trial-and-error multi-step cosmetics",
    ],
    treatmentOptions: [
      "Medical retinoid and antioxidant skincare plans",
      "Superficial hydrating peels and microneedling sessions",
      "Preventive photoprotection counselling",
    ],
    faqs: [
      {
        q: "Do I need invasive procedures for healthy skin?",
        a: "Often a consistent cleanser, sunscreen, and targeted active prescribed for your skin type delivers foundational improvement before any procedure is considered.",
      },
    ],
  },
  {
    slug: "hair-loss",
    title: "Hair Loss",
    category: "hair",
    featuredSpecialization: true,
    shortDescription:
      "Root-cause hair fall diagnosis separating telogen effluvium, nutritional gaps, and pattern loss.",
    overview:
      "Excess shedding and gradual thinning have different underlying causes. A dermatologist evaluates scalp density, hair pull patterns, nutrition/thyroid history, and medical triggers before recommending therapy.",
    commonSymptoms: [
      "Sudden increase in hair strands on pillows or during washing",
      "Widening central part or receding hairline",
      "Shedding 2–3 months after illness, stress, or rapid weight change",
    ],
    whenToConsult: [
      "Heavy shedding lasts longer than 6–8 weeks",
      "Visible scalp thinning or patchy loss develops",
    ],
    treatmentOptions: [
      "Targeted nutritional and blood-work evaluation when indicated",
      "Evidence-based topical or oral hair-growth medications",
      "In-clinic supportive scalp therapies such as PRP",
    ],
    faqs: [
      {
        q: "Why do I need lab tests for hair fall?",
        a: "Iron deficiency, vitamin D/B12 insufficiency, and thyroid imbalance frequently worsen hair shedding and are checked when clinically relevant.",
      },
    ],
  },
  {
    slug: "alopecia",
    title: "Alopecia",
    category: "hair",
    shortDescription:
      "Specialized care for patchy alopecia areata, androgenetic alopecia, and scarring alopecias.",
    overview:
      "Alopecia encompasses autoimmune patchy hair loss (alopecia areata), patterned thinning, and inflammatory scarring scalp conditions where early diagnosis helps preserve follicles.",
    commonSymptoms: [
      "Smooth, round bald patches on scalp, beard, or eyebrows",
      "Progressive crown or temporal thinning",
      "Patchy hair loss accompanied by scalp tenderness or redness",
    ],
    whenToConsult: [
      "Any sudden smooth bald patch appears",
      "Hair loss is accompanied by scalp pain, burning, or scaling",
    ],
    treatmentOptions: [
      "Trichoscopy scalp examination",
      "Targeted immunomodulatory or intralesional therapies for alopecia areata",
      "Long-term stabilization plans for pattern alopecia",
    ],
    faqs: [
      {
        q: "Can patchy alopecia areata regrow?",
        a: "Limited patches frequently respond to early dermatologist-guided treatment, though individual regrowth timelines vary.",
      },
    ],
  },
  {
    slug: "dandruff",
    title: "Dandruff",
    category: "hair",
    shortDescription:
      "Targeted antifungal and anti-inflammatory scalp care for seborrheic dermatitis and flaking.",
    overview:
      "Persistent dandruff (seborrheic dermatitis) is driven by scalp oil, Malassezia yeast sensitivity, and inflammation—often flaring in humid weather or winter dryness.",
    commonSymptoms: [
      "White or yellowish oily flakes on scalp, eyebrows, or beard",
      "Itchy, mildly red scalp that returns quickly after regular shampooing",
    ],
    whenToConsult: [
      "Store-bought anti-dandruff shampoos fail to control itching or thick scaling",
      "Flaking spreads to the ears, forehead, or chest",
    ],
    treatmentOptions: [
      "Medicated antifungal shampoos with correct contact-time instructions",
      "Short-term soothing scalp lotions for inflammatory flares",
      "Gentle hair-care routine adjustments",
    ],
    faqs: [
      {
        q: "Does oiling the scalp cure dandruff?",
        a: "Leaving heavy oils overnight on a seborrheic scalp can worsen flaking by feeding scalp yeast; your doctor can advise safe conditioning alternatives.",
      },
    ],
  },
  {
    slug: "scalp-conditions",
    title: "Scalp Conditions",
    category: "hair",
    featuredSpecialization: true,
    shortDescription:
      "Diagnostic care for scalp psoriasis, folliculitis, fungal tinea capitis, and sensitive scalp.",
    overview:
      "Scalp itching, bumps, and thick scales can stem from psoriasis, bacterial folliculitis, or fungal infections—each requiring a distinct medical approach.",
    commonSymptoms: [
      "Painful pimples or pustules across the scalp",
      "Thick silvery plaques extending past the hairline",
      "Itchy circular scaling with broken hair shafts",
    ],
    whenToConsult: [
      "Scalp bumps are painful, oozing, or leaving small bald spots",
      "Thick scaling does not soften with regular washes",
    ],
    treatmentOptions: [
      "Clinical scalp microscopy / KOH evaluation when fungal infection is suspected",
      "Targeted antimicrobial, antifungal, or keratolytic scalp solutions",
    ],
    faqs: [
      {
        q: "Are scalp pimples just heat?",
        a: "Recurring scalp pustules are often folliculitis and benefit from targeted antibacterial washes or prescribed topicals rather than squeezing.",
      },
    ],
  },
  {
    slug: "hair-thinning",
    title: "Hair Thinning",
    category: "hair",
    shortDescription:
      "Early density assessment and medical stabilization for diffuse or patterned thinning.",
    overview:
      "Gradual reduction in ponytail volume or widening of the hair part often reflects miniaturization of hair follicles, where early intervention helps preserve existing hair density.",
    commonSymptoms: [
      "Decreased ponytail thickness or increased scalp visibility under bright light",
      "Finer, shorter hairs growing along the crown or temples",
    ],
    whenToConsult: [
      "You notice progressive density changes over 3–6 months",
    ],
    treatmentOptions: [
      "Digital hair density baseline tracking across follow-ups",
      "Clinically proven topical/oral medical stabilization",
      "Nutritional optimization and gentle styling advice",
    ],
    faqs: [
      {
        q: "When is the best time to address hair thinning?",
        a: "Early evaluation while hair follicles remain active yields better stabilization than waiting until advanced thinning develops.",
      },
    ],
  },
  {
    slug: "hair-restoration",
    title: "Hair Restoration Consultations",
    category: "hair",
    shortDescription:
      "Unbiased medical evaluation for PRP therapy and surgical vs. non-surgical options.",
    overview:
      "Hair restoration consultations assess donor density, stability of hair loss, and realistic goals before deciding between medical therapy, PRP sessions, or surgical referral.",
    commonSymptoms: [
      "Established pattern baldness seeking structured medical vs. procedural clarity",
    ],
    whenToConsult: [
      "Before committing to any costly hair restoration package, to obtain an objective dermatologist assessment",
    ],
    treatmentOptions: [
      "Pre-procedure stabilization with medical therapy",
      "Autologous PRP session protocols where appropriate",
      "Objective candidacy review for hair transplantation",
    ],
    faqs: [
      {
        q: "Does Dermacare guarantee specific hair regrowth percentages?",
        a: "No ethical dermatology clinic guarantees regrowth outcomes; your specialist discusses realistic expectations based on your scalp exam.",
      },
    ],
  },
];

export const WHY_CHOOSE_ITEMS = [
  {
    title: "Dermatology-Focused Platform",
    description:
      "Built exclusively for skin, hair, scalp, and aesthetic dermatology—never diluted across unrelated hospital departments.",
  },
  {
    title: "Access to Qualified Specialists",
    description:
      "Review doctor qualifications, registration verification status, languages spoken, and clinic locations transparently.",
  },
  {
    title: "Easy Appointment Booking",
    description:
      "Choose your specialist, clinic branch, visit type, and real available slot in a guided booking experience.",
  },
  {
    title: "Organized Patient Records",
    description:
      "Keep authorised prescriptions, treatment plan progress, and follow-up instructions structured in one portal.",
  },
  {
    title: "Follow-up Support",
    description:
      "Stay on track with scheduled recall reminders and session tracking between clinic visits.",
  },
  {
    title: "Convenient Digital Access",
    description:
      "Access shared prescriptions and appointment details online, backed by clinic-controlled consent settings.",
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Discover a dermatologist",
    description:
      "Filter specialists by skin or hair concern, city, fee, language, and in-clinic or online consultation support.",
  },
  {
    step: "02",
    title: "Choose your preferred appointment",
    description:
      "Select the clinic branch, consultation type, date, and open time slot that fits your schedule.",
  },
  {
    step: "03",
    title: "Book your consultation",
    description:
      "Confirm your details in seconds and receive a unique appointment ID with server-verified slot reservation.",
  },
  {
    step: "04",
    title: "Meet your dermatologist",
    description:
      "Consult in person or online with structured dermatology intake and allergy-aware prescribing.",
  },
  {
    step: "05",
    title: "Continue your treatment journey",
    description:
      "View shared prescriptions, track treatment plan sessions, and manage follow-up visits smoothly.",
  },
];

export const HOMEPAGE_FAQS = [
  {
    q: "How do I know if a dermatologist's credentials are verified on Dermacare?",
    a: "Dermacare displays a 'Credentials verified' badge only when a clinic administrator has verified the specialist's medical council registration number on record. Unverified profiles never display a verified badge.",
  },
  {
    q: "Can I book both in-clinic and online dermatology consultations?",
    a: "Yes, where a dermatologist supports online consultations, you can choose between In-clinic and Online during Step 3 of the booking flow.",
  },
  {
    q: "Are my prescriptions and clinical photos private?",
    a: "Yes. Clinical records, photos, and prescriptions are stored privately with role-based access control and clinic-managed patient sharing permissions.",
  },
  {
    q: "Do dermatology treatments guarantee instant results?",
    a: "No. Skin and hair conditions respond gradually and individually to medical care. All service pages on Dermacare are educational and never promise guaranteed outcomes.",
  },
];
