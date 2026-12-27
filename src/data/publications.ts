import data from "./publications.json";

export interface Publication {
  title: string;
  year: number | null;
  type: string;
  doi: string;
  url: string;
  journal?: string;
  volume?: string;
  article?: string;
  authors?: string[];
}

export const publications = data.items as Publication[];

// Titles arrive from ORCID with markup such as VO<sub>2</sub>. Escape
// everything, then let only these harmless tags back through.
export function titleHtml(title: string): string {
  return title
    .replace(/&(?!(?:amp|lt|gt|quot|#\d+);)/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/&lt;(\/?)(sub|sup|i|em)&gt;/g, "<$1$2>");
}
