import Script from "next/script";
import { HeroTrain } from "@/components/brand/HeroTrain";
import { CalculatorForm } from "@/components/calculator/CalculatorForm";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { SITE } from "@/config/site";
import { clientFeatures, getFeatures } from "@/lib/config/env";
import { getCopy } from "@/lib/i18n/server";
import { OFFICIAL_LINKS } from "@/lib/routes/official-links";

// Feature flags come from runtime environment variables.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { faq, form, hero, how, result } = await getCopy();
  const serverFeatures = getFeatures();
  const features = clientFeatures(serverFeatures);

  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className="hero" aria-labelledby="hero-title" data-hero-area>
          <div className="wrap hero-inner">
            <div className="hero-copy">
              <p className="eyebrow">{hero.eyebrow}</p>
              <h1 id="hero-title" className="hero-title">
                {hero.headline}
              </h1>
              <p className="hero-lede">{hero.lede}</p>
              <p className="hero-actions">
                <a className="btn btn-primary btn-large" href="#rechner">
                  {hero.cta}
                </a>
              </p>
              <ul className="hero-trust">
                {hero.trust.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
            <HeroTrain>
              <figure className="hero-example" aria-label={hero.example.ariaLabel}>
                <div className="example-ticket" aria-hidden="true">
                  <div className="example-ticket-head">
                    <span className="example-ticket-brand">{SITE.name}</span>
                    <span className="tag">{hero.example.tag}</span>
                  </div>
                  <div className="example-ticket-body">
                    <span className="example-ticket-label">{hero.example.label}</span>
                    <span className="example-ticket-amount">{hero.example.amount}</span>
                    <span className="chip">{hero.example.chip}</span>
                    <span className="example-ticket-route">
                      <span>{hero.example.from}</span>
                      <span className="example-ticket-line" />
                      <span>{hero.example.to}</span>
                    </span>
                  </div>
                  <div className="example-ticket-foot">{hero.example.foot}</div>
                </div>
                <figcaption className="hero-example-note">{hero.example.note}</figcaption>
              </figure>
            </HeroTrain>
          </div>
        </section>

        <div className="wrap">
          <section id="rechner" className="card calc-card" aria-labelledby="calc-title" tabIndex={-1}>
            <h2 id="calc-title" className="calc-title">
              {form.title}
            </h2>
            <CalculatorForm features={features} />
          </section>

          <section id="so-funktionierts" className="how" aria-labelledby="how-title">
            <h2 id="how-title">{how.title}</h2>
            <ol className="how-steps">
              {how.steps.map((s) => (
                <li key={s.title} className="how-step">
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </li>
              ))}
            </ol>
          </section>

          <section id="fragen" className="faq" aria-labelledby="faq-title">
            <h2 id="faq-title">{faq.title}</h2>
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
          </section>
        </div>
      </main>
      <SiteFooter showLookupAttribution={features.delayLookup} />
      {serverFeatures.indexable ? (
        <Script
          id="cloudflare-home-analytics"
          type="module"
          src="https://static.cloudflareinsights.com/beacon.min.js"
          strategy="afterInteractive"
          data-cf-beacon={JSON.stringify({ token: "00bf705845a144288e1aac965d950499", spa: false })}
        />
      ) : null}
    </>
  );
}
