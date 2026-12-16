// The Bounty of Satoshi art book: the pages shown in the page-turning viewer, in reading order.
// Each entry is a source page number (page-NN.jpg in public/bounty1004/pages/). To add or remove a page, edit this list only
// (and keep the matching image in public/bounty1004/pages/). All 79 pages are included (TJ, Dec 16 2026).
export const BOUNTY_PAGES = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
  21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40,
  41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60,
  61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79,
];
export const BOUNTY_PAGE_DIR = 'bounty1004/pages/';
export const bountyPageFile = n => BOUNTY_PAGE_DIR + 'page-' + String(n).padStart(2, '0') + '.jpg';
