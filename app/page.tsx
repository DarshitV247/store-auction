"use client";

import { useEffect } from "react";
import Navbar from "@/components/public/Navbar/Navbar";
import Hero from "@/components/public/Hero/Hero";
import Categories from "@/components/public/Categories/Categories";
import HowItWorks from "@/components/public/HowItWorks/HowItWorks";
import FeaturedAssets from "@/components/public/FeaturedAssets/FeaturedAssets";
import UpcomingAuctions from "@/components/public/UpcomingAuctions/UpcomingAuctions";
import Trust from "@/components/public/Trust/Trust";
import PrivateAdmission from "@/components/public/PrivateAdmission/PrivateAdmission";
import Footer from "@/components/public/Footer/Footer";
import MobileHome from "@/components/public/MobileHome/MobileHome";
import { usePageLoading } from "@/components/public/PageData/pageLoading";
import {
  LandingDataProvider,
  useLandingData,
} from "@/components/public/LandingData/LandingDataProvider";

function LandingContent() {
  // Categories, featured assets and all three auction tabs are fetched together by the provider.
  // The loading screen (PublicLoadGate) or the page-change sweep stays up until they have settled.
  const { isLoading } = useLandingData();
  usePageLoading(isLoading);

  return (
    <>
      {/* Phones and tablets: an app-style home (search bar, shelves, bottom tabs). */}
      <MobileHome />
      <div className="hidden lg:block">
        <Navbar overlay />
        <Hero />
        <Categories />
        <FeaturedAssets />
        <UpcomingAuctions />
        <Trust />
        <HowItWorks />
        <PrivateAdmission />
        <Footer />
      </div>
    </>
  );
}

export default function Home() {
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    // Remember previous state
    const hadDark = html.classList.contains("dark");

    // Force light mode on landing page
    html.classList.remove("dark");
    html.style.colorScheme = "light";
    html.classList.add("landing-no-scrollbar");
    body.style.backgroundColor = "#f8f5ef";
    body.style.color = "#111111";

    // Restore when leaving the page
    return () => {
      html.classList.remove("landing-no-scrollbar");
      if (hadDark) {
        html.classList.add("dark");
        html.style.colorScheme = "dark";
      } else {
        html.style.colorScheme = "light";
      }
      body.style.backgroundColor = "";
      body.style.color = "";
    };
  }, []);

  return (
    <div className="min-h-screen bg-neutral-50 font-sans text-body-md text-neutral-900 antialiased">
      <LandingDataProvider>
        <LandingContent />
      </LandingDataProvider>
    </div>
  );
}
