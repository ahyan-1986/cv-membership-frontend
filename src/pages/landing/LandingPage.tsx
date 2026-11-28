import { Link } from 'react-router-dom';
import { Sparkles, Telescope, Target, Users, ClipboardList, Code, TrendingUp, ChevronRight, PenTool } from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';

import heroImg from '@/assets/hero-new.png';
import coraImg from '@/assets/mascots/cora.png';
import cobyteImg from '@/assets/mascots/cobyte.png';
import comiraImg from '@/assets/mascots/comira.png';

import lanceImg from '@/assets/team/lance.png';
import yanImg from '@/assets/team/yan.png';
import maybelineImg from '@/assets/team/maybeline.png';

const TEAM_HUMANS = [
  { name: 'Lance Chuar', role: 'Product & Business\nStrategy Lead', img: lanceImg, linkedin: '#' },
  { name: 'Yan', role: 'Technical Lead\n', img: yanImg, linkedin: '#' },
  { name: 'Maybelline', role: 'Marketing & Client\nSuccess Lead', img: maybelineImg, linkedin: '#' },
];

const TEAM_AI = [
  { name: 'CoRA', role: 'Strategy & Research', img: coraImg, desc: 'CoRA supports data-driven insights, market research, and strategic planning to guide smart decisions.', accent: 'text-purple-600', bg: 'bg-purple-50', badge: 'bg-purple-100 text-purple-700' },
  { name: 'CoByte', role: 'Technical & QA', img: cobyteImg, desc: 'CoByte ensures robust development, quality assurance, and system reliability at every step.', accent: 'text-blue-600', bg: 'bg-blue-50', badge: 'bg-blue-100 text-blue-700' },
  { name: 'CoMira', role: 'Design & Marketing', img: comiraImg, desc: 'CoMira crafts engaging experiences, creative content, and campaigns that connect and convert.', accent: 'text-pink-600', bg: 'bg-pink-50', badge: 'bg-pink-100 text-pink-700' },
];

