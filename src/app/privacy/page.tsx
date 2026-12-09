export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-black text-white/80 px-6 py-16 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-white mb-2">Privacy Policy</h1>
      <p className="text-sm text-white/40 mb-8">Last updated: December 10, 2026</p>

      <div className="space-y-6 text-sm leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-white mb-2">What we collect</h2>
          <p>When you sign in with Google, we store your name, email address, and profile picture to create your account. If you grant YouTube access, we store an OAuth token to fetch your YouTube Music playlists on your behalf.</p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white mb-2">How we use your data</h2>
          <p>Your data is used solely to provide qr8ed&apos;s features: music activity tracking, playlist management, and recommendations. We do not sell, share, or monetize your personal data.</p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white mb-2">Third-party services</h2>
          <p>qr8ed connects to Spotify, YouTube Music, Last.fm, Genius, and other music services to fetch metadata, playlists, and lyrics. We only access data you explicitly authorize and do not share your credentials between services.</p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white mb-2">Data storage</h2>
          <p>Your data is stored in a PostgreSQL database hosted on Supabase. OAuth tokens are encrypted at rest. We retain your data for as long as your account is active.</p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white mb-2">Your rights</h2>
          <p>You can delete your account and all associated data at any time. You can revoke YouTube access through your Google account settings without affecting your qr8ed account.</p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-white mb-2">Contact</h2>
          <p>Questions about this policy? Reach out via the app.</p>
        </section>
      </div>
    </div>
  );
}
