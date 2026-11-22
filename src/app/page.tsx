import { HeroTrain } from "@/components/brand/HeroTrain";
import { ClaimFlow } from "@/components/flow/ClaimFlow";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { clientFeatures, getFeatures } from "@/lib/config/env";
import { getCopy } from "@/lib/i18n/server";
import { OFFICIAL_LINKS } from "@/lib/routes/official-links";

// Feature flags come from runtime environment variables.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { faq, hero, how, result, start } = await getCopy();
  const features = clientFeatures(getFeatures());

  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className="hero" aria-labelledby="hero-title" data-hero-area>
          <div className="wrap hero-inner">
            <div className="hero-copy">
              <h1 id="hero-title" className="hero-title">
                {hero.headline.map((line, i) => (
                  <span key={line} className="hero-title-line">
                    {i > 0 ? " " : null}
                    {line}
                  </span>
                ))}
              </h1>
              <p className="hero-lede">{hero.lede}</p>
              <p className="hero-actions">
                <a className="btn btn-primary btn-large" href="#rechner">
                  {hero.cta}
                </a>
              </p>
            </div>
            <HeroTrain />
          </div>
        </section>

        <section id="rechner" className="start-section" aria-labelledby="calc-title" tabIndex={-1}>
          <div className="wrap start-inner">
            <header className="start-head">
              <h2 id="calc-title" className="section-title">
                {start.title}
              </h2>
              <p className="start-intro">{start.intro}</p>
            </header>
            <ClaimFlow features={features} />
          </div>
        </section>

        <section id="so-funktionierts" className="how" aria-labelledby="how-title">
          <div className="wrap">
            <h2 id="how-title" className="section-title">
              {how.title}
            </h2>
            <div className="how-track">
              <svg className="how-rails" aria-hidden="true" focusable="false" preserveAspectRatio="none" viewBox="0 0 1056 14">
                <line x1="0" y1="7" x2="1056" y2="7" stroke="#D9D9D5" strokeWidth="14" strokeDasharray="3 9" />
                <line x1="0" y1="3" x2="1056" y2="3" stroke="#A9A9A4" strokeWidth="1.5" />
                <line x1="0" y1="11" x2="1056" y2="11" stroke="#A9A9A4" strokeWidth="1.5" />
              </svg>
              <ol className="how-steps">
                {how.steps.map((s, i) => (
                  <li key={s.title} className="how-step">
                    <span className="how-sign" aria-hidden="true">
                      {i + 1}
                    </span>
                    <h3>{s.title}</h3>
                    <p>{s.body}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section id="fragen" className="faq" aria-labelledby="faq-title">
          <div className="wrap">
            <h2 id="faq-title" className="section-title">
              {faq.title}
            </h2>
            <div className="faq-list">
              {faq.items.map((item) => (
                <details key={item.q} className="faq-item">
                  <summary>{item.q}</summary>
                  <p>
                    {item.a}
                    {item.privacy && features.delayLookup ? ` ${faq.lookupNote}` : ""}
                  </p>
                </details>
              ))}
            </div>
            <p className="faq-more">
              <ExternalLink href={OFFICIAL_LINKS.dbRules} className="text-link">
                {result.otherRightsLink}
              </ExternalLink>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter showLookupAttribution={features.delayLookup} />
    </>
  );
}
