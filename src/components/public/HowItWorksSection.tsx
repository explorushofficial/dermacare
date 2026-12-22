import { HOW_IT_WORKS_STEPS } from "@/data/public-site";

export function HowItWorksSection() {
  return (
    <section className="bg-[#1F4D3A] py-16 text-white sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A9C3B0]">
            Your Care Journey
          </p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-tight sm:text-[32px]">
            How Dermacare works
          </h2>
          <p className="mt-2 text-[15px] text-[#E3EEE8]">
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
                <span className="font-mono text-xs font-semibold text-[#A9C3B0]">
                  STEP {item.step}
                </span>
                <h3 className="mt-2.5 text-[15.5px] font-semibold text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-[#E3EEE8]">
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
