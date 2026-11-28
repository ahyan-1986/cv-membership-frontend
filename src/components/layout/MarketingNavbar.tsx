import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'About Us', to: '/about' },
  { label: 'Product', to: '/products', hasDropdown: true },
  { label: 'Price', to: '/pricing' },
  { label: 'Contact Us', to: '/contact' },
];

export function MarketingNavbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  const isActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-gray-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center flex-shrink-0">
          <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse Membership" className="cv-logo-light h-9 w-auto" />
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-7">
          {NAV_LINKS.map(({ label, to, hasDropdown }) => (
            <Link
              key={to}
              to={to}
              className={`flex items-center gap-0.5 text-sm font-medium transition-colors ${
                isActive(to)
                  ? 'text-[#2563eb]'
                  : 'text-gray-600 hover:text-[#2563eb]'
              }`}
            >
              {label}
              {hasDropdown && <ChevronDown size={14} className="opacity-60 mt-0.5" />}
            </Link>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" className="hidden sm:inline-flex" onClick={() => navigate('/login')}>
            Log In
          </Button>
          <Button size="sm" className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-full px-5" onClick={() => navigate('/contact')}>
            Get Started
          </Button>
          {/* Mobile toggle */}
          <button
            className="md:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="md:hidden border-t border-gray-100 bg-white px-4 py-4 flex flex-col gap-1 shadow-lg">
          {NAV_LINKS.map(({ label, to }) => (
            <Link
              key={to}
              to={to}
              className={`px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive(to)
                  ? 'bg-[#eff6ff] text-[#2563eb]'
                  : 'text-gray-700 hover:bg-gray-50 hover:text-[#2563eb]'
              }`}
              onClick={() => setOpen(false)}
            >
              {label}
            </Link>
          ))}
          <div className="border-t border-gray-100 mt-2 pt-3 flex gap-2">
            <Button variant="ghost" size="sm" className="flex-1" onClick={() => { navigate('/login'); setOpen(false); }}>
              Log In
            </Button>
            <Button size="sm" className="flex-1 bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-full" onClick={() => { navigate('/contact'); setOpen(false); }}>
              Get Started
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
