import { Link } from 'react-router-dom';

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-gray-100">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center">
          <Link to="/" className="flex items-center">
            <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse" className="cv-logo-light h-8 w-auto" />
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Privacy Policy</h1>
        <p className="text-sm text-gray-400 mb-8">Last updated: {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>

        <div className="prose prose-gray max-w-none space-y-6 text-gray-600 text-sm leading-relaxed">
          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">1. Information We Collect</h2>
            <p>
              When you use Containerverse, we collect information you provide directly, including your name, email address,
              password, and any additional profile details such as phone number, date of birth, and nationality.
              If you create or manage an association, we also collect organisation details, membership records,
              and transaction data processed through the platform.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">2. How We Use Your Information</h2>
            <p>We use collected data to:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Create and manage your user account and associations.</li>
              <li>Process payments through third-party providers (e.g. PayPal).</li>
              <li>Enable communication between association managers and members.</li>
              <li>Provide analytics and reporting features to association administrators.</li>
              <li>Send transactional emails (verification, invitations, receipts).</li>
              <li>Improve and maintain our services.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">3. Data Sharing</h2>
            <p>
              We do not sell your personal data. We share data only with:
            </p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Payment processors (PayPal) to complete transactions you initiate.</li>
              <li>Association administrators who manage the communities you have joined — limited to the data required for association management.</li>
              <li>Service infrastructure providers (cloud hosting, email delivery) that process data on our behalf under strict data-processing agreements.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">4. Data Retention</h2>
            <p>
              We retain your account data for as long as your account is active. If you request deletion, we will
              remove your personal data within 30 days, except where retention is required by law or for legitimate
              business purposes (e.g. transaction records for audit).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">5. Security</h2>
            <p>
              We implement industry-standard security measures including encrypted data transmission (TLS),
              hashed passwords, and access controls. While no system is completely secure, we take reasonable
              steps to protect your data against unauthorised access, alteration, or destruction.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">6. Your Rights</h2>
            <p>
              You may access, update, or delete your personal information through your profile settings at any time.
              You may also contact us to request a copy of your data or to exercise any rights under applicable
              data protection legislation.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">7. Cookies</h2>
            <p>
              Containerverse uses essential cookies and local storage for authentication (JWT tokens) and user preferences
              (theme, selected project). We do not use third-party tracking or advertising cookies.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">8. Contact</h2>
            <p>
              If you have questions about this policy, please contact us at{' '}
              <a href="mailto:support@containerverse.dev" className="text-[#3b5bdb] hover:underline">
                support@containerverse.dev
              </a>.
            </p>
          </section>
        </div>
      </main>

      <footer className="border-t border-gray-100 py-6">
        <div className="max-w-4xl mx-auto px-4 text-center text-sm text-gray-400">
          © {new Date().getFullYear()} Containerverse. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
