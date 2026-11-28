import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ArrowRight, ChevronDown, ChevronUp, Zap } from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { Button } from '@/components/ui/Button';

const PLANS = [
  {
    name: 'Starter',
    price: 'RM 199',
    period: '/month',
    tagline: 'For businesses just getting started',
    highlight: false,
    features: [
      'Up to 500 members',
      'Core 5 modules included',
      'Member profiles & tiers',
      'Points & rewards',
      'Dashboard & reports',
      'Email support',
    ],
    cta: 'Get Started',
  },
  {
    name: 'Growth',
    price: 'RM 399',
    period: '/month',
    tagline: 'For businesses ready to scale',
    highlight: true,
    badge: 'Most Popular',
    features: [
      'Up to 2,000 members',
      'Core 5 modules included',
      'Everything in Starter',
      '1 Add-on module included',
      'Priority support',
      'Onboarding assistance',
      'Custom notifications',
    ],
    cta: 'Get Started',
  },
  {
    name: 'Business',
    price: 'RM 999',
    period: '/month',
    tagline: 'For established businesses',
    highlight: false,
    features: [
      'Unlimited members',
      'Core 5 modules included',
      'Everything in Growth',
      '3 Add-on modules included',
      'Dedicated account manager',
      'Custom business flow setup',
      'Advanced analytics',
      'API integration support',
    ],
    cta: 'Contact Us',
  },
];

const ADDONS_PRICING = [
  { name: 'Affiliate Module', price: 'RM 100', desc: 'Multi-level referral & commission tracking' },
  { name: 'ROS Checklist', price: 'RM 100', desc: 'Standard operating procedure checklists' },
  { name: 'Booking Module', price: 'RM 100', desc: 'Appointment scheduling & management' },
  { name: 'Custom / Enterprise', price: 'Custom', desc: 'Tailored setup for complex businesses' },
];

const FAQS = [
  {
    q: 'What is included in all plans?',
    a: 'All plans include the 5 core modules: Membership, Orders, Activities, Referral, and Analytics. You can add specialist modules on top.',
  },
  {
    q: 'Can I upgrade my plan later?',
    a: 'Yes. You can upgrade your plan or add modules at any time. Our team will help migrate your setup without data loss.',
  },
  {
    q: 'What are Add-on modules?',
    a: 'Add-on modules are specialist features you can activate on top of your core plan — such as Affiliate tracking, Booking management, or ROS checklists. Each is RM 100/month.',
  },
  {
    q: 'Is there a setup fee?',
    a: "Setup assistance is included with all plans. Complex custom configurations may involve a one-time project fee — we'll discuss this upfront.",
  },
  {
    q: 'Do I need technical knowledge to use Containerverse Membership?',
    a: 'No. Our team handles the initial configuration and provides onboarding support so you can start using the system quickly.',
  },
  {
    q: 'Can I cancel anytime?',
    a: 'Yes. Containerverse Membership is billed monthly. You can cancel or adjust your plan at any time with no lock-in contracts.',
  },
];

