import { HOW_IT_WORKS_STEPS } from "@/data/public-site";

export function HowItWorksSection() {
  return (
    <section className="bg-[#1F4D3A] py-16 text-white sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-[13px] font-medium text-[#DCEAE2]">
            Your Care Journey
          </p>
          <h2 className="mt-1.5 font-heading text-[clamp(30px,3.4vw,48px)] font-semibold leading-[1.15] tracking-[-0.03em]">
            How Dermacare works
          </h2>
          <p className="mt-2.5 text-[16px] font-normal leading-[1.6] text-[#DCEAE2] sm:text-[18px]">
            Four clear steps from choosing your visit to following your
            dermatologist-guided care plan.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <div
              key={item.step}
              className="flex flex-col justify-between rounded-[16px] border border-white/15 bg-white/8 p-6 transition-all duration-150 hover:-translate-y-0.5 hover:bg-white/12"
            >
              <div>
                <span className="text-[13px] font-medium text-[#DCEAE2]">
                  Step {item.step}
                </span>
                <h3 className="mt-2.5 font-heading text-[19px] font-semibold leading-[1.3] tracking-[-0.02em] text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-[14.5px] font-normal leading-[1.6] text-[#DCEAE2]">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
