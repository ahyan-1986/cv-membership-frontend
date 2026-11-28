import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag, Calendar, Star, Users, Heart, Tag, Package, BookOpen,
  BarChart3, ClipboardList, CheckCircle2, ArrowRight, Settings, Layers,
} from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { Button } from '@/components/ui/Button';

const CORE_FEATURES = [
  {
    title: 'Member Management',
    desc: 'Register and manage members, customer profiles, membership status, tiers, and permissions.',
  },
  {
    title: 'Member Database',
    desc: 'Keep customer information, activity history, purchase records, and engagement data in one connected system.',
  },
  {
    title: 'Points & Rewards',
    desc: 'Create simple reward mechanisms to encourage repeat purchase and customer loyalty.',
  },
  {
    title: 'Dashboard & Reports',
    desc: 'View important business data such as member growth, order performance, customer activity, and engagement results.',
  },
  {
    title: 'Notification & Communication Support',
    desc: 'Support customer updates, announcements, reminders, and engagement messages.',
  },
];

const ADDONS = [
  {
    icon: ShoppingBag,
    title: 'eCommerce / Product Order',
    suitable:
      'Product sellers, health brands, beauty brands, F&B businesses, merchandise sellers, and community commerce.',
    features: [
      'Product listing',
      'Online ordering',
      'Offline order support',
      'Payment tracking',
      'Customer purchase history',
      'Order dashboard',
      'Inventory visibility',
    ],
  },
  {
    icon: Calendar,
    title: 'Event & Activity Management',
    suitable:
      'Course providers, associations, communities, business networking groups, workshops, and event-based businesses.',
    features: [
      'Event registration',
      'Ticket or seat management',
      'Attendance check-in',
      'Payment collection',
      'Reminder notification',
      'Participant list',
      'Event performance report',
    ],
  },
  {
    icon: Star,
    title: 'Referral / Affiliate System',
    suitable:
      'Brands that rely on word-of-mouth, distributors, agents, ambassadors, or community-based selling.',
    features: [
      'Referral tracking',
      'Affiliate registration',
      'Commission tracking',
      'Personal performance report',
      'Team performance report',
      'Reward calculation support',
      'CP58 / commission statement support, where applicable',
    ],
  },
  {
    icon: Settings,
    title: 'Booking / Appointment',
    suitable:
      'Beauty services, coaching, consultation, training, wellness, facilities, and appointment-based businesses.',
    features: [
      'Appointment booking',
      'Time slot management',
      'Service selection',
      'Booking payment',
      'Booking reminder',
      'Customer booking history',
    ],
  },
  {
    icon: Users,
    title: 'Committee / Association Support',
    suitable: 'Associations, committees, clubs, guilds, and member-based organizations.',
    features: [
      'Committee member management',
      'Member fee tracking',
      'Announcement sharing',
      'Event registration',
      'eVoting support',
      'ROS checklist support',
      'Report and record management',
    ],
  },
  {
    icon: Heart,
    title: 'KOL / Fans Community',
    suitable:
      'KOLs, influencers, creators, artists, coaches, educators, celebrities, fan clubs, and content-driven communities.',
    features: [
      'Fan registration and member profile',
      'Free / paid fan membership',
      'Fan tier system (Normal, VIP, Super Fan)',
      'Exclusive content access',
      'Fan-only announcements',
      'Online merchandise order',
      'Event / meet-and-greet registration',
      'Birthday campaign or special fan reward',
      'Points and fan engagement tracking',
      'Referral campaign for fan growth',
      'Fan activity dashboard',
    ],
  },
  {
    icon: Tag,
    title: 'Campaign & Voucher',
    suitable:
      'Businesses that run promotions, member campaigns, festive sales, product launches, and repeat purchase activities.',
    features: [
      'Voucher creation',
      'Promo code management',
      'Member-only discount',
      'Birthday voucher',
      'First purchase reward',
      'Repeat purchase campaign',
      'Limited-time promotion',
      'Campaign performance report',
    ],
  },
  {
    icon: Package,
    title: 'Package / Subscription',
    suitable:
      'Beauty businesses, wellness centres, coaching, classes, gyms, service providers, and recurring-purchase businesses.',
    features: [
      'Package purchase',
      'Credit / session balance',
      'Subscription plan',
      'Renewal reminder',
      'Usage tracking',
      'Member package history',
      'Expiry date reminder',
      'Recurring revenue report',
    ],
  },
  {
    icon: BookOpen,
    title: 'Learning / Course',
    suitable:
      'Trainers, course providers, academies, coaches, consultants, and education-based businesses.',
    features: [
      'Course listing',
      'Student registration',
      'Class schedule',
      'Attendance tracking',
      'Payment tracking',
      'Course material access',
      'Certificate record',
      'Student progress report',
    ],
  },
  {
    icon: BarChart3,
    title: 'Loyalty & CRM',
    suitable:
      'Businesses that want to improve repeat purchase, customer follow-up, and long-term relationship management.',
    features: [
      'Customer segmentation',
      'Purchase history',
      'Follow-up reminder',
      'Customer notes',
      'Member tag management',
      'VIP customer tracking',
      'Inactive customer list',
      'Repeat purchase analysis',
    ],
  },
  {
    icon: ClipboardList,
    title: 'Form & Approval Workflow',
    suitable:
      'Businesses that need registration approval, application forms, internal review, request approval, or custom business workflows.',
    features: [
      'Custom online form',
      'Application submission',
      'Manual approval flow',
      'Internal review process',
      'Status tracking',
      'Document / image upload',
      'Admin remark',
      'Approval notification',
    ],
  },
];

