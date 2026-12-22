import { DERMATOLOGY_SERVICES } from "@/data/public-site";
import { FeatureBento } from "@/components/ui/feature-bento";

export function SpecializationSection() {
  return (
    <FeatureBento
      eyebrow="Dermatology Specializations"
      heading="Focused clinical care for skin, hair, and scalp"
      subheading="Select a condition or treatment area to read dermatologist-reviewed guidance, common symptoms, and consultation options."
      viewAllHref="/services"
      viewAllLabel={`View all ${DERMATOLOGY_SERVICES.length} skin & hair services`}
      serviceCount={DERMATOLOGY_SERVICES.length}
    />
  );
}
