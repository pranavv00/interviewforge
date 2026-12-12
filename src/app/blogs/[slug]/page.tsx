import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { ButtonLink, Container, PageHeader } from "@/components/ui";
import { formatBlogDate, getAllBlogs, getBlogBySlug } from "@/lib/blogs";
import { SITE_URL } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getAllBlogs().map(({ slug }) => ({ slug }));
}

async function article(params: Props["params"]) {
  const { slug } = await params;
  const blog = getBlogBySlug(slug);
  if (!blog) notFound();
  const url = `${SITE_URL}/blogs/${slug}`;
  return { ...blog, url };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { meta, url } = await article(params);
  const { title, excerpt: description, date, author, category } = meta;
  return {
    title,
    description,
    authors: [{ name: author }],
    alternates: { canonical: url },
    openGraph: {
      type: "article", title, description, url, siteName: "Interview Forge",
      publishedTime: date, authors: [author], section: category,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function BlogArticle({ params }: Props) {
  const { meta, content, url } = await article(params);
  const { title, excerpt, date, author, category, readTime } = meta;
  const publisher = { "@type": "Organization", name: "Interview Forge", url: SITE_URL };
  const schema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description: excerpt,
    mainEntityOfPage: url,
    url,
    datePublished: date,
    articleSection: category,
    image: new URL(meta.image || "/opengraph-image", SITE_URL).href,
    author: author === publisher.name ? publisher : { "@type": "Person", name: author },
    publisher,
  };

  return (
    <Container className="pt-8 sm:pt-12">
      <article className="mx-auto max-w-[68ch]">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
        <ButtonLink href="/blogs" size="sm" variant="ghost" className="-ml-3 mb-5">
          <ArrowLeft aria-hidden className="size-4" /> All articles
        </ButtonLink>
        <PageHeader eyebrow={category} title={title} description={excerpt} className="pb-5" />
        <div className="mb-8 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-line pb-6 text-sm text-fg-muted">
          <span className="font-medium text-fg">{author}</span>
          <time dateTime={date}>{formatBlogDate(date)}</time>
          <span className="font-mono text-xs">{readTime}</span>
        </div>
        <MarkdownRenderer content={content} path={`blogs/${meta.slug}.md`} />
      </article>
    </Container>
  );
}
