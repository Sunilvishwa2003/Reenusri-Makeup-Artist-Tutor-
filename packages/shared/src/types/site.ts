export type PublicPage = {
  href: `/${string}`;
  title: string;
  description: string;
};

export interface SitePhoto {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: string;
}
