import Icon from "@/components/public/Icon/Icon";
import { SECTION_Y, SHELL } from "@/components/public/LandingData/catalogue";

const PILLARS = [
  {
    icon: "badge",
    title: "Verified Bidders",
    body: "Every bidder completes identity verification (KYC) before a paddle is issued. No anonymous bids, ever.",
    tag: "KYC before first bid",
  },
  {
    icon: "verified",
    title: "Protected Checkout",
    body: "Protected checkout via certified independent appraisals. Provenix provides a secure P2P escrow framework and does not appraise items itself.",
    tag: "Independent appraisals",
  },
  {
    icon: "account_balance",
    title: "Secured by Escrow",
    body: "Winning funds are held in escrow and released to the consignor only once the sale is confirmed.",
    tag: "Released on confirmation",
  },
  {
    icon: "local_shipping",
    title: "Insured Transit",
    body: "Pieces travel insured from consignor to collector, with tracking from saleroom to front door.",
    tag: "Saleroom to door",
  },
];

/** The Provenix promise: a full-bleed noir band, four pillars divided by hairlines. */
export default function Trust() {
  return (
    <section className={`relative isolate w-full overflow-hidden bg-noir text-ivory ${SECTION_Y}`}>
      <div aria-hidden="true" className="absolute -left-[8vw] top-1/2 -z-10 h-[55vh] w-[55vh] -translate-y-1/2 rounded-full bg-gold/10 blur-3xl" />
      <div className={SHELL}>
        <div className="mx-auto mb-[7vh] max-w-3xl text-center">
          <span className="label-caps tracking-[0.22em] text-gold">The Provenix Promise</span>
          <h2 className="mt-3 text-headline-lg-mobile lg:text-headline-lg font-bold text-ivory">
            An architecture of trust
          </h2>
          <p className="mt-4 text-body-md text-champagne/80">
            The discretion of a historic auction room, with the verification and settlement a modern collector expects.
          </p>
        </div>

        <div className="grid grid-cols-1 border-y border-ivory/10 md:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-ivory/10">
          {PILLARS.map((p, i) => (
            <div
              key={p.title}
              className={`flex flex-col gap-3 py-[5vh] md:px-[2vw] ${i > 0 ? "max-lg:border-t max-lg:border-ivory/10" : ""} ${
                i === 0 ? "lg:pl-0" : ""
              } ${i === PILLARS.length - 1 ? "lg:pr-0" : ""}`}
            >
              <Icon name={p.icon} size={28} weight={300} className="text-gold" />
              <h3 className="mt-2 text-[19px] font-bold tracking-tight text-ivory">{p.title}</h3>
              <p className="text-body-sm leading-relaxed text-champagne/75">{p.body}</p>
              <span className="mt-auto pt-3 font-label text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
                {p.tag}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
