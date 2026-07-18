import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { Prose } from "@/components/layout/Prose";

export const metadata: Metadata = {
  title: "About",
  description: `What ${siteConfig.name} is and the principles behind it.`,
};

export default function AboutPage() {
  return (
    <Prose title={`About ${siteConfig.name}`}>
      <p>
        {siteConfig.name} is a trust-first way to read the news: clear, factual summaries with the
        original sources attached to every story, and no clickbait. It is built to be read by
        anyone — reading never requires an account.
      </p>

      <h2>How a story is built</h2>
      <p>
        Each story aggregates original reporting from outside outlets. We don’t republish their
        articles; instead a story is composed of short, source-attributed parts — key facts, a
        timeline, updates, and multiple perspectives — with links back to the original reporting so
        you can always read it for yourself.
      </p>

      <h2>Where AI is used, and where it isn’t</h2>
      <p>
        AI does exactly two narrow jobs here: it drafts a grounded summary from the specific sources
        attached to a story, and — only when no source image exists — it produces a clearly labeled
        illustration. It never writes opinions, predictions, or analysis, and every summary records
        which model produced it and a fingerprint of the exact material it was based on.
      </p>

      <h2>Multiple perspectives</h2>
      <p>
        Where a story is contested, we present how different parties describe it — government,
        official statements, industry, experts, international voices, and news organizations — each
        stated in its own framing and linked to a source, so you can weigh them yourself.
      </p>

      <h2>Found a problem?</h2>
      <p>
        Every story has a “Report an issue” button. If a fact looks wrong, a link is broken, or the
        framing feels off, tell us — reports go straight to our editors, no account needed.
      </p>
    </Prose>
  );
}
