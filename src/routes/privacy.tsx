import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { LEGAL_CONTACT_EMAIL, LEGAL_SITE } from "@/lib/legal";

const TITLE = "Privacy Policy — MOVIE MAX";
const DESC =
  "How MOVIE MAX collects, uses, stores, shares and deletes your information, including the Google account data used when you sign in with Google.";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "article" },
      { property: "og:url", content: `${LEGAL_SITE}/privacy` },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: `${LEGAL_SITE}/privacy` }],
  }),
  component: PrivacyPage,
});

const mail = <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>;

const SECTIONS: LegalSection[] = [
  {
    id: "who-we-are",
    title: "Who we are",
    body: (
      <>
        <p>
          MOVIE MAX ("MOVIE MAX", "we", "us") runs the website <a href={LEGAL_SITE}>movie-max.site</a>, the live TV
          site at livetv.movie-max.site, and the MOVIE MAX Android, Android TV and Windows apps (together, the
          "Service"). The Service lets you watch and download movies, series, music and live TV, and buy a membership.
        </p>
        <p>
          We are the controller of the personal information described in this policy. You can reach us about privacy
          at {mail}.
        </p>
      </>
    ),
  },
  {
    id: "what-we-collect",
    title: "Information we collect",
    body: (
      <>
        <p>
          <strong>Account information.</strong> When you create an account we collect the email address or phone number
          you sign in with, a password (stored only in protected, hashed form by our sign-in provider), and the display
          name you choose. If you sign in with Google we receive the Google account data described in section 3.
        </p>
        <p>
          <strong>Membership and payment information.</strong> When you buy a plan we record the plan, amount, currency,
          payment method, payment reference, status and dates. For mobile money we collect the phone number you pay
          from. Card and PayPal details are entered on the payment provider's own form; we never receive or store your
          full card number, security code or PayPal password.
        </p>
        <p>
          <strong>Device information.</strong> To apply the number of devices your plan allows, each browser or app gets
          a random device identifier, and we store it with a device label (for example "Chrome on Windows"), the
          platform and the time it was last used.
        </p>
        <p>
          <strong>Activity while signed in.</strong> For signed-in members we record which pages you open and which
          buttons or links you use, with the time. We do not record what you type into forms, search boxes or password
          fields.
        </p>
        <p>
          <strong>Things you save or do.</strong> Likes, your watch list, watch progress, downloads you start, referral
          links you share and the referrals credited to you.
        </p>
        <p>
          <strong>Content you upload.</strong> If you are an artist, channel owner, staff member or developer, we store
          the files, titles, descriptions and artwork you upload, and any developer API keys issued to you (stored as a
          protected hash).
        </p>
        <p>
          <strong>Messages.</strong> If you email us or contact us on social media, we keep the message and your contact
          details so we can reply.
        </p>
        <p>
          <strong>Technical information.</strong> Like every website, our servers and network providers process your IP
          address, browser type and the pages requested in order to deliver the Service and protect it from abuse.
        </p>
      </>
    ),
  },
  {
    id: "google-user-data",
    title: "Google user data",
    body: (
      <>
        <p>
          You can choose to sign in with your Google account. When you do, Google shares only your basic profile with
          us, and only after you approve it on Google's own screen:
        </p>
        <ul>
          <li>your name,</li>
          <li>your email address,</li>
          <li>your profile picture, and</li>
          <li>a Google account identifier used to recognise you when you sign in again.</li>
        </ul>
        <p>
          <strong>How we use it.</strong> We use this data only to create your MOVIE MAX account, sign you in, show your
          name and picture inside your profile, link your membership and devices to you, and send you messages about
          your account or payments.
        </p>
        <p>
          <strong>What we do not do.</strong> We do not request access to your Gmail, contacts, calendar, Drive files or
          any other Google data. We do not sell Google user data, we do not use it for advertising, and we do not use
          it to train artificial intelligence or machine learning models. We do not let people read it except where
          needed for security, to comply with the law, or with your consent to help you with a support request.
        </p>
        <p>
          <strong>Storage and sharing.</strong> Google user data is stored in our Google Firebase project and is shared
          only with the service providers listed in section 6 that need it to run the Service. Our use of information
          received from Google APIs follows the{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">
            Google API Services User Data Policy
          </a>
          , including its Limited Use requirements.
        </p>
        <p>
          <strong>Removing access.</strong> You can remove MOVIE MAX's access at any time from your Google Account under
          Security → Your connections to third-party apps and services, and you can ask us to delete your account and
          this data as described in section 9.
        </p>
      </>
    ),
  },
  {
    id: "how-we-use",
    title: "How we use your information",
    body: (
      <>
        <ul>
          <li>to create and secure your account and keep you signed in;</li>
          <li>to take payments, activate and renew memberships, and deal with failed or disputed payments;</li>
          <li>to apply plan limits such as the number of devices;</li>
          <li>to remember your likes, watch list and progress so you can continue where you stopped;</li>
          <li>to pay referral rewards and artist or partner earnings;</li>
          <li>to answer your questions and send service messages such as payment receipts and account notices;</li>
          <li>to understand which pages and titles are used, fix faults and improve the Service;</li>
          <li>to prevent fraud, account sharing beyond plan limits, and misuse of the Service;</li>
          <li>to meet legal, tax and accounting obligations.</li>
        </ul>
        <p>
          We rely on the following legal grounds: performing our contract with you (your account and membership), our
          legitimate interests in running, securing and improving the Service, your consent where we ask for it (for
          example when you choose Google sign-in), and compliance with the law.
        </p>
        <p>We do not sell your personal information and we do not make automated decisions that have legal effects on you.</p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies, browser storage and analytics",
    body: (
      <>
        <p>
          <strong>Browser storage.</strong> We use your browser's local storage, not advertising cookies, to keep you
          signed in, remember your device identifier, your settings, notices you have closed, a referral code if you
          arrived through one, and cached lists so pages open faster. Clearing your browser data removes these.
        </p>
        <p>
          <strong>Hosting cookie.</strong> Our hosting provider sets one strictly necessary cookie. It makes sure every
          page you load comes from the same version of the site. It holds no information about you and expires within 7
          days.
        </p>
        <p>
          <strong>Visitor statistics.</strong> Where the site is served through Lovable's hosting, Lovable's analytics
          records the pages visited, where visitors came from, their country, browser, operating system and device
          type, how long they stay, how fast pages load, errors, and which buttons and links are clicked. It uses no
          cookies, stores nothing on your device, doesn't keep IP addresses and doesn't identify visitors. Detailed data
          is kept for 90 days and daily summaries for a year. Lovable collects this data for us.{" "}
          <a href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer">
            Lovable's privacy policy
          </a>{" "}
          explains how it handles it.
        </p>
        <p>
          We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control
          signal. We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors.
          This uses no cookies and doesn't identify you.
        </p>
        <p>
          <strong>Third-party items on our pages.</strong> Google Sign-In and Firebase (sign-in), Google Fonts (fonts),
          the DMCA.com protection badge, the Product Hunt badge, and the payment forms of PayPal and Whop load from
          those companies' servers and may set their own cookies or receive your IP address under their own privacy
          policies. Posters and video files load from the content networks that host them.
        </p>
      </>
    ),
  },
  {
    id: "sharing",
    title: "Who we share information with",
    body: (
      <>
        <p>We share personal information only with providers that help us run the Service, and only what each needs:</p>
        <ul>
          <li>
            <strong>Google (Firebase and Google Sign-In)</strong> — sign-in, and storage of accounts, memberships,
            devices and activity records.
          </li>
          <li>
            <strong>Cloudflare</strong> — website hosting, network security and storage of uploaded files.
          </li>
          <li>
            <strong>Relworx and pawaPay</strong> — mobile money payments and payouts; they receive the phone number,
            amount and payment reference.
          </li>
          <li>
            <strong>Whop</strong> — card, Apple Pay and Google Pay payments; it receives the amount, plan name, payment
            reference and, if you provide it, your email address.
          </li>
          <li>
            <strong>PayPal</strong> — PayPal payments; it receives the amount and payment reference.
          </li>
          <li>
            <strong>Lovable</strong> — visitor statistics as described in section 5.
          </li>
        </ul>
        <p>
          We may also disclose information when the law requires it, to enforce our <Link to="/terms">Terms of Service</Link>,
          to protect the rights and safety of our members or others, or as part of a sale or reorganisation of the
          business, in which case the new owner must continue to honour this policy.
        </p>
        <p>We do not sell or rent your personal information to anyone.</p>
      </>
    ),
  },
  {
    id: "transfers",
    title: "Where your information is processed",
    body: (
      <p>
        Our providers operate servers in several countries, so your information may be processed outside the country
        you live in, including in the United States and the European Union. Where the law requires it, we rely on the
        safeguards those providers offer, such as standard contractual clauses.
      </p>
    ),
  },
  {
    id: "retention",
    title: "How long we keep information",
    body: (
      <ul>
        <li>Account and profile information: for as long as your account exists.</li>
        <li>Device records: until you remove the device, or about 30 days after it was last used.</li>
        <li>Activity records: kept while they are useful for support and security, then deleted or made anonymous.</li>
        <li>Payment records: for as long as tax, accounting and anti-fraud rules require, even after an account is closed.</li>
        <li>Messages you send us: for as long as needed to resolve your request.</li>
      </ul>
    ),
  },
  {
    id: "your-rights",
    title: "Your choices and rights",
    body: (
      <>
        <p>Depending on where you live, you have the right to:</p>
        <ul>
          <li>see the personal information we hold about you and receive a copy;</li>
          <li>correct information that is wrong or out of date;</li>
          <li>delete your account and the personal information linked to it;</li>
          <li>object to or restrict some uses of your information;</li>
          <li>withdraw consent, for example by disconnecting Google sign-in;</li>
          <li>complain to your data protection authority — in Uganda, the Personal Data Protection Office.</li>
        </ul>
        <p>
          <strong>Deleting your account.</strong> Email {mail} from the address on your account, or with the phone number
          you signed up with, and ask for deletion. We will confirm it is you, delete your account, profile, devices,
          likes and activity records within 30 days, and keep only the payment records the law requires us to keep.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        All traffic to the Service is encrypted in transit. Passwords are handled by our sign-in provider and are never
        visible to us. Access to member data is limited to staff who need it, and payment actions are checked on our
        servers. No online service can be guaranteed completely secure; if we learn of a breach affecting your
        information we will tell you and the relevant authority as the law requires.
      </p>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        The Service is not directed to children under 13, and we do not knowingly collect their personal information.
        If you are under 18 you should use the Service only with a parent's or guardian's permission. If you believe a
        child has given us personal information, contact us and we will delete it.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        We may update this policy when the Service or the law changes. The date at the top shows the latest version,
        and we will tell members about important changes on the site or by email before they take effect.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact us",
    body: (
      <p>
        Questions or requests about your privacy: {mail}. Website: <a href={LEGAL_SITE}>movie-max.site</a>.
      </p>
    ),
  },
];

function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <p>
          This policy explains what information MOVIE MAX collects when you use movie-max.site and our apps, why we
          collect it, who we share it with, and the choices you have. By using the Service you agree to this policy.
        </p>
      }
      sections={SECTIONS}
      other={{ to: "/terms", label: "Terms of Service" }}
    />
  );
}
