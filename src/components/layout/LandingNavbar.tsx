import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';

interface LandingNavbarProps {
  onScrollTo?: (id: string) => void;
}

export function LandingNavbar({ onScrollTo }: LandingNavbarProps) {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center">
          <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse" className="cv-logo-light h-9 w-auto" />
        </Link>

        {/* Nav links */}
        <nav className="hidden md:flex items-center gap-8">
          <button onClick={() => onScrollTo?.('features')} className="text-sm font-medium text-gray-600 hover:text-[#3b5bdb] transition-colors cursor-pointer">Features</button>
          <button onClick={() => onScrollTo?.('pricing')} className="text-sm font-medium text-gray-600 hover:text-[#3b5bdb] transition-colors cursor-pointer">Pricing</button>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
            Log In
          </Button>
          <Button size="sm" onClick={() => navigate('/subscribe')}>
            Get Started
          </Button>
        </div>
      </div>
    </header>
  );
}
