// Preprints that ORCID does not list yet, newest first. Edit by hand, and
// delete an entry once the published version shows up in publications.json.
import type { Publication } from "./publications";

const arxiv = (id: string) => ({ doi: "", url: `https://arxiv.org/abs/${id}`, type: "preprint", journal: `arXiv:${id}` });

export const preprints: (Publication & { note?: string })[] = [
  {
    ...arxiv("2611.14968"),
    title: "Nitride crystalline barrier epitaxial SIS Josephson junctions by MBE",
    year: 2026,
    note: "Under review. M. Verma, A. Ithepalli and A. R. Rajapurohita contributed equally.",
    authors: [
      "Manas Verma", "Anand Ithepalli", "Amit Rohan Rajapurohita", "Eegene Clara Chung", "David A. Garcia-Wetten",
      "Naomi Pieczulewski", "Danqing Wang", "John G. Wright", "Archit Shah", "Jimy Encomendero", "Rishabh Singh",
      "Chandrashekar Savant", "Hangwang Yang", "Anthony Hyatt", "Jaehong Choi", "Thomas Varghese", "Kushagra Aggarwal",
      "Paul B. Welander", "Apurva Mehta", "David Schuster", "Valla Fatemi", "Gregory D. Fuchs", "Michael C. Hamilton",
      "Hong X. Tang", "David A. Muller", "Huili Grace Xing", "Debdeep Jena",
    ],
  },
  {
    ...arxiv("2607.15230"),
    title: "High-Q superconducting microwave resonators using MBE titanium nitride",
    year: 2026,
    authors: [
      "Anand Ithepalli", "Haoran Lu", "Eegene Clara Chung", "Xiangqin Wang", "Amit Rohan Rajapurohita", "Keun-Yeol Park",
      "Celesta S. Chang", "Peter McMahon", "Huili Grace Xing", "David Muller", "Valla Fatemi", "Debdeep Jena",
    ],
  },
  {
    ...arxiv("2512.02154"),
    title: "Accurate prediction of macroscopic transport from microscopic imaging via critical fractals at the Mott transition",
    year: 2025,
    authors: [
      "P.-Y. Chen", "A. R. Rajapurohita", "M. Alzate Banguero", "S. Basak", "F. Simmons", "P. Salev", "L. Aigouy",
      "Ivan K. Schuller", "A. Zimmers", "E. W. Carlson",
    ],
  },
];
