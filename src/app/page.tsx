import { ContactSection } from "@/components/public/ContactSection";
import { FaqSection } from "@/components/public/FaqSection";
import { FeaturedDermatologistsSection } from "@/components/public/FeaturedDermatologistsSection";
import { HeroSection } from "@/components/public/HeroSection";
import { HowItWorksSection } from "@/components/public/HowItWorksSection";
import { PopularServicesSection } from "@/components/public/PopularServicesSection";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { SpecializationSection } from "@/components/public/SpecializationSection";
import { TestimonialsSection } from "@/components/public/TestimonialsSection";
import { WhyChooseSection } from "@/components/public/WhyChooseSection";
import { ScrollReveal } from "@/components/ui/smooth-scroll";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PublicNavbar />
      <main className="flex-1">
        <HeroSection />
        <ScrollReveal>
          <SpecializationSection />
        </ScrollReveal>
        <ScrollReveal>
          <FeaturedDermatologistsSection />
        </ScrollReveal>
        <ScrollReveal>
          <WhyChooseSection />
        </ScrollReveal>
        <ScrollReveal>
          <HowItWorksSection />
        </ScrollReveal>
        <ScrollReveal>
          <PopularServicesSection />
        </ScrollReveal>
        <ScrollReveal>
          <TestimonialsSection />
        </ScrollReveal>
        <ScrollReveal>
          <FaqSection />
        </ScrollReveal>
        <ScrollReveal>
          <ContactSection />
        </ScrollReveal>
      </main>
      <PublicFooter />
    </div>
  );
}
