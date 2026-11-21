import Link from "next/link";
import { ContentPage } from "@/components/site/ContentPage";

export default function NotFound() {
  return (
    <ContentPage>
      <h1>Seite nicht gefunden</h1>
      <p>Diese Seite gibt es nicht (mehr).</p>
      <p>
        <Link href="/">Zum Entschädigungsrechner</Link>
      </p>
    </ContentPage>
  );
}
