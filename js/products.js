/* ===== Yuki Colours: everything you are likely to edit is in this file ===== */

const SHOP = {
  name: "Yuki Colours",
  whatsapp: "918688660050", // country code + number, digits only

  // Pack size and price in rupees, for every colour that has no "packs" of its own below.
  // To sell more sizes, add them here, e.g. { "200g": 10, "1kg": 45 }.
  packs: { "200g": 10 },
  minOrder: 99, // rupees, for no delivery charges up to 2 km. Below it, the cart says charges may apply (also written in index.html)
  pricesAreSamples: false, // true shows "Sample prices" notes on the site
};

// The colour menu. "hex" is the shade measured from each product photo.
// Give a colour its own size and price with "packs", as White has.
// To add a colour: put a photo in images/colours, a powder close-up in
// images/texture (same file name), and add a line here.
const COLOURS = [
  { code: "YC-01", slug: "white",        name: "White",        hex: "#CAC1B8", family: "neutral", packs: { "500g": 20 } },
  { code: "YC-02", slug: "lemon-yellow", name: "Lemon Yellow", hex: "#CCB302", family: "yellow" },
  { code: "YC-03", slug: "orange-red",   name: "Orange Red",   hex: "#DF452A", family: "yellow" },
  { code: "YC-04", slug: "rani-pink",    name: "Rani Pink",    hex: "#CC2362", family: "pink" },
  { code: "YC-05", slug: "crimson-pink", name: "Crimson Pink", hex: "#B73764", family: "pink" },
  { code: "YC-06", slug: "magenta",      name: "Magenta",      hex: "#C63AAF", family: "pink" },
  { code: "YC-07", slug: "violet",       name: "Violet",       hex: "#7D46A6", family: "blue" },
  { code: "YC-08", slug: "royal-blue",   name: "Royal Blue",   hex: "#3753AC", family: "blue" },
  { code: "YC-09", slug: "azure-blue",   name: "Azure Blue",   hex: "#016FBD", family: "blue" },
  { code: "YC-10", slug: "peacock-blue", name: "Peacock Blue", hex: "#048FAA", family: "blue" },
  { code: "YC-11", slug: "sea-green",    name: "Sea Green",    hex: "#02A796", family: "green" },
  { code: "YC-12", slug: "leaf-green",   name: "Leaf Green",   hex: "#2A8956", family: "green" },
  { code: "YC-13", slug: "parrot-green", name: "Parrot Green", hex: "#70C165", family: "green" },
  { code: "YC-14", slug: "maroon",       name: "Maroon",       hex: "#593336", family: "pink" },
  { code: "YC-15", slug: "black",        name: "Black",        hex: "#3D3D3D", family: "neutral" },
  { code: "YC-16", slug: "lime-green",   name: "Lime Green",   hex: "#A4C244", family: "green" },
];

const FAMILIES = {
  all: "All colours",
  pink: "Pinks and maroon",
  yellow: "Yellow and orange",
  green: "Greens",
  blue: "Blues and violet",
  neutral: "White and black",
};

// Ready-made combinations. "rings" colours the rangoli from the outside in (8 rings).
const SETS = [
  { name: "Sankranti brights", note: "Loud and cheerful, for a big front-yard muggu.",
    rings: ["rani-pink", "white", "parrot-green", "lemon-yellow", "orange-red", "white", "rani-pink", "lemon-yellow"] },
  { name: "Diwali glow", note: "Warm shades that sit well beside diyas.",
    rings: ["orange-red", "maroon", "lemon-yellow", "magenta", "white", "maroon", "lemon-yellow", "orange-red"] },
  { name: "Peacock", note: "Blues and greens, with violet for the feather eyes.",
    rings: ["peacock-blue", "royal-blue", "sea-green", "leaf-green", "violet", "royal-blue", "sea-green", "violet"] },
  { name: "Lotus", note: "Pink petals on leaf green, finished in white.",
    rings: ["leaf-green", "white", "crimson-pink", "rani-pink", "white", "leaf-green", "magenta", "white"] },
];
