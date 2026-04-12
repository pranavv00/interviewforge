import { MetadataRoute } from 'next';
import { getAllContent } from '@/lib/content';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://interviewforge.com';

  const sections = ['dsa', 'languages', 'system-design', 'roadmaps'];
  const routes = sections.map((section) => ({
    url: `${baseUrl}/${section}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));

  const allContent = sections.flatMap((section) => {
    const items = getAllContent(section);
    const flat: any[] = [];
    
    const flatten = (nodes: any[]) => {
      nodes.forEach(node => {
        flat.push({
          url: `${baseUrl}/${node.path.replace(/\.md$/, '')}`,
          lastModified: new Date(),
          changeFrequency: 'monthly' as const,
          priority: 0.6,
        });
        if (node.children) flatten(node.children);
      });
    };
    
    flatten(items);
    return flat;
  });

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    ...routes,
    ...allContent,
  ];
}
