import { Link } from 'react-router-dom';
import { Eye, Target, ArrowRight, Search, LayoutList, Wrench, TrendingUp } from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { Button } from '@/components/ui/Button';
import coraImg from '@/assets/mascots/cora.png';
import cobyteImg from '@/assets/mascots/cobyte.png';
import comiraImg from '@/assets/mascots/comira.png';

const TEAM = [
  {
    name: 'Lance Chuar',
    role: 'Business & Product Strategy',
    bio: 'Lance focuses on business direction, customer needs, product strategy, and helping clients turn business pain points into practical system solutions.',
    ai: { name: 'CoRA', role: 'Strategy & Research', img: coraImg, color: 'bg-purple-50 border-purple-200', badge: 'text-purple-700' },
    linkedin: '#',
  },
  {
    name: 'Yan',
    role: 'Tech Lead',
    bio: 'Yan focuses on technical planning, system logic, development structure, quality control, and platform stability.',
    ai: { name: 'CoByte', role: 'Technical & QA', img: cobyteImg, color: 'bg-blue-50 border-blue-200', badge: 'text-blue-700' },
    linkedin: '#',
  },
  {
    name: 'Maybelline Choy',
    role: 'Marketing & Product UX',
    bio: 'Maybelline focuses on customer communication, content direction, marketing support, and product experience.',
    ai: { name: 'CoMira', role: 'Design & Marketing', img: comiraImg, color: 'bg-pink-50 border-pink-200', badge: 'text-pink-700' },
    linkedin: '#',
  },
];

const HOW_WE_WORK = [
  { step: '01', icon: Search, title: 'Understand', desc: 'We study your business flow, goals, and pain points before anything else.' },
  { step: '02', icon: LayoutList, title: 'Plan', desc: 'We propose a module structure tailored to your industry and growth stage.' },
  { step: '03', icon: Wrench, title: 'Build', desc: 'We configure and deploy your platform, guiding you through every step.' },
  { step: '04', icon: TrendingUp, title: 'Improve', desc: 'We monitor, iterate, and add capabilities as your business evolves.' },
];

