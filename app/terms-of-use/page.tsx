import Link from "next/link";
import Layout from "@/components/layout";
import { Metadata, Viewport } from "next";

const description =
  "Terms of Use for grooverooster.com, an event discovery site for concerts, DJ sets and festivals across the US & Canada.";

export const metadata: Metadata = {
  title: { absolute: "Terms of Use" },
  description,
  openGraph: {
    title: "Terms of Use",
    description,
    type: "website",
    url: "https://www.grooverooster.com/terms-of-use",
  },
  twitter: {
    card: "summary",
    title: "Terms of Use",
    description,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1.0,
  maximumScale: 1.0,
  userScalable: false,
};

export default function Page() {
  return (
    <Layout home>
      <>
        <h1 className="mt-[15px] text-[20px] text-blue font-normal md:mt-[15px] md:block md:text-[30px]">
          Terms of Use
        </h1>
        <p>Last updated: December 29, 2026</p>

        <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl">
          1. Acceptance of These Terms
        </h2>
        <p>
          These Terms of Use (&quot;Terms&quot;) apply to your use of
          grooverooster.com (the &quot;Site&quot;), an event discovery website
          for concerts, DJ sets and festivals across the US &amp; Canada. The
          Site is operated by Asbury Media Group, LLC (&quot;we&quot;,
          &quot;us&quot; or &quot;our&quot;).
        </p>
        <p>
          By accessing or using the Site, you agree to these Terms and to our{" "}
          <Link href="/privacy-policy">Privacy Policy</Link>. If you do not
          agree, please do not use the Site.
        </p>

        <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl">
          2. We Do Not Sell Tickets
        </h2>
        <p>
          We do not sell tickets. The Site helps you find events and links to
          third-party sellers and partners, such as Ticketmaster, BookSeats and
          others, where tickets, packages and other products are sold.
        </p>
        <p>
          Any purchase you make is a transaction between you and that third
          party. The third party&apos;s own terms and policies govern the
          purchase, including pricing, fees, payment, delivery, refunds,
          exchanges, cancellations and postponed or rescheduled events. We are
          not a party to those transactions and cannot issue refunds or change
          orders.
        </p>

        <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl">
          3. Affiliate Disclosure
        </h2>
        <p>
          Some links on the Site are affiliate links. If you click a ticket or
          package link and make a purchase, we may earn a commission from the
          seller or partner. This comes at no extra cost to you. Affiliate
          relationships do not change the price you pay.
        </p>

        <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl">
          4. Event Information Accuracy
        </h2>
        <p>
          Event listings on the Site come from third-party sources, such as EDM
          Train, Ticketmaster and Last.fm, and are provided &quot;as is&quot;
          and &quot;as available&quot;. Dates, times, lineups, artists, venues,
          age limits, prices and ticket availability can change or be wrong, and
          events can be postponed or cancelled.
        </p>
        <p>
          Please check the details with the ticket seller, the venue or the
          event organizer before you buy tickets or make plans.
        </p>

        <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl">
          5. Third-Party Links and Sites
        </h2>
        <p>
          The Site contains links to websites and services that we do not own or
          control, including ticket sellers, venues, artists and data sources.
          We are not responsible for the content, products, services, terms or
          privacy practices of those third parties. Your use of a third-party
          site is governed by that site&apos;s own terms and policies.
        </p>

        <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl">
          6. User Accounts and Acceptable Use
        </h2>
        <p>
          You can browse the Site without an account. If you create an optional
          account, you are responsible for keeping your login details secure and
          for activity under your account. Please give accurate information and
          tell us if you believe your account has been used without permission.
          We may suspend or close accounts that break these Terms.
        </p>
        <p>When using the Site, you agree not to:</p>
        <ul>
          <li>
            <p>
              scrape, crawl, harvest or copy listings or other content from the
              Site, except for ordinary search engine indexing;
            </p>
          </li>
          <li>
            <p>
              access the Site with bots, scripts or other automated means,
              except for ordinary search engine crawlers;
            </p>
          </li>
          <li>
            <p>
              interfere with or disrupt the Site, its servers or its security,
              or try to access areas or data you are not authorized to access;
            </p>
          </li>
          <li>
            <p>
              use the Site for any unlawful, fraudulent or abusive purpose, or
              in a way that infringes the rights of others.
            </p>
          </li>
        </ul>

        <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl">
          7. Intellectual Property
        </h2>
        <p>
          The Site&apos;s own content, design, layout, logos and software belong
          to us or our licensors and are protected by intellectual property
          laws. You may use the Site for personal, non-commercial event
          discovery. You may not copy, reproduce or redistribute the Site&apos;s
          content or design without our permission.
        </p>
        <p>
          Artist names, event names, images, logos and trademarks shown on the
          Site belong to their respective owners. They are used only to identify
          and describe events, and their appearance on the Site does not imply
          endorsement.
        </p>

        <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl">
          8. Disclaimer of Warranties and Limitation of Liability
        </h2>
        <p>
          The Site is provided &quot;as is&quot; and &quot;as available&quot;,
          without warranties of any kind, express or implied, including
          warranties of accuracy, merchantability, fitness for a particular
          purpose and non-infringement. We do not warrant that the Site will be
          uninterrupted or error-free, or that event information will be
          accurate, complete or current.
        </p>
        <p>
          To the fullest extent permitted by law, we will not be liable for any
          indirect, incidental, special, consequential or punitive damages, or
          for any loss of money, tickets, travel costs, data or goodwill,
          arising from your use of the Site, your reliance on event information,
          or your dealings with any third-party seller or website. Some
          jurisdictions do not allow certain limitations, so some of these
          limitations may not apply to you.
        </p>

        <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl">
          9. Indemnification
        </h2>
        <p>
          You agree to indemnify and hold harmless Asbury Media Group, LLC from
          any claims, losses, liabilities, damages and expenses (including
          reasonable attorneys&apos; fees) arising from your misuse of the Site
          or your violation of these Terms or of any law or the rights of a
          third party.
        </p>

        <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl">
          10. Changes to These Terms
        </h2>
        <p>
          We may update these Terms from time to time. When we do, we will post
          the updated Terms on this page and change the &quot;Last updated&quot;
          date at the top. Changes take effect when they are posted. By
          continuing to use the Site after changes are posted, you accept the
          updated Terms.
        </p>

        <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl">
          11. Governing Law
        </h2>
        <p>
          These Terms are governed by the laws of the State of California,
          United States, without regard to its conflict of law rules.
        </p>

        <h2 className="font-normal mt-10 text-lg text-blue md:inline-block md:text-xl">
          12. Contact
        </h2>
        <p>If you have any questions about these Terms, you can contact us:</p>
        <ul>
          <li>By mail: 4640 Cass Street #9553, San Diego, CA 92109</li>
        </ul>
      </>
    </Layout>
  );
}
