import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InnerPageBanner } from "@/components/layout/inner-page-banner";
import { Container } from "@/components/ui/container";
import { getSitePolicy, sitePolicies } from "@/lib/site-policies";
import { publicMetadata } from "@/lib/public-metadata";

type Props = { params: Promise<{ policy: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return sitePolicies.map(({ slug }) => ({ policy: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const policy = getSitePolicy((await params).policy);
  if (!policy) notFound();
  return policy.text
    ? publicMetadata(policy.href, policy.title, `Read the Reenusri ${policy.title.toLowerCase()}.`)
    : { title: policy.title, robots: { index: false, follow: false } };
}

export default async function PolicyPage({ params }: Props) {
  const policy = getSitePolicy((await params).policy);
  if (!policy) notFound();
  return <>
    <InnerPageBanner breadcrumbs={[{ label: "Home", href: "/" }, { label: policy.title }]} title={policy.title} />
    <Container className="space-y-5 py-10 text-base leading-7 text-text [overflow-wrap:anywhere] sm:py-14" width="narrow">
      {policy.text ? policy.text.split(/\r?\n[\t ]*\r?\n/).map((paragraph, index) =>
        <p className="whitespace-pre-line" key={index}>{paragraph}</p>
      ) : <p>This policy is awaiting publication.</p>}
    </Container>
  </>;
}
