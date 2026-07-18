import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { Prose } from "@/components/layout/Prose";

export const metadata: Metadata = {
  title: "Terms",
  description: `The terms for using ${siteConfig.name}.`,
};

export default function TermsPage() {
  return (
    <Prose title="Terms of use" updated="July 2026">
      <p>
        These terms cover your use of {siteConfig.name}. Using the site means you agree to them.
      </p>

      <h2>Using the service</h2>
      <p>
        You may read and share {siteConfig.name} freely. Please don’t misuse it — no attempts to
        disrupt the service, scrape it at scale, or break the law with it.
      </p>

      <h2>Content and sources</h2>
      <p>
        Story summaries and original context are produced by {siteConfig.name}. Quotations, facts,
        and reporting belong to the original sources we link to, and their rights remain with them.
        Our summaries are provided for general information and may be updated or corrected as a
        story develops.
      </p>

      <h2>Accuracy</h2>
      <p>
        We work to be accurate and to ground every story in cited sources, but we can’t guarantee
        the summaries or the linked reporting are error-free. If you spot a problem, the “Report an
        issue” button on any story is the fastest way to reach our editors.
      </p>

      <h2>Accounts</h2>
      <p>
        Accounts are optional and free, and only add personal features like bookmarks and history.
        You’re responsible for activity under your account, and you can stop using it at any time.
      </p>

      <h2>Changes</h2>
      <p>
        We may update these terms as the service evolves. Material changes will be reflected by the
        “last updated” date above.
      </p>
    </Prose>
  );
}
