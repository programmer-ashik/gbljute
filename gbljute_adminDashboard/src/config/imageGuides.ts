/**
 * Upload guidance shown next to every image upload in the admin panel.
 * Each entry describes how the storefront, flip-book or PDF actually displays
 * that image, so editors can prepare files that look sharp and are not cropped badly.
 * Site standard: product and content images are 4:5 portrait.
 */
export type ImageGuide = {
  /** Shape to prepare, e.g. "4:5 portrait". */
  ratio: string;
  /** Recommended pixel size. */
  size: string;
  /** Where it appears and what to keep in mind. */
  tip: string;
};

export const UPLOAD_FILE_NOTE = 'JPG, PNG, WebP or AVIF, up to 8 MB.';

export const IMAGE_GUIDES = {
  product: {
    ratio: '4:5 portrait',
    size: '1600 × 2000 px (at least 1000 × 1250 px)',
    tip: 'Shown in 4:5 product cards and galleries. Centre the product with some space around it on a plain, light background; other shapes are trimmed at the edges.',
  },
  category: {
    ratio: '4:5 portrait',
    size: '1600 × 2000 px',
    tip: 'Shown on category cards, menus and catalogue pages. Keep the products in the middle: some views trim the top and bottom.',
  },
  heroBanner: {
    ratio: '16:9 landscape',
    size: '2400 × 1350 px',
    tip: 'Fills the whole first screen on laptops, desktops and landscape tablets. The headline sits on the left over a dark shade. Phones only show the middle quarter of this image unless you also add a mobile / portrait image.',
  },
  heroMobileImage: {
    ratio: '9:16 portrait (2:3 also works)',
    size: '1080 × 1920 px',
    tip: 'Fills the whole first screen on phones and upright tablets instead of the landscape image. The headline and buttons sit over the lower part, so keep the subject in the upper-middle. Leave empty to use the landscape image.',
  },
  railDesktop: {
    ratio: 'Wide banner, about 4:1',
    size: '2400 × 600 px',
    tip: 'Shown on screens 640 px and wider in a full-width band 260 px tall. Tablets trim the left and right sides, so keep text and key details in the middle half.',
  },
  railMobile: {
    ratio: '3:2 landscape',
    size: '1200 × 800 px',
    tip: 'Shown on phones (under 640 px wide) instead of the desktop image. Leave empty to use the desktop image, whose sides will be heavily trimmed on phones.',
  },
  blogCover: {
    ratio: '4:5 portrait',
    size: '1600 × 2000 px',
    tip: 'Shown in 4:5 cards on the home page and blog. Keep the subject in the centre.',
  },
  certificate: {
    ratio: '4:5 portrait',
    size: '1600 × 2000 px',
    tip: 'The whole certificate is shown inside a 4:5 frame (never cropped). Use a straight, well-lit scan and crop away the desk or background.',
  },
  partnerLogo: {
    ratio: 'About 3:1 landscape',
    size: '900 × 300 px',
    tip: 'Use a transparent PNG or WebP. Let the logo fill the image with little empty margin; it is shown up to 128 px tall.',
  },
  siteLogo: {
    ratio: 'About 4:1 landscape',
    size: '800 × 200 px',
    tip: 'Use a transparent PNG or WebP of a dark, single-colour logo. The header shows it about 24 px tall and turns it white on a dark background, so avoid thin details.',
  },
  quotationLogo: {
    ratio: 'About 3:1 landscape',
    size: '900 × 300 px',
    tip: 'Use a transparent PNG. Printed at the top of every quotation PDF.',
  },
  templatePreview: {
    ratio: '1:1 square',
    size: '1200 × 1200 px',
    tip: 'Shown as a square tile in the product customizer’s template picker.',
  },
  templateDesignFile: {
    ratio: 'Any',
    size: 'At least 3000 px on the longest side',
    tip: 'Use a transparent PNG for logos and prints so the design sits cleanly on the product mockup.',
  },
  bookPageBackground: {
    ratio: 'A4 portrait (about 1:1.41)',
    size: '1768 × 2500 px',
    tip: 'Printed faded behind the content of every book and PDF page. A soft texture or calm photo works best.',
  },
  bookScreenBackground: {
    ratio: '16:9 landscape',
    size: '1920 × 1080 px',
    tip: 'Fills the screen behind the flip-book on the website only. Keep it calm and low-contrast so the book stands out.',
  },
  bookPageImage: {
    ratio: '4:5 portrait',
    size: '2000 × 2500 px',
    tip: 'Fills a large area of an A4 book and PDF page and may be trimmed at the edges. Keep the subject in the centre. Uploads are resized to fit 2000 × 2500 px.',
  },
  bookContactBanner: {
    ratio: '4:5 portrait',
    size: '2000 × 2500 px',
    tip: 'Shown on the last (contact) page of the book and PDF; when contact text is filled in it takes the top third of the page, so keep the subject in the centre.',
  },
  bookLogo: {
    ratio: 'Wide logo, about 4:1 landscape',
    size: '800 × 200 px',
    tip: 'Shown small at the top left of every product page in the book and PDF, in place of the brand name. Use a PNG with a transparent background and little empty space around the logo.',
  },
  pdfPhoto: {
    ratio: 'Same shape you pick in "Photo shape" (4:5 recommended)',
    size: '1600 × 2000 px for 4:5',
    tip: 'Main photo on the PDF cover or thank-you page. A lifestyle photo works best. Keep the subject in the centre; the edges may be trimmed.',
  },
  pdfBackground: {
    ratio: 'A4 portrait (about 1:1.41)',
    size: '2000 × 2500 px or larger',
    tip: 'Fills the whole page behind the text, under a colour layer you control with "Colour layer strength". Choose a calm photo so text stays readable.',
  },
  pdfLogo: {
    ratio: 'Wide logo, transparent background',
    size: 'About 600 × 150 px, PNG or WebP',
    tip: 'Shown about 7 mm tall in the PDF header or on the cover. Upload a light version for the dark cover and back page.',
  },
} satisfies Record<string, ImageGuide>;

export type ImageGuideKey = keyof typeof IMAGE_GUIDES;