const WORK_STEPS = [
  { num: '1', title: 'Understand', desc: 'We listen, learn, and deeply understand your business needs and challenges.', icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
  { num: '2', title: 'Plan', desc: 'We define the right strategy, features, and roadmap to achieve your goals.', icon: ClipboardList, color: 'text-purple-600', bg: 'bg-purple-50' },
  { num: '3', title: 'Build', desc: 'We develop and test with precision, ensuring quality, security, and scalability.', icon: Code, color: 'text-indigo-600', bg: 'bg-indigo-50' },
  { num: '4', title: 'Improve', desc: 'We continuously optimize and evolve based on data, feedback, and outcomes.', icon: TrendingUp, color: 'text-pink-600', bg: 'bg-pink-50' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <MarketingNavbar />

      {/* ─── Hero ─── */}
      <section className="relative pt-20 pb-16 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left: Text */}
            <div className="text-center lg:text-left z-10">
              <div className="inline-flex items-center gap-2 px-4 py-2 mb-6 rounded-full bg-blue-50 text-blue-600 text-sm font-semibold border border-blue-100">
                <Sparkles size={16} className="text-blue-500" />
                We'd Love to Hear From You
              </div>

              <h1 className="text-5xl sm:text-6xl font-extrabold text-[#111827] leading-tight mb-6">
                Let's Build Your
                <span className="block text-[#2563eb] mt-2">Community</span>
                <span className="block mt-2"><span className="text-[#2563eb]">Growth</span> Journey.</span>
              </h1>

              <p className="text-lg text-gray-500 leading-relaxed mb-8 max-w-xl mx-auto lg:mx-0">
                Have questions or ready to get started?<br />
                Our team is here to help you connect,<br />
                engage, and grow your community.
              </p>
            </div>

            {/* Right: Mascots & Features */}
            <div className="relative z-10">
              <img
                src={heroImg}
                alt="Containerverse Membership Mascots"
                className="w-full max-w-2xl mx-auto lg:ml-auto drop-shadow-2xl"
              />
              

            </div>
          </div>
        </div>
      </section>

      {/* ─── Vision & Mission ─── */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-white rounded-3xl p-10 flex items-start gap-6 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-16 h-16 shrink-0 rounded-2xl bg-blue-50 flex items-center justify-center">
                <Telescope size={32} className="text-[#2563eb]" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-[#111827] mb-3">Our Vision</h3>
                <p className="text-gray-500 leading-relaxed">
                  To be the leading platform that connects people and businesses, empowering communities to thrive in the digital economy.
                </p>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-10 flex items-start gap-6 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-16 h-16 shrink-0 rounded-2xl bg-blue-50 flex items-center justify-center">
                <Target size={32} className="text-[#2563eb]" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-[#111827] mb-3">Our Mission</h3>
                <p className="text-gray-500 leading-relaxed">
                  To provide SMEs with intelligent tools and meaningful connections that simplify operations, enhance engagement, and drive sustainable growth.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Meet the Team ─── */}
      <section className="py-20 bg-gray-50/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-16">
            <h2 className="text-3xl font-bold text-[#111827] mb-4">Meet the Team</h2>
            <p className="text-gray-500 text-lg">
              A passionate team of humans and AI working together to build better solutions for SMEs.
            </p>
          </div>

          {/* Humans Row */}
          <div className="grid md:grid-cols-3 gap-8 mb-12">
            {TEAM_HUMANS.map((member) => (
              <div key={member.name} className="bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-sm">
                <div className="h-48 bg-gray-50 flex items-end justify-center relative pt-8">
                  <img src={member.img} alt={member.name} className="h-full object-contain" />
                </div>
                <div className="p-6">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="text-xl font-bold text-gray-900">{member.name}</h4>
                      <p className="text-sm text-gray-500 mt-1 whitespace-pre-line">{member.role}</p>
                    </div>
                    <a href={member.linkedin} className="w-8 h-8 rounded-full bg-[#0a66c2] text-white flex items-center justify-center hover:bg-[#004182] transition-colors">
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
                      </svg>
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* AI Row */}
          <div className="grid md:grid-cols-3 gap-8">
            {TEAM_AI.map((ai) => (
              <div key={ai.name} className="bg-white rounded-3xl p-8 border border-gray-100 shadow-sm relative overflow-hidden">
                <div className="absolute top-8 left-8">
                  <span className={`text-xs font-bold px-3 py-1 rounded-full ${ai.badge}`}>
                    AI Assistant
                  </span>
                </div>
                
                <img src={ai.img} alt={ai.name} className="w-48 h-48 object-contain mx-auto my-6 drop-shadow-xl" />
                
                <h4 className={`text-2xl font-bold ${ai.accent}`}>{ai.name}</h4>
                <p className="text-sm font-semibold text-gray-600 mt-1 mb-4">{ai.role}</p>
                <p className="text-sm text-gray-500 leading-relaxed">
                  {ai.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── How We Work ─── */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-16">
            <h2 className="text-3xl font-bold text-[#111827] mb-4">How We Work</h2>
            <p className="text-gray-500 text-lg">
              A collaborative approach powered by people, process, and AI.
            </p>
          </div>

          <div className="flex flex-col md:flex-row gap-6 items-stretch relative">
            {WORK_STEPS.map((step, index) => (
              <div key={step.title} className="flex-1 flex items-center gap-4">
                <div className="bg-white rounded-3xl p-8 border border-gray-100 shadow-sm hover:shadow-md transition-shadow flex-1 h-full">
                  <div className="flex items-center gap-4 mb-5">
                    <div className={`w-12 h-12 rounded-2xl ${step.bg} flex items-center justify-center shrink-0`}>
                      <step.icon size={24} className={step.color} />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-gray-400">0{step.num}</div>
                      <h4 className="text-lg font-bold text-gray-900">{step.title}</h4>
                    </div>
                  </div>
                  <p className="text-sm text-gray-500 leading-relaxed">
                    {step.desc}
                  </p>
                </div>
                {index < WORK_STEPS.length - 1 && (
                  <div className="hidden md:flex shrink-0 w-8 h-8 items-center justify-center text-blue-200">
                    <ChevronRight size={24} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
