import { APP_CONFIG } from "@/lib/config";

export default function TermsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <h1
        className="text-title font-bold text-[var(--text-primary)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        Terms of Use
      </h1>
      <div className="space-y-4 text-sm leading-relaxed text-[var(--text-secondary)]">
        <p>
          You must be 18 years or older to use {APP_CONFIG.name}. By creating a profile, you agree
          to enter only your own Wrapped card details.
        </p>
        <p>
          Harassment, impersonation, automated scraping, or posting another person&rsquo;s
          information is strictly prohibited and will result in an immediate ban.
        </p>
      </div>
    </div>
  );
}
