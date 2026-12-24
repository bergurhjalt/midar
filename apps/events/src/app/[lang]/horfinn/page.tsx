import type { Metadata } from "next";
import { Link } from "@/components/lang";
import { Container, buttonClass } from "@/components/ui";
import { toLang } from "@/lib/i18n";
import { say } from "@/lib/say";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: say(lang, "Þessi staður er ekki lengur á listanum", "This place is no longer listed"),
    robots: { index: false, follow: false },
  };
}

/** Layout page for URLs the proxy answers with 410. The proxy sets the status; this page is the body. */
export default async function GonePage({ params }: Props) {
  const lang = toLang((await params).lang);
  return (
    <Container className="py-16">
      <p className="eyebrow text-ink-2">410</p>
      <h1 className="plakat mt-2 text-[40px] leading-[42px] sm:text-[56px] sm:leading-[56px]">{say(lang, "Þessi staður er ekki lengur á listanum", "This place is no longer listed")}</h1>
      <p className="mt-4 max-w-[65ch] text-[17px] leading-[26px] text-ink-2">
        {say(lang, "Þessi staður er utan Íslands og er ekki lengur á listanum.", "This place is outside Iceland and is no longer listed.")}
      </p>
      <p className="mt-6">
        <Link href="/" className={buttonClass("secondary", "md")}>
          {say(lang, "Fara á forsíðu", "Go to the front page")}
        </Link>
      </p>
    </Container>
  );
}
