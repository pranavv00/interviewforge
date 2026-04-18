import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Sparkles } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

export default function MarkdownRenderer({ content }: MarkdownRendererProps) {
  // Simple heuristic: Add an ad after the 2nd H2 if it exists, or after the 3rd paragraph
  const contentWithAds = content; // In a real scenario, we might split the content here

  return (
    <div className="prose animate-slide-up [animation-delay:400ms]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1({ children, ...props }: any) {
            return (
              <div className="mb-16">
                <h1 {...props}>{children}</h1>
              </div>
            );
          },
          h2({ children, ...props }: any) {
            const text = String(children);
            const id = text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
            return (
              <div className="mt-12 sm:mt-20 first:mt-0">
                <h2 id={id} className="text-2xl sm:text-3xl lg:text-4xl" {...props}>{children}</h2>
                {/* Optional Internal Ad Slot */}
              </div>
            );
          },
          h3({ children, ...props }: any) {
            return <h3 className="flex items-center gap-3" {...props}>
              <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              {children}
            </h3>;
          },
          a({ node, href, children, ...props }: any) {
            const isYouTube = href?.includes('youtube.com/watch') || href?.includes('youtu.be/');
            if (isYouTube) {
              const videoId = href.includes('v=')
                ? href.split('v=')[1]?.split('&')[0]
                : href.split('/').pop();

              return (
                <div className="my-8 sm:my-12 aspect-video rounded-[20px] sm:rounded-[32px] overflow-hidden border border-white/5 shadow-premium group relative">
                  <div className="absolute inset-0 bg-blue-500/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                  <iframe
                    src={`https://www.youtube.com/embed/${videoId}`}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              );
            }
            return <a href={href} target="_blank" rel="noopener noreferrer" {...props}>{children}</a>;
          },
          code({ node, inline, className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || '');
            return !inline && match ? (
              <div className="my-8 sm:my-10 rounded-[20px] sm:rounded-[28px] overflow-hidden border border-white/8 shadow-premium bg-[#080808] group mx-[-1rem] sm:mx-0">
                <div className="bg-white/[0.03] px-5 sm:px-6 py-2.5 sm:py-3 text-[9px] sm:text-[10px] font-black font-mono text-neutral-500 border-b border-white/5 flex justify-between items-center tracking-widest uppercase">
                  <span className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                    {match[1]} Standard
                  </span>
                  <div className="flex gap-1.5 opacity-30 group-hover:opacity-100 transition-opacity">
                    <div className="w-2 h-2 rounded-full bg-neutral-800" />
                    <div className="w-2 h-2 rounded-full bg-neutral-800" />
                    <div className="w-2 h-2 rounded-full bg-neutral-800" />
                  </div>
                </div>
                <SyntaxHighlighter
                  style={vscDarkPlus}
                  language={match[1]}
                  PreTag="div"
                  customStyle={{
                    margin: 0,
                    padding: '1.25rem 1rem',
                    sm: { padding: '2rem' },
                    background: 'transparent',
                    fontSize: '13px',
                    sm: { fontSize: '14px' },
                    lineHeight: '1.7'
                  }}
                  {...props}
                >
                  {String(children).replace(/\n$/, '')}
                </SyntaxHighlighter>
              </div>
            ) : (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
          table({ children }: any) {
            return (
              <div className="table-wrapper">
                <table>{children}</table>
              </div>
            );
          },
          blockquote({ children }: any) {
            return (
              <div className="my-8 sm:my-12 px-4 lg:px-0">
                <blockquote className="p-6 sm:p-8 rounded-[24px] sm:rounded-[32px] bg-white/[0.02] border border-blue-500/10 italic text-neutral-400 text-base sm:text-lg relative overflow-hidden group">
                  <div className="absolute top-0 left-0 w-1 h-full bg-blue-500/20" />
                  <Sparkles className="absolute top-4 right-4 w-5 h-5 sm:w-6 sm:h-6 text-blue-500/10 group-hover:text-blue-500/30 transition-colors" />
                  {children}
                </blockquote>
              </div>
            );
          }
        }}
      >
        {contentWithAds}
      </ReactMarkdown>

    </div>
  );
}
