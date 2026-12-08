import Icon from "@/components/public/Icon/Icon";
import { SECTION_Y, SHELL } from "@/components/public/LandingData/catalogue";

const STEPS = [
  {
    phase: "Phase I · Identification",
    title: "Register & Verify",
    description:
      "Create your account and complete identity verification (KYC). Once approved, you can bid in any saleroom you are invited to.",
    icon: "verified_user",
    note: "Identity verified",
  },
  {
    phase: "Phase II · Examination",
    title: "Inspect, Browse & Bid",
    description:
      "Study each lot's photographs, specifications and documents, then bid live in real time from any device.",
    icon: "gavel",
    note: "Real-time bidding",
  },
  {
    phase: "Phase III · Finality",
    title: "Win & Settle in Escrow",
    description:
      "Your payment is held in escrow and released to the consignor only once the sale is confirmed and the piece is on its way.",
    icon: "lock_clock",
    note: "Escrow protected",
  },
];

/** The bidding lifecycle: three open columns under a single hairline, large gold numerals. */
export default function HowItWorks() {
  return (
    <section id="how-it-works" className={`w-full bg-neutral-50 ${SECTION_Y}`}>
      <div className={SHELL}>
        <div className="mx-auto mb-[7vh] max-w-3xl text-center">
          <span className="label-caps tracking-[0.22em] text-brand-600">The Bidding Lifecycle</span>
          <h2 className="mt-3 text-headline-lg-mobile lg:text-headline-lg font-bold text-noir">
            Calibrated for absolute discretion
          </h2>
          <p className="mt-4 text-body-md text-neutral-600">
            A structured process that protects collectors at every stage, from listing to delivery.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-[6vh] border-t border-neutral-300/60 pt-[6vh] md:grid-cols-3 md:gap-[4vw]">
          {STEPS.map((step, i) => (
            <div key={step.title} className="flex flex-col">
              <span className="font-display text-headline-lg font-bold leading-none text-gold/40">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="label-caps mt-5 tracking-[0.16em] text-brand-600">{step.phase}</span>
              <h3 className="mt-2 text-title-lot font-bold text-noir">{step.title}</h3>
              <p className="mt-3 text-body-md leading-relaxed text-neutral-600">{step.description}</p>
              <span className="mt-auto flex items-center gap-1.5 pt-6 font-label text-[11px] font-semibold uppercase tracking-[0.14em] text-noir">
                <Icon name={step.icon} size={16} className="text-brand-600" /> {step.note}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
