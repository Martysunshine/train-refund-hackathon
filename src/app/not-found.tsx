import Link from "next/link";
import { ContentPage } from "@/components/site/ContentPage";
import { getCopy } from "@/lib/i18n/server";

export default async function NotFound() {
  const { chrome } = await getCopy();
  return (
    <ContentPage>
      <h1>{chrome.notFound.title}</h1>
      <p>{chrome.notFound.body}</p>
      <p>
        <Link href="/">{chrome.notFound.back}</Link>
      </p>
    </ContentPage>
  );
}