export default function AboutPage() {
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
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left */}
            <div className="text-center lg:text-left">
              <span className="inline-block px-4 py-1.5 mb-5 rounded-full bg-blue-100 text-blue-700 text-sm font-semibold border border-blue-200">
                Empowering Communities. Enabling Growth.
              </span>
              <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-5 leading-tight">
                Connecting People.{' '}
                <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                  Growing Businesses.
                </span>
              </h1>
              <p className="text-lg text-gray-500 leading-relaxed max-w-xl mx-auto lg:mx-0">
                Containerverse Membership was built by a team who understands the real challenges SMEs face — not
                theorists, but practitioners who've lived it.
              </p>
            </div>

            {/* Right: 3 mascots */}
            <div className="relative flex items-end justify-center h-[280px] sm:h-[340px]">
              <img src={coraImg} alt="CoRA" className="absolute left-[5%] bottom-0 w-[170px] sm:w-[210px] drop-shadow-xl z-10" />
              <img src={cobyteImg} alt="CoByte" className="absolute left-1/2 -translate-x-1/2 bottom-0 w-[190px] sm:w-[240px] drop-shadow-2xl z-20" />
              <img src={comiraImg} alt="CoMira" className="absolute right-[5%] bottom-0 w-[170px] sm:w-[210px] drop-shadow-xl z-10" />
            </div>
          </div>
        </div>
      </section>

      {/* ─── Who We Are ─── */}
      <section className="py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-sm font-semibold text-[#2563eb] tracking-widest uppercase mb-4">Who We Are</p>
          <div className="space-y-5 text-gray-600 text-lg leading-relaxed">
            <p>
              Containerverse Membership was created by a team with real experience in software customization, business
              process automation, and digital transformation.
            </p>
            <p>
              We understand that many SMEs don't need another complicated system. They need a
              practical platform that can grow with their business, connect their customers, and
              support long-term growth.
            </p>
            <p className="font-semibold text-gray-900">
              That is why Containerverse Membership focuses on one clear mission: helping businesses build their own
              member ecosystem.
            </p>
          </div>
        </div>
      </section>

      {/* ─── Vision & Mission ─── */}
      <section className="bg-gray-50 py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-sm font-semibold text-[#2563eb] tracking-widest uppercase mb-2">Our Direction</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900">Vision &amp; Mission</h2>
          </div>
          <div className="grid sm:grid-cols-2 gap-8">
            <div className="p-8 rounded-2xl bg-white border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-[#eff6ff] flex items-center justify-center mb-5">
                <Eye size={22} className="text-[#2563eb]" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Our Vision</h3>
              <p className="text-gray-600 leading-relaxed">
                To become the most trusted member ecosystem platform for growing MSMEs across Southeast Asia.
              </p>
            </div>
            <div className="p-8 rounded-2xl bg-white border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-[#eff6ff] flex items-center justify-center mb-5">
                <Target size={22} className="text-[#2563eb]" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Our Mission</h3>
              <p className="text-gray-600 leading-relaxed">
                Empowering businesses to grow smarter with fewer resources by combining the right
                platform, real support, and AI-assisted capabilities.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Meet the Team ─── */}
      <section className="py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-sm font-semibold text-[#2563eb] tracking-widest uppercase mb-2">Meet the Team</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900">People &amp; AI, working together</h2>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {TEAM.map(({ name, role, bio, ai, linkedin }) => (
              <div key={name} className="rounded-2xl bg-white border border-gray-100 overflow-hidden shadow-sm hover:shadow-lg transition-shadow">
                {/* Human card */}
                <div className="p-7">
                  {/* Avatar placeholder + LinkedIn */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-100 to-indigo-200 flex items-center justify-center text-blue-700 font-black text-xl select-none">
                      {name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                    </div>
                    <a href={linkedin} target="_blank" rel="noopener noreferrer"
                       className="text-gray-300 hover:text-blue-600 transition-colors">
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>
                    </a>
                  </div>
                  <h3 className="text-lg font-bold text-gray-900">{name}</h3>
                  <p className="text-sm text-[#2563eb] font-semibold mb-3">{role}</p>
                  <p className="text-sm text-gray-500 leading-relaxed">{bio}</p>
                </div>
                {/* AI assistant */}
                <div className={`border-t border-gray-100 ${ai.color} px-6 py-4 flex items-center gap-4`}>
                  <img src={ai.img} alt={ai.name} className="w-14 h-14 object-contain drop-shadow" />
                  <div>
                    <p className={`text-sm font-bold ${ai.badge}`}>{ai.name}</p>
                    <p className="text-xs text-gray-500">{ai.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── How We Work ─── */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-sm font-semibold text-[#2563eb] tracking-widest uppercase mb-2">Our Process</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900">How We Work</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_WE_WORK.map(({ step, icon: Icon, title, desc }) => (
              <div key={step} className="bg-white rounded-2xl border border-gray-100 p-6 hover:shadow-md transition-shadow text-center">
                <span className="text-3xl font-black text-gray-100 block mb-3 leading-none">{step}</span>
                <div className="w-11 h-11 rounded-xl bg-[#eff6ff] flex items-center justify-center mx-auto mb-4">
                  <Icon size={20} className="text-[#2563eb]" />
                </div>
                <h3 className="font-bold text-gray-900 mb-2">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA ─── */}
      <section className="py-20 bg-gradient-to-br from-[#2563eb] to-[#1d4ed8]">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-5">
            Practical. Modular. Growth-focused.
          </h2>
          <p className="text-blue-200 text-lg leading-relaxed mb-8">
            We don't believe every SME needs a massive system from day one. Containerverse Membership is designed to
            start with what matters most, then connect more modules as the business grows.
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

