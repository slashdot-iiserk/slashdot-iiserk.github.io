import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';

/**
 * Loose, typed view of the frontmatter fields used across the site.
 * The index signature keeps unknown fields accessible while giving
 * every consumer a real type instead of `any`.
 */
export interface MarkdownFrontmatter {
  title?: string;
  name?: string;
  date?: string;
  excerpt?: string;
  description?: string;
  author?: string;
  authorEmail?: string;
  tags?: string[];
  coverImage?: string;
  image?: string;
  category?: string;
  category_label?: string;
  url?: string;
  artType?: string;
  artComponent?: string;
  blurColor?: string;
  status?: string;
  time?: string;
  schedule?: { date: string; time: string }[];
  resources?: Record<string, string>;
  gallery?: string[];
  committee?: string;
  tenure?: string;
  position?: string;
  bio?: string;
  isAlumni?: boolean;
  tech_stack?: string[];
  socials?: {
    github?: string;
    linkedin?: string;
    twitter?: string;
    portfolio?: string;
  };
  links?: {
    github?: string;
    demo?: string;
    youtube?: string;
    website?: string;
    contact?: string;
  };
  [key: string]: unknown;
}

export interface MarkdownData {
  slug: string;
  frontmatter: MarkdownFrontmatter;
  content: string;
}

export function getMarkdownFiles(folderName: string): MarkdownData[] {
  const targetDirectory = path.join(process.cwd(), folderName);
  
  if (!fs.existsSync(targetDirectory)) {
    return [];
  }

  const fileNames = fs.readdirSync(targetDirectory);
  const allMarkdownData = fileNames
    .filter((fileName) => fileName.endsWith('.md') || fileName.endsWith('.mdx'))
    .map((fileName) => {
      const slug = fileName.replace(/\.mdx?$/, '');
      const fullPath = path.join(targetDirectory, fileName);
      const fileContents = fs.readFileSync(fullPath, 'utf8');
      const matterResult = matter(fileContents);

      return {
        slug,
        frontmatter: matterResult.data as MarkdownFrontmatter,
        content: matterResult.content,
      };
    });

  return allMarkdownData.sort((a, b) => {
    if ((a.frontmatter?.date || '') < (b.frontmatter?.date || '')) {
      return 1;
    } else {
      return -1;
    }
  });
}

export function getMarkdownFileBySlug(folderName: string, slug: string): MarkdownData | null {
  const targetDirectory = path.join(process.cwd(), folderName);
  const fullPath = path.join(targetDirectory, `${slug}.md`);
  const fullPathMdx = path.join(targetDirectory, `${slug}.mdx`);
  
  let fileContents;
  try {
    if (fs.existsSync(fullPath)) {
      fileContents = fs.readFileSync(fullPath, 'utf8');
    } else if (fs.existsSync(fullPathMdx)) {
      fileContents = fs.readFileSync(fullPathMdx, 'utf8');
    } else {
      return null;
    }
  } catch {
    return null;
  }

  const matterResult = matter(fileContents);

  return {
    slug,
    frontmatter: matterResult.data as MarkdownFrontmatter,
    content: matterResult.content,
  };
}
