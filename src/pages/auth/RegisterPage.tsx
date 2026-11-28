import { Link } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f0f4ff] via-white to-[#f5f0ff] flex items-center justify-center px-6">
      <div className="w-full max-w-md text-center">
        {/* Logo */}
        <Link to="/" className="inline-flex justify-center mb-8">
          <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse" className="cv-logo-light h-20 w-auto object-contain drop-shadow-md" />
        </Link>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-10">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 flex items-center justify-center mx-auto mb-6">
            <Lock size={28} className="text-[#3b5bdb]" />
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-3">
            Access by Invitation Only
          </h1>
          <p className="text-gray-500 mb-2 leading-relaxed">
            Containerverse Membership accounts are created by your association's project manager.
          </p>
          <p className="text-gray-500 mb-8 leading-relaxed">
            If you've been invited, check your email for login credentials or contact your project manager.
          </p>

          <div className="space-y-3">
            <Link to="/login">
              <Button className="w-full" size="lg">
                <Mail size={16} className="mr-2" />
                Go to Login
              </Button>
            </Link>
          </div>
        </div>

        <p className="mt-6 text-sm text-gray-400">
          Are you a project manager?{' '}
          <Link to="/login" className="text-[#3b5bdb] hover:underline font-medium">
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}