const INDUSTRIES = [
  {
    id: 'associations',
    label: 'Associations',
    title: 'Associations & Communities',
    desc: 'Manage members, collect annual dues, run events, track committee roles, and handle ROS compliance — all digitally.',
    modules: ['Member Management', 'Event & Activity', 'Committee Support', 'eVoting', 'Form & Approval'],
  },
  {
    id: 'fnb',
    label: 'F&B',
    title: 'F&B Businesses',
    desc: 'Build customer loyalty, manage takeaway or table orders, run campaigns, and track repeat visits.',
    modules: ['Member Management', 'eCommerce/Orders', 'Campaign & Voucher', 'Loyalty & CRM'],
  },
  {
    id: 'coaches',
    label: 'Coaches & Trainers',
    title: 'Coaches & Course Providers',
    desc: 'Manage students, schedule classes, track attendance, sell courses, and keep learner progress records.',
    modules: ['Member Management', 'Learning / Course', 'Booking / Appointment', 'Event & Activity'],
  },
  {
    id: 'beauty',
    label: 'Beauty & Wellness',
    title: 'Beauty & Wellness Businesses',
    desc: 'Accept bookings, track session packages, follow up on customers, and run loyalty programmes.',
    modules: ['Member Management', 'Booking / Appointment', 'Package / Subscription', 'Loyalty & CRM'],
  },
  {
    id: 'retail',
    label: 'Retail & Brands',
    title: 'Retail & Product Brands',
    desc: 'Sell online and offline, manage inventory, run referral programs, and understand your top customers.',
    modules: ['Member Management', 'eCommerce/Orders', 'Referral / Affiliate', 'Campaign & Voucher'],
  },
  {
    id: 'direct',
    label: 'Direct Selling',
    title: 'Direct Selling & MLM',
    desc: 'Track agent networks, automate commission calculations, manage product orders, and report performance.',
    modules: ['Member Management', 'Referral / Affiliate', 'eCommerce/Orders', 'Loyalty & CRM'],
  },
];

const HOW_STEPS = [
  { num: '01', title: 'Start with Core', desc: 'Every plan includes the 5 core modules. Your member ecosystem is ready from day one.' },
  { num: '02', title: 'Pick Your Add-ons', desc: 'Choose the specialist modules that match your business model and industry.' },
  { num: '03', title: 'We Configure It', desc: 'Our team sets up the platform, tailored to your specific business flow.' },
  { num: '04', title: 'Grow & Expand', desc: 'Add more modules as your business scales. No reinstallation needed.' },
];

const SERVICES = [
  'Requirement study',
  'Business flow planning',
  'Module configuration',
  'UI/UX planning',
  'System setup',
  'Training and onboarding',
  'Customization consultation',
  'Integration planning',
];

