import React from 'react';
import { Link } from 'react-router-dom';
import { Check, Info } from 'lucide-react';
import { useAutoCTF } from '../../store/AutoCTFContext';

export const PricingPage: React.FC = () => {
  const { state, selectPlanSimulated } = useAutoCTF();
  const plans = [...state.pricing_plans]
    .filter((p) => p.is_available)
    .sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-[#25334A]">Pricing</h1>
        <p className="mt-2 text-sm sm:text-base text-[#5D6B82]">
          Simple plans for colleges, clubs and organizations. Managed directly from the Admin console.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={`rounded-2xl bg-white p-7 flex flex-col justify-between ${
              plan.is_highlighted
                ? 'border-2 border-[#6554C0] shadow-elevated'
                : 'border border-[#E5E9F2] shadow-card'
            }`}
          >
            <div>
              <h2 className="text-xl font-bold text-[#25334A]">{plan.name}</h2>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold text-[#25334A]">{plan.price_display}</span>
                <span className="text-sm text-[#5D6B82]">/ {plan.billing_type}</span>
              </div>

              <div className="mt-4 rounded-xl bg-[#F4F6FA] p-3 text-xs text-[#5D6B82] grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="font-bold text-[#25334A]">{plan.event_limit}</div>
                  <div>Events</div>
                </div>
                <div>
                  <div className="font-bold text-[#25334A]">{plan.challenge_limit}</div>
                  <div>Challenges</div>
                </div>
                <div>
                  <div className="font-bold text-[#25334A]">{plan.participant_limit}</div>
                  <div>Players</div>
                </div>
              </div>

              <ul className="mt-6 space-y-3 text-sm text-[#5D6B82]">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-[#6554C0] mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8">
              {plan.code === 'COLLEGE' ? (
                <Link to="/contact" className="btn-secondary w-full py-2.5">
                  Contact Us
                </Link>
              ) : plan.is_highlighted ? (
                <button
                  type="button"
                  onClick={() => selectPlanSimulated(plan.name)}
                  className="btn-primary w-full py-2.5"
                >
                  Choose {plan.name}
                </button>
              ) : (
                <Link to="/register" className="btn-secondary w-full py-2.5">
                  Get Started
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-xl border border-[#E5E9F2] bg-white p-4 flex items-center gap-3 text-xs sm:text-sm text-[#5D6B82] max-w-3xl mx-auto">
        <Info className="h-4 w-4 text-[#6554C0] shrink-0" />
        <span>
          Prototype Note: Informational pricing and simulated plan selection are enabled. All plan limits and features are dynamically stored and editable by Admins.
        </span>
      </div>
    </div>
  );
};
