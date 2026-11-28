import { Link } from 'react-router-dom';

export default function TermsOfServicePage() {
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
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Terms of Service</h1>
        <p className="text-sm text-gray-400 mb-8">Last updated: {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>

        <div className="prose prose-gray max-w-none space-y-6 text-gray-600 text-sm leading-relaxed">
          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">1. Acceptance of Terms</h2>
            <p>
              By creating an account or using the Containerverse platform, you agree to be bound by these Terms of Service.
              If you do not agree, please do not use our services.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">2. Service Description</h2>
            <p>
              Containerverse is an association and community management platform that allows organisations to manage
              members, events, payments, rewards, and communications. The platform is provided on a
              subscription basis with different tiers offering varying feature sets and limits.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">3. User Accounts</h2>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>You must provide accurate and complete information when creating an account.</li>
              <li>You are responsible for maintaining the security of your account credentials.</li>
              <li>You must not share your login credentials with others.</li>
              <li>You must be at least 18 years old to create an account.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">4. Subscriptions & Payments</h2>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Paid subscriptions are billed monthly or yearly as selected at checkout.</li>
              <li>Payments are processed securely through PayPal. We do not store your payment card details.</li>
              <li>Subscription fees are non-refundable once the billing period has begun, except where required by law.</li>
              <li>We reserve the right to change pricing with 30 days' notice to existing subscribers.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">5. Acceptable Use</h2>
            <p>You agree not to:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Use the platform for any illegal, fraudulent, or harmful purposes.</li>
              <li>Upload content that violates intellectual property rights or privacy of others.</li>
              <li>Attempt to circumvent security measures or access controls.</li>
              <li>Use the platform to send unsolicited communications (spam).</li>
              <li>Interfere with or disrupt the platform or servers.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">6. Association Manager Responsibilities</h2>
            <p>
              If you create or manage an association on Containerverse, you are responsible for ensuring that your use of
              member data complies with applicable data protection laws. You must have a lawful basis for collecting
              and processing member information, and you must not misuse the data made available to you through
              the platform.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">7. Intellectual Property</h2>
            <p>
              The Containerverse platform, including its design, code, and branding, is owned by Containerverse. You retain
              ownership of any content you upload. By uploading content, you grant us a limited licence to
              host and display that content as part of the service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">8. Limitation of Liability</h2>
            <p>
              Containerverse is provided "as is" without warranties of any kind. To the maximum extent permitted by law,
              we are not liable for any indirect, incidental, or consequential damages arising from your use of
              the platform. Our total liability is limited to the fees you have paid in the 12 months preceding
              the claim.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">9. Termination</h2>
            <p>
              We may suspend or terminate your account if you violate these terms. You may close your account
              at any time through your profile settings. Upon termination, your access to the platform will cease
              and your data will be handled according to our Privacy Policy.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">10. Changes to Terms</h2>
            <p>
              We may update these terms from time to time. Material changes will be communicated via email or
              in-app notification. Continued use of the platform after changes constitutes acceptance of the
              updated terms.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-gray-900 mt-8 mb-3">11. Contact</h2>
            <p>
              For questions about these terms, contact us at{' '}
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
