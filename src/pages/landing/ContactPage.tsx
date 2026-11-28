import { useState } from 'react';
import { ArrowRight, MessageSquare, Search, Settings, Rocket, Building2, Mail, Phone, MapPin } from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { Button } from '@/components/ui/Button';
import cobyteImg from '@/assets/mascots/cobyte.png';

const NEXT_STEPS = [
  {
    icon: MessageSquare,
    step: '01',
    title: 'Share Your Business Needs',
    desc: 'Tell us what you want to manage — members, orders, events, referrals, rewards, booking, or other business processes.',
  },
  {
    icon: Search,
    step: '02',
    title: 'We Understand Your Flow',
    desc: 'Our team will study your business model and suggest suitable modules.',
  },
  {
    icon: Settings,
    step: '03',
    title: 'We Propose the Right Setup',
    desc: 'We will recommend the best starting point, add-on modules, and possible customization if needed.',
  },
  {
    icon: Rocket,
    step: '04',
    title: 'Start Building Your Ecosystem',
    desc: 'Once confirmed, we help you set up and move toward a more connected member management experience.',
  },
];

const INDUSTRIES = [
  'SME Brand',
  'Course Provider',
  'F&B Business',
  'Beauty & Wellness',
  'Association / Committee',
  'Health Product Brand',
  'Fan Community / KOL',
  'Business Networking Group',
  'Other',
];

const MODULES = [
  'Core Member Management',
  'eCommerce / Product Order',
  'Event & Activity Management',
  'Referral / Affiliate System',
  'Booking / Appointment',
  'Committee / Association Support',
  'KOL / Fans Community',
  'Campaign & Voucher',
  'Package / Subscription',
  'Learning / Course',
  'Loyalty & CRM',
  'Form & Approval Workflow',
  'Not Sure Yet',
];

const INPUT_CLASS =
  'w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2563eb]/25 focus:border-[#2563eb] transition-all bg-white';

interface FormState {
  name: string;
  company: string;
  phone: string;
  email: string;
  industry: string;
  businessType: string;
  module: string;
  message: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  company: '',
  phone: '',
  email: '',
  industry: '',
  businessType: '',
  module: '',
  message: '',
};

