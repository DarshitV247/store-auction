"use client";

import { useState, type FormEvent } from "react";
import Icon from "@/components/public/Icon/Icon";
import { SECTION_Y, SHELL } from "@/components/public/LandingData/catalogue";
import { ApiRequestError } from "@/lib/api/client";
import { requestAdmission } from "@/lib/api/websiteLeads";
import { SALEROOM_INTERESTS, type SaleroomInterest } from "@/lib/websiteLeads";

const INTERESTS = SALEROOM_INTERESTS;

const FIELD =
  "w-full border-0 border-b border-ivory/25 bg-transparent px-0 py-3 text-[15px] text-ivory placeholder:text-neutral-500 transition-colors focus:border-gold focus:outline-none focus:ring-0";

/**
 * "Receive private saleroom admission" - the closing invitation on the landing page. A request
 * becomes a website lead for the agency (agency admin and marketers), who reply by email.
 */
export default function PrivateAdmission() {
  const [email, setEmail] = useState("");
  const [interest, setInterest] = useState<SaleroomInterest>(INTERESTS[0]);
  const [requested, setRequested] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email || sending) return;
    setSending(true);
    setError(null);
    try {
      await requestAdmission(email.trim(), interest);
      setRequested(true);
    } catch (err) {
      setError(
        err instanceof ApiRequestError && err.status === 429
          ? "Too many requests from here. Please try again later."
          : "We couldn't send your request. Please check the email and try again.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <section id="consign" className={`relative isolate w-full overflow-hidden bg-noir text-ivory ${SECTION_Y}`}>
      <div aria-hidden="true" className="absolute -bottom-[20vh] -right-[10vw] -z-10 h-[60vh] w-[60vh] rounded-full bg-gold/10 blur-3xl" />
      <div className={`${SHELL} grid grid-cols-1 items-end gap-[7vh] lg:grid-cols-12 lg:gap-[6vw]`}>
        <div className="flex flex-col gap-3 lg:col-span-7">
          <span className="label-caps tracking-[0.22em] text-gold">By Private Invitation</span>
          <h2 className="text-headline-lg-mobile lg:text-headline-lg font-bold text-ivory">
            Receive private saleroom admission
          </h2>
          <p className="mt-2 max-w-lg text-body-md text-champagne/80">
            Early catalogue releases, previews of upcoming salerooms and invitations to private viewings, sent to you
            first.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 font-label text-[11px] font-medium uppercase tracking-[0.14em] text-champagne/80">
            <span className="flex items-center gap-1.5">
              <Icon name="lock" size={14} className="text-gold" /> Confidential correspondence
            </span>
            <span className="h-3 w-px bg-ivory/20" />
            <span>Protected checkout via certified independent appraisals</span>
          </div>
        </div>

        <div className="lg:col-span-5">
          {requested ? (
            <p className="flex items-center gap-2 border-b border-gold/40 pb-4 font-label text-[12px] font-semibold uppercase tracking-[0.14em] text-gold">
              <Icon name="check" size={16} /> Admission requested · We will be in touch
            </p>
          ) : (
            <form onSubmit={onSubmit} className="flex flex-col gap-6">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[10px] uppercase tracking-[0.2em] text-champagne/70">Collector email address</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={FIELD}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[10px] uppercase tracking-[0.2em] text-champagne/70">Saleroom of interest</span>
                <select
                  value={interest}
                  onChange={(e) => setInterest(e.target.value as SaleroomInterest)}
                  className={`${FIELD} cursor-pointer`}
                >
                  {INTERESTS.map((i) => (
                    <option key={i} value={i} className="bg-noir text-ivory">
                      {i}
                    </option>
                  ))}
                </select>
              </label>
              {error ? <p className="text-[13px] text-champagne">{error}</p> : null}
              <button
                type="submit"
                disabled={sending}
                className="group label-caps mt-2 flex items-center gap-2 self-start border-b border-ivory pb-2 tracking-[0.18em] text-ivory transition-colors hover:border-gold hover:text-gold disabled:opacity-60"
              >
                {sending ? "Sending…" : "Request catalogue access"}
                <Icon name="arrow_forward" size={16} className="transition-transform group-hover:translate-x-1" />
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