export default function PricingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <div className="min-h-screen bg-white">
      <MarketingNavbar />

      {/* ─── Hero ─── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-white via-blue-50/30 to-indigo-50/40 py-20 sm:py-28 text-center">
        <div
          className="absolute inset-0 z-0 opacity-30"
          style={{
            backgroundImage: 'radial-gradient(circle, #cbd5e1 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="relative z-10 max-w-3xl mx-auto px-4">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 mb-6 rounded-full bg-blue-100 text-blue-700 text-sm font-semibold border border-blue-200">
            <Zap size={14} />
            Simple, Transparent Pricing
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-5 leading-tight">
            Simple Pricing for{' '}
            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              Growing Communities
            </span>
          </h1>
          <p className="text-lg text-gray-500 leading-relaxed">
            Start with the essentials, then add modules when your business is ready to grow.
            No surprises, no hidden fees.
          </p>
        </div>
      </section>

      {/* ─── Plans ─── */}
      <section className="py-16 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-6 items-start">
            {PLANS.map(({ name, price, period, tagline, highlight, badge, features, cta }) => (
              <div
                key={name}
                className={`relative rounded-2xl border overflow-hidden transition-all hover:shadow-xl ${
                  highlight
                    ? 'border-[#2563eb] shadow-lg shadow-blue-500/15 ring-2 ring-[#2563eb]'
                    : 'border-gray-200'
                }`}
              >
                {badge && (
                  <div className="bg-[#2563eb] text-white text-xs font-bold text-center py-2 tracking-wide">
                    {badge}
                  </div>
                )}
                <div className={`p-7 ${highlight ? 'bg-[#eff6ff]' : 'bg-white'}`}>
                  <h3 className="text-lg font-bold text-gray-900">{name}</h3>
                  <p className="text-sm text-gray-500 mb-4">{tagline}</p>
                  <div className="flex items-end gap-1 mb-6">
                    <span className={`text-4xl font-black ${highlight ? 'text-[#2563eb]' : 'text-gray-900'}`}>
                      {price}
                    </span>
                    <span className="text-gray-400 text-sm mb-1">{period}</span>
                  </div>
                  <Link to={name === 'Business' ? '/contact' : '/contact'}>
                    <Button
                      size="sm"
                      className={`w-full rounded-full ${
                        highlight
                          ? 'bg-[#2563eb] hover:bg-[#1d4ed8] text-white shadow-md shadow-blue-500/20'
                          : 'bg-gray-900 hover:bg-gray-800 text-white'
                      }`}
                    >
                      {cta}
                      <ArrowRight size={14} className="ml-1.5" />
                    </Button>
                  </Link>
                </div>
                <div className="px-7 pb-7 bg-white">
                  <ul className="space-y-3 mt-5">
                    {features.map(f => (
                      <li key={f} className="flex items-start gap-2.5 text-sm text-gray-600">
                        <Check size={15} className={`flex-shrink-0 mt-0.5 ${highlight ? 'text-[#2563eb]' : 'text-gray-400'}`} />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>

          <p className="text-center text-sm text-gray-400 mt-6">
            All prices in MYR. Billed monthly. Cancel anytime.
          </p>
        </div>
      </section>

      {/* ─── Add-ons ─── */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-sm font-semibold text-[#2563eb] tracking-widest uppercase mb-2">Add-ons</p>
            <h2 className="text-3xl font-bold text-gray-900">Extend your plan</h2>
            <p className="text-gray-500 mt-2">Add specialist modules on top of any plan.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {ADDONS_PRICING.map(({ name, price, desc }) => (
              <div key={name} className="bg-white rounded-2xl border border-gray-200 p-6 hover:shadow-md transition-shadow">
                <p className="font-bold text-gray-900 mb-1">{name}</p>
                <p className="text-2xl font-black text-[#2563eb] mb-2">
                  {price}
                  {price !== 'Custom' && <span className="text-sm font-normal text-gray-400">/mo</span>}
                </p>
                <p className="text-xs text-gray-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <section className="py-16 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-sm font-semibold text-[#2563eb] tracking-widest uppercase mb-2">FAQ</p>
            <h2 className="text-3xl font-bold text-gray-900">Common Questions</h2>
          </div>
          <div className="space-y-3">
            {FAQS.map(({ q, a }, i) => (
              <div key={i} className="border border-gray-200 rounded-2xl overflow-hidden">
                <button
                  className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-gray-50 transition-colors"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                >
                  <span className="font-semibold text-gray-900 text-sm">{q}</span>
                  {openFaq === i
                    ? <ChevronUp size={16} className="text-gray-400 flex-shrink-0" />
                    : <ChevronDown size={16} className="text-gray-400 flex-shrink-0" />
                  }
                </button>
                {openFaq === i && (
                  <div className="px-6 pb-5 text-sm text-gray-600 leading-relaxed border-t border-gray-100 pt-4">
                    {a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Final CTA ─── */}
      <section className="py-16 bg-gradient-to-br from-[#2563eb] to-[#1d4ed8]">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Not sure which plan fits?</h2>
          <p className="text-blue-200 text-lg mb-8">
            Talk to us. We'll recommend the right setup for your business.
          </p>
          <Link to="/contact">
            <Button size="lg" className="bg-white text-[#2563eb] hover:bg-blue-50 rounded-full px-10 shadow-xl">
              Talk to Us
              <ArrowRight size={16} className="ml-2" />
            </Button>
          </Link>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}