export default function ContactPage() {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    // TODO: wire up to backend contact endpoint
    await new Promise((r) => setTimeout(r, 600));
    setSubmitting(false);
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-white">
      <MarketingNavbar />

      {/* ─── Hero ─── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-white via-blue-50/30 to-indigo-50/40 py-16 sm:py-24">
        <div
          className="absolute inset-0 z-0 opacity-30"
          style={{
            backgroundImage: 'radial-gradient(circle, #cbd5e1 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-10 items-center">
            <div className="text-center lg:text-left">
              <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-5 leading-tight">
                Let's Work{' '}
                <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                  Together
                </span>
              </h1>
              <p className="text-lg text-gray-500 leading-relaxed max-w-xl">
                Tell us about your business model. We'll help you understand which Containerverse Membership modules
                are right for your operation and growth plan.
              </p>
            </div>
            <div className="flex justify-center lg:justify-end">
              <img src={cobyteImg} alt="CoByte" className="w-64 lg:w-80 drop-shadow-2xl" />
            </div>
          </div>
        </div>
      </section>

      {/* Form + Steps */}
      <section className="py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-14">
            {/* Contact Form */}
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-8">Send Us a Message</h2>

              {sent ? (
                <div className="p-10 rounded-2xl bg-[#f0fdf4] border border-[#bbf7d0] text-center">
                  <div className="text-5xl mb-4">✅</div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">Message Sent!</h3>
                  <p className="text-gray-500">
                    Thank you for reaching out. Our team will get back to you shortly.
                  </p>
                  <button
                    className="mt-6 text-sm text-[#3b5bdb] hover:underline"
                    onClick={() => { setSent(false); setForm(EMPTY_FORM); }}
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        required
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        className={INPUT_CLASS}
                        placeholder="Your full name"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Company Name
                      </label>
                      <input
                        name="company"
                        value={form.company}
                        onChange={handleChange}
                        className={INPUT_CLASS}
                        placeholder="Your business name"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Contact Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        required
                        name="phone"
                        type="tel"
                        value={form.phone}
                        onChange={handleChange}
                        className={INPUT_CLASS}
                        placeholder="+60 12 345 6789"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Email Address <span className="text-red-500">*</span>
                      </label>
                      <input
                        required
                        name="email"
                        type="email"
                        value={form.email}
                        onChange={handleChange}
                        className={INPUT_CLASS}
                        placeholder="you@example.com"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Industry
                      </label>
                      <select
                        name="industry"
                        value={form.industry}
                        onChange={handleChange}
                        className={INPUT_CLASS}
                      >
                        <option value="">Select industry</option>
                        {INDUSTRIES.map((i) => (
                          <option key={i} value={i}>
                            {i}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Business Type
                      </label>
                      <input
                        name="businessType"
                        value={form.businessType}
                        onChange={handleChange}
                        className={INPUT_CLASS}
                        placeholder="e.g. Online store, Gym, Academy"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Interested Module
                    </label>
                    <select
                      name="module"
                      value={form.module}
                      onChange={handleChange}
                      className={INPUT_CLASS}
                    >
                      <option value="">Select a module</option>
                      {MODULES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Message / Requirement
                    </label>
                    <textarea
                      name="message"
                      value={form.message}
                      onChange={handleChange}
                      rows={4}
                      className={INPUT_CLASS + ' resize-none'}
                      placeholder="Tell us about your business and what you need to manage..."
                    />
                  </div>

                  <Button type="submit" size="lg" className="w-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-full" loading={submitting}>
                    Send Message
                    <ArrowRight size={16} className="ml-2" />
                  </Button>
                </form>
              )}
            </div>

            {/* What Happens Next + Contact Details */}
            <div className="space-y-10">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-8">What Happens Next?</h2>
                <div className="space-y-6">
                  {NEXT_STEPS.map(({ icon: Icon, step, title, desc }) => (
                    <div key={step} className="flex gap-4">
                      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-[#eff6ff] flex items-center justify-center">
                        <Icon size={18} className="text-[#2563eb]" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-[#2563eb]/60 tracking-widest uppercase">
                          Step {step}
                        </span>
                        <h3 className="font-bold text-gray-900 mb-1">{title}</h3>
                        <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Contact Details */}
              <div className="p-6 rounded-2xl bg-gray-50 border border-gray-100">
                <h3 className="font-bold text-gray-900 mb-5">Contact Details</h3>
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <Building2 size={16} className="text-[#2563eb] mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-0.5">
                        Company
                      </p>
                      <p className="text-sm text-gray-700 font-medium">Containerverse</p>
                      <p className="text-xs text-gray-400">(0515009D / 200001012403)</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Mail size={16} className="text-[#2563eb] mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-0.5">
                        Email
                      </p>
                      <p className="text-sm text-gray-500 italic">To be confirmed</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Phone size={16} className="text-[#2563eb] mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-0.5">
                        Phone / WhatsApp
                      </p>
                      <p className="text-sm text-gray-500 italic">To be confirmed</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <MapPin size={16} className="text-[#2563eb] mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-0.5">
                        Location
                      </p>
                      <p className="text-sm text-gray-700">Malaysia</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-gradient-to-br from-[#2563eb] to-[#1d4ed8] py-16">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Not sure which module you need?
          </h2>
          <p className="text-blue-200 text-lg mb-8">
            Talk to us. We can help you identify the best starting point for your business.
          </p>
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-2 px-10 py-3.5 rounded-full bg-white text-[#2563eb] font-semibold text-base hover:bg-blue-50 transition-colors shadow-xl cursor-pointer"
          >
            Get in Touch
            <ArrowRight size={16} />
          </button>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