export default function ProductPage() {
  const [activeIndustry, setActiveIndustry] = useState(INDUSTRIES[0].id);
  const industry = INDUSTRIES.find(i => i.id === activeIndustry)!;

  return (
    <div className="min-h-screen bg-white">
      <MarketingNavbar />

      {/* ─── Hero ─── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-white via-blue-50/30 to-indigo-50/40 py-20 sm:py-28">
        <div
          className="absolute inset-0 z-0 opacity-30"
          style={{
            backgroundImage: 'radial-gradient(circle, #cbd5e1 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 mb-6 rounded-full bg-blue-100 text-blue-700 text-sm font-semibold border border-blue-200">
            <Layers size={14} />
            Modular Platform
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-5 leading-tight">
            One Platform,{' '}
            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              Built for Your Business
            </span>
          </h1>
          <p className="text-lg text-gray-500 leading-relaxed max-w-2xl mx-auto">
            Containerverse Membership works like building blocks. Start with Core Member Management, then connect the
            modules that match your industry and growth needs.
          </p>
        </div>
      </section>

      {/* ─── Module Builder ─── */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-sm font-semibold text-[#2563eb] tracking-widest uppercase mb-2">
              Module Architecture
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900">From Core to Custom</h2>
          </div>

          <div className="grid lg:grid-cols-2 gap-8 items-start">
            {/* Core Modules */}
            <div className="bg-white rounded-2xl border-2 border-blue-200 shadow-sm overflow-hidden">
              <div className="bg-[#2563eb] px-6 py-4">
                <p className="text-white font-bold text-sm uppercase tracking-widest">Core Modules</p>
                <p className="text-blue-200 text-xs mt-0.5">Included in every plan</p>
              </div>
              <div className="divide-y divide-gray-50">
                {CORE_FEATURES.map(({ title, desc }) => (
                  <div key={title} className="p-5 flex items-start gap-3 hover:bg-blue-50/30 transition-colors">
                    <CheckCircle2 size={18} className="text-[#2563eb] flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">{title}</p>
                      <p className="text-xs text-gray-500 leading-relaxed mt-0.5">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Add-on Modules */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="bg-gray-800 px-6 py-4">
                <p className="text-white font-bold text-sm uppercase tracking-widest">Add-on Modules</p>
                <p className="text-gray-400 text-xs mt-0.5">Choose what fits your business</p>
              </div>
              <div className="grid grid-cols-2 gap-0 divide-x divide-y divide-gray-100">
                {ADDONS.map(({ icon: Icon, title }) => (
                  <div key={title} className="p-4 flex items-center gap-3 hover:bg-gray-50 transition-colors">
                    <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                      <Icon size={15} className="text-gray-600" />
                    </div>
                    <span className="text-xs font-semibold text-gray-700 leading-tight">{title}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Industry Tabs ─── */}
      <section className="py-20 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-sm font-semibold text-[#2563eb] tracking-widest uppercase mb-2">Industry Use Cases</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900">See how it fits your business</h2>
          </div>

          {/* Tabs */}
          <div className="flex flex-wrap gap-2 justify-center mb-10">
            {INDUSTRIES.map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setActiveIndustry(id)}
                className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
                  activeIndustry === id
                    ? 'bg-[#2563eb] text-white shadow-md shadow-blue-500/20'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Active industry card */}
          <div className="max-w-3xl mx-auto bg-gray-50 rounded-2xl border border-gray-200 p-8">
            <h3 className="text-xl font-bold text-gray-900 mb-3">{industry.title}</h3>
            <p className="text-gray-600 leading-relaxed mb-6">{industry.desc}</p>
            <div className="flex flex-wrap gap-2">
              {industry.modules.map(m => (
                <span key={m} className="px-4 py-1.5 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold border border-blue-200">
                  {m}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── How It Works Steps ─── */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-sm font-semibold text-[#2563eb] tracking-widest uppercase mb-2">Getting Started</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900">From Core to Custom</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_STEPS.map(({ num, title, desc }) => (
              <div key={num} className="bg-white rounded-2xl border border-gray-100 p-6 hover:shadow-md transition-shadow">
                <span className="text-4xl font-black text-gray-100 block mb-3 leading-none">{num}</span>
                <h3 className="font-bold text-gray-900 mb-2">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Service Support ─── */}
      <section className="py-20 bg-gray-900">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-sm font-semibold text-blue-400 tracking-widest uppercase mb-2">
              Service Support
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
              More than software. We help you plan the flow.
            </h2>
            <p className="text-gray-400 max-w-2xl mx-auto">
              Our team has software customization experience. We help you define the right modules,
              plan business flows, and set up everything properly.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
            {SERVICES.map((s) => (
              <div key={s} className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-white/5 border border-white/10">
                <CheckCircle2 size={14} className="text-blue-400 flex-shrink-0 mt-0.5" />
                <span className="text-sm text-gray-300 leading-snug">{s}</span>
              </div>
            ))}
          </div>

          <div className="text-center">
            <Link to="/contact">
              <Button size="lg" className="bg-white text-[#2563eb] hover:bg-blue-50 rounded-full px-10 shadow-lg">
                Talk to Our Team
                <ArrowRight size={16} className="ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
