import React from 'react';
import { Navbar } from '../components/Navbar';
import { Hero } from '../components/Hero';
import { InteractiveWeekSection } from '../components/InteractiveWeekSection';
import { UIShowcase } from '../components/UIShowcase';
import { PhilosophyBento } from '../components/PhilosophyBento';
import { PricingStamp } from '../components/PricingStamp';
import { FaqAndFooter } from '../components/FaqAndFooter';

interface LandingPageProps {
  onSignIn: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onSignIn }) => {
  const scrollToPricing = () => {
    document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="lp-shell min-h-screen overflow-x-clip selection:bg-[#F6C84C]/50 selection:text-[#1B2238]">
      <Navbar
        onClaimAccess={scrollToPricing}
        onSignIn={onSignIn}
        onOpenPlanner={onSignIn}
      />
      <main>
        <Hero onStart={scrollToPricing} />
        <InteractiveWeekSection />
        <UIShowcase />
        <PhilosophyBento />
        <PricingStamp onPurchase={onSignIn} />
        <FaqAndFooter onClaimAccess={onSignIn} />
      </main>
    </div>
  );
};

export default LandingPage;
