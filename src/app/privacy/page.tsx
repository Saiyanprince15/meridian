import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { Prose } from "@/components/layout/Prose";

export const metadata: Metadata = {
  title: "Privacy",
  description: `How ${siteConfig.name} handles data — briefly, because it collects very little.`,
};

export default function PrivacyPage() {
  return (
    <Prose title="Privacy" updated="July 2026">
      <p>
        {siteConfig.name} is designed to collect as little as possible. You can read everything here
        without an account, without cookies for tracking, and without being profiled.
      </p>

      <h2>Analytics contains no personal data</h2>
      <p>
        We measure which stories and topics are read using first-party, aggregate events. These
        records deliberately contain no account identifier, no IP address, and no device
        fingerprint — only a page path and the relevant story, category, or search term. They can’t
        be tied back to you, and measurement runs on our server, so no third-party analytics
        scripts load in your browser.
      </p>

      <h2>What we store only if you sign in</h2>
      <p>
        Accounts are optional and exist solely to unlock convenience features. If you choose to sign
        in, we store:
      </p>
      <ul>
        <li>Your basic profile from your chosen sign-in provider (name, email, avatar).</li>
        <li>Your bookmarks, read-later list, and reading history.</li>
        <li>Your saved preferences, such as theme and reading size.</li>
      </ul>
      <p>
        You can clear your reading history at any time from your library, and removing a bookmark or
        read-later item deletes that record.
      </p>

      <h2>Cookies and local storage</h2>
      <p>
        Signed-out reading sets no tracking cookies. Your theme and reading-size choices are kept in
        your browser’s local storage on your device. If you sign in, a single session cookie keeps
        you signed in; that’s it.
      </p>

      <h2>Third parties</h2>
      <p>
        We link out to original sources; once you follow a link, that publisher’s own privacy
        practices apply. Sign-in, if you use it, is handled by the provider you pick. We don’t sell
        data, and we don’t run advertising.
      </p>
    </Prose>
  );
}
