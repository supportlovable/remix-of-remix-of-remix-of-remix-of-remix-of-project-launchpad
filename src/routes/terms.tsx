import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { LEGAL_CONTACT_EMAIL, LEGAL_SITE } from "@/lib/legal";

const TITLE = "Terms of Service — MOVIE MAX";
const DESC =
  "The rules for using MOVIE MAX: accounts, memberships and payments, acceptable use, content and copyright, and how to contact us.";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "article" },
      { property: "og:url", content: `${LEGAL_SITE}/terms` },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: `${LEGAL_SITE}/terms` }],
  }),
  component: TermsPage,
});

const mail = <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>;

const SECTIONS: LegalSection[] = [
  {
    id: "agreement",
    title: "Agreement to these terms",
    body: (
      <>
        <p>
          These terms are an agreement between you and MOVIE MAX ("MOVIE MAX", "we", "us"). They cover the website{" "}
          <a href={LEGAL_SITE}>movie-max.site</a>, the live TV site at livetv.movie-max.site, and the MOVIE MAX Android,
          Android TV and Windows apps (together, the "Service").
        </p>
        <p>
          By opening an account, buying a membership or otherwise using the Service you accept these terms and our{" "}
          <Link to="/privacy">Privacy Policy</Link>. If you do not agree, please do not use the Service.
        </p>
      </>
    ),
  },
  {
    id: "eligibility",
    title: "Who can use MOVIE MAX",
    body: (
      <p>
        You must be at least 18, or use the Service with the permission and supervision of a parent or guardian who
        accepts these terms for you. Some titles are intended for adults; parents and guardians are responsible for
        what children in their care watch.
      </p>
    ),
  },
  {
    id: "accounts",
    title: "Your account",
    body: (
      <ul>
        <li>You can sign up with an email address, a phone number or your Google account.</li>
        <li>Give accurate details and keep them up to date.</li>
        <li>Keep your password private. You are responsible for what happens under your account.</li>
        <li>An account is for one person or household. Do not sell, rent or publicly share your sign-in.</li>
        <li>Tell us straight away at {mail} if you think someone else is using your account.</li>
      </ul>
    ),
  },
  {
    id: "memberships",
    title: "Memberships and payments",
    body: (
      <>
        <p>
          Some titles and features need a paid membership. The current plans, their length and their prices are shown
          on the <Link to="/plans">membership plans</Link> page and in the payment window before you pay. Prices may
          change, but a change never affects a period you have already paid for.
        </p>
        <ul>
          <li>
            <strong>How you pay.</strong> Mobile money, card (including Apple Pay and Google Pay) or PayPal, handled by
            our payment providers. You must be allowed to use the payment method you choose.
          </li>
          <li>
            <strong>When access starts.</strong> Your membership starts when the payment provider confirms the payment
            and runs for the period of the plan you chose.
          </li>
          <li>
            <strong>No automatic renewal.</strong> Plans are one-off passes. When a pass ends, you choose whether to buy
            another.
          </li>
          <li>
            <strong>Devices.</strong> Each plan allows a set number of devices at a time. You can remove a device from
            your profile to free a place.
          </li>
          <li>
            <strong>Charges from your network.</strong> Mobile data, mobile money and bank charges are yours to pay.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "refunds",
    title: "Refunds",
    body: (
      <>
        <p>
          Because a membership gives immediate access to digital content, payments are generally not refundable once
          the membership has been activated. We will refund or correct a payment where:
        </p>
        <ul>
          <li>you were charged but the membership was never activated;</li>
          <li>you were charged more than once for the same plan by mistake; or</li>
          <li>the law where you live gives you a right to a refund.</li>
        </ul>
        <p>
          To ask, email {mail} within 14 days of the payment with the phone number or email on your account and the
          payment reference. Approved refunds go back to the payment method you used.
        </p>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Using the Service properly",
    body: (
      <>
        <p>You may watch and download content for your own personal, non-commercial use. You agree not to:</p>
        <ul>
          <li>copy, re-upload, sell, broadcast or publicly show content from the Service;</li>
          <li>remove or get around payment walls, device limits, download limits or other protections;</li>
          <li>use bots, scrapers or other automated tools, except through our Developer API under its own rules;</li>
          <li>attack, overload, probe or try to gain unauthorised access to the Service or other members' accounts;</li>
          <li>use the Service for anything unlawful, fraudulent or harmful, including payment fraud;</li>
          <li>pretend to be another person or misuse the referral programme, for example with fake accounts.</li>
        </ul>
      </>
    ),
  },
  {
    id: "uploads",
    title: "Content you upload",
    body: (
      <>
        <p>
          Artists, channel owners, partners and staff can upload music, videos, artwork and descriptions. You keep
          ownership of what you upload. You give MOVIE MAX a worldwide, non-exclusive, royalty-free licence to host,
          store, reproduce, adapt for technical reasons (such as resizing or converting formats), display and stream it
          on the Service and to promote it, for as long as it stays on the Service.
        </p>
        <p>
          You promise that you own the content or have all the rights needed to upload it, and that it does not break
          the law or anyone's rights. We may remove any upload, and suspend the account behind it, if we believe it
          breaks these terms.
        </p>
      </>
    ),
  },
  {
    id: "copyright",
    title: "Copyright and takedown requests",
    body: (
      <>
        <p>
          We respect the rights of creators and rights holders. If you believe something on the Service infringes your
          copyright, email {mail} with:
        </p>
        <ul>
          <li>your name and contact details, and who you represent;</li>
          <li>the work you say has been infringed;</li>
          <li>the exact page address (URL) of the material on MOVIE MAX;</li>
          <li>a statement that you believe in good faith the use is not authorised, and that your notice is accurate;</li>
          <li>your physical or electronic signature.</li>
        </ul>
        <p>
          We review complete notices promptly and remove or disable material where appropriate. Accounts that
          repeatedly infringe may be closed.
        </p>
      </>
    ),
  },
  {
    id: "developer-api",
    title: "Developer API",
    body: (
      <p>
        Access to the MOVIE MAX Developer API needs a key and is subject to the limits of the plan you choose and the
        rules in the API guide. Keep your key secret, do not exceed your limits, and do not use the API to build a
        service that breaks these terms. We may suspend a key that is misused.
      </p>
    ),
  },
  {
    id: "third-parties",
    title: "Third-party services",
    body: (
      <p>
        The Service relies on other companies, including payment providers, sign-in providers and content networks, and
        may link to other websites. Their services are governed by their own terms and privacy policies, and we are not
        responsible for them.
      </p>
    ),
  },
  {
    id: "availability",
    title: "Availability and changes",
    body: (
      <p>
        We work to keep the Service running, but we do not promise that it will always be available, free of faults, or
        that any particular title, channel, quality or feature will remain. Titles are added and removed regularly. We
        may change, pause or stop parts of the Service; if we end a paid feature for good, members who paid for it can
        ask for a refund for the unused part of their plan.
      </p>
    ),
  },
  {
    id: "suspension",
    title: "Suspension and closing your account",
    body: (
      <p>
        You can stop using the Service at any time and can ask us to delete your account, as explained in the{" "}
        <Link to="/privacy">Privacy Policy</Link>. We may suspend or close an account that breaks these terms, is
        used for fraud, or puts the Service or other members at risk. Where we reasonably can, we will tell you why.
      </p>
    ),
  },
  {
    id: "disclaimer",
    title: "Disclaimer",
    body: (
      <p>
        The Service is provided "as is" and "as available". To the fullest extent the law allows, we give no
        warranties, whether express or implied, including warranties of quality, fitness for a particular purpose and
        non-infringement. Nothing in these terms removes rights you have as a consumer that cannot be removed by
        agreement.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Limit of liability",
    body: (
      <p>
        To the fullest extent the law allows, MOVIE MAX is not liable for indirect or consequential loss, lost data,
        lost profits, or loss caused by events outside our reasonable control, such as network, power or payment
        provider failures. Our total liability to you in connection with the Service is limited to the amount you paid
        us in the three months before the claim arose. Nothing in these terms limits liability that cannot be limited
        by law.
      </p>
    ),
  },
  {
    id: "law",
    title: "Governing law",
    body: (
      <p>
        These terms are governed by the laws of the Republic of Uganda. Please contact us first so we can try to settle
        any dispute directly; if we cannot, the courts of Uganda have jurisdiction, without affecting any mandatory
        rights you have under the law of the country you live in.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: (
      <p>
        We may update these terms as the Service or the law changes. The date at the top shows the latest version, and
        we will tell members about important changes on the site or by email. If you keep using the Service after a
        change takes effect, you accept the updated terms.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact us",
    body: (
      <p>
        Questions about these terms: {mail}. Website: <a href={LEGAL_SITE}>movie-max.site</a>.
      </p>
    ),
  },
];

function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={
        <p>
          Please read these terms carefully. They explain what you can expect from MOVIE MAX and what we expect from
          you when you use movie-max.site and our apps.
        </p>
      }
      sections={SECTIONS}
      other={{ to: "/privacy", label: "Privacy Policy" }}
    />
  );
}
