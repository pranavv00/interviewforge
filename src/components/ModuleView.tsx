import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Clock3, MessagesSquare, ScanSearch, Zap } from "lucide-react";
import TopicTutor from "@/components/ai/TopicTutor";
import ApproachCheck from "@/components/ai/ApproachCheck";
import { Badge, ButtonLink, CardLink, Kbd } from "@/components/ui";
import { cn, readingTime } from "@/lib/utils";
import { getHeadings } from "./content/markdown";
import Outline from "./content/Outline";
import type { Topic } from "./content/topics";
import TopicActions from "./content/TopicActions";
import MarkdownRenderer from "./MarkdownRenderer";

function Neighbor({ topic, next = false }: { topic: Topic; next?: boolean }) {
  const Arrow = next ? ArrowRight : ArrowLeft;
  return (
    <CardLink href={topic.href} rel={next ? "next" : "prev"} aria-keyshortcuts={next ? "j ]" : "k ["}
      className={cn("min-w-0 rounded-lg p-4", next && "text-right sm:col-start-2")}>
      <span className={cn("mb-2 flex items-center gap-2 text-[13px] text-fg-muted", next && "flex-row-reverse")}>
        <Arrow className="size-3.5" aria-hidden />{next ? "Next" : "Previous"}
        <Kbd className="hidden lg:inline-flex">{next ? "J" : "K"}</Kbd>
      </span>
      <span className="block text-[15px] leading-snug font-medium [overflow-wrap:anywhere]">{topic.title}</span>
    </CardLink>
  );
}

interface ModuleViewProps {
  topic: Topic;
  section: string;
  breadcrumbs: ReactNode;
  markdown: string;
  previous?: Topic;
  next?: Topic;
}

export default function ModuleView({ topic, section, breadcrumbs, markdown, previous, next }: ModuleViewProps) {
  const { path, title, href, description, difficulty } = topic;
  const headings = getHeadings(markdown, title);
  const content = <MarkdownRenderer content={markdown} path={path} pageTitle={title} />;
  return (
    <div className="grid min-w-0 grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_264px] 2xl:gap-14">
      <article className="mx-auto w-full max-w-[68ch] min-w-0">
        <header className="mb-8 border-b border-line pb-7">
          {breadcrumbs}
          <h1 className="text-3xl leading-[1.13] font-semibold tracking-[-0.03em] text-balance [overflow-wrap:anywhere] sm:text-[2.6rem]">{title}</h1>
          {description && <p className="mt-4 text-[15px] leading-relaxed text-fg-muted sm:text-base">{description}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-fg-muted">
            <span className="flex items-center gap-1.5"><Clock3 aria-hidden className="size-3.5" />{topic.minutes ?? readingTime(markdown)} min read</span>
            <span className="border-l border-line-strong pl-4">{section}</span>
            {difficulty && <Badge className="capitalize">{difficulty}</Badge>}
          </div>
        </header>
        <Outline headings={headings} mobile />
        {path.startsWith("dsa/") ? <ApproachCheck key={path} topicPath={path}>{content}</ApproachCheck> : content}
        <footer className="mt-12 space-y-8 border-t border-line pt-7">
          <TopicActions path={path} title={title} href={href} previous={previous?.href} next={next?.href} />
          <section>
            <h2 className="mb-3 text-base font-semibold tracking-[-0.02em]">Practice this</h2>
            <div className="flex flex-wrap gap-2">
              <ButtonLink variant="secondary" size="sm" href="/patterns"><ScanSearch className="size-4" aria-hidden />Pattern trainer</ButtonLink>
              <ButtonLink variant="secondary" size="sm" href="/arena"><Zap className="size-4" aria-hidden />Arena</ButtonLink>
              <ButtonLink variant="secondary" size="sm" href="/mock"><MessagesSquare className="size-4" aria-hidden />Mock interview</ButtonLink>
            </div>
          </section>
          {(previous || next) && (
            <nav aria-label="Adjacent topics" className="grid gap-3 sm:grid-cols-2">
              {previous && <Neighbor topic={previous} />}
              {next && <Neighbor topic={next} next />}
            </nav>
          )}
        </footer>
      </article>
      <aside className="mx-auto w-full max-w-[68ch] min-w-0 self-start xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto xl:overscroll-contain xl:pr-1">
        <Outline headings={headings} />
        <TopicTutor topicPath={path} title={title} content={markdown} />
      </aside>
    </div>
  );
}
