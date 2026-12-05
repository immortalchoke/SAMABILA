// Product details for the shop's detail view, from samabila.com (checked Dec 4, 2026).
//
// about: a short version of the store's own description (not new claims).
// uses: what the store suggests it for.
// ingredients: the exact ingredient statement, or null where it still needs copying from the store's
//   product page (the detail view then links to that page rather than show a partial list).
// allergens: as the store states it. facility: where it's made, as the store states it.
// reviews: how many reviews the product page shows (they live on samabila.com).
// photos: the store's own product photos on Shopify's image server. They load on the live site;
//   pages that can't reach other sites (like the Claude preview) just leave the strip out.

const CDN = "https://cdn.shopify.com/s/files/1/0625/5938/7836/";
export const STORE = "https://www.samabila.com";

export const DETAILS = {
  korean: {
    handle: "korean-instant-ramen-seasoning",
    about: "Inspired by the bold flavors of traditional Korean ramen: rich, beefy and savory, with a little heat.",
    uses: ["Noodles", "Seafood", "Poultry", "Tofu", "Rice", "Veggies", "Budae jjigae", "Jjamppong", "Kimchi fried rice"],
    ingredients: null,
    allergens: "Soy",
    reviews: 21,
    photos: ["files/01_d9300001-1dd4-4654-8adc-6c5c07ba7a17.jpg?v=1746480536", "files/Ecommerce_0525-6.png?v=1784755996",
             "files/My_project-6_2_d326aea5-ee19-4467-8d88-8a99aa3bf6ec.jpg?v=1746569155", "files/Ecommerce_0525-10_2.jpg?v=1746569155",
             "files/Ecommerce_0525-13_2.jpg?v=1746569155"],
  },
  chicken: {
    handle: "chicken-instant-ramen-seasoning",
    about: "Chicken with a touch of curry, with the taste of classic instant ramen. Our best-selling seasoning.",
    uses: ["Noodles", "Seafood", "Poultry", "Tofu", "Rice", "Veggies"],
    ingredients: null,
    allergens: "Soy",
    reviews: 13,
    photos: ["files/01.jpg?v=1746480445", "files/Ecommerce_0525-1.png?v=1786836788", "files/Ecommerce_0525-5_2.jpg?v=1746569110",
             "files/My_project-7_2_066dd55c-6fff-44ea-8e15-d061b1730af5.jpg?v=1746569110", "files/Ecommerce_0525-4_2.jpg?v=1746569102"],
  },
  lite: {
    handle: "chicken-lite-instant-ramen-seasoning-35-less-sodium",
    about: "A lighter take on our chicken seasoning, with ginger and a hint of garlic. 35% less sodium, and no added salt, sugar or MSG.",
    uses: ["Noodles", "Soups", "Rice", "Veggies"],
    ingredients: null,
    allergens: "Soy",
    reviews: 13,
    photos: ["files/01_ba27db7d-7f61-4c8d-b497-1a5c4f1315f0.jpg?v=1746480499", "files/Ecommerce_0525-4_1.png?v=1786837182",
             "files/My_project-5_2_d61ef0b3-dad3-4721-bc19-e614eb429dd6.jpg?v=1746569048", "files/Ecommerce_0525-8_2.jpg?v=1746569048",
             "files/Ecommerce_0525-16_2.jpg?v=1746569048"],
  },
  pho: {
    handle: "viet-beef-phở-powder",
    about: "A quick way to a plant-based, gluten-free pho bowl, with rich beef-style umami.",
    uses: ["Pho", "Noodle soups", "Quick ramen"],
    ingredients: null,
    allergens: "Soy",
    reviews: 8,
    photos: ["files/PHO_Main_0525.jpg?v=1746527828", "files/Ecommerce_0525-5.png?v=1786837003",
             "files/My_project-4_2_34a6eb55-238a-4195-b563-674a5b8e8220.jpg?v=1746569006", "files/Ecommerce_0525-9_2.jpg?v=1746569006",
             "files/Ecommerce_0525-12_2.jpg?v=1746569006"],
  },
  multigrain: {
    handle: "samabila-multigrain-ramen",
    about: "Air-dried noodles made from brown rice, buckwheat and millet. No frying, additives or preservatives needed.",
    uses: ["Any SAMABILA seasoning", "Soups", "Stir-fries"],
    ingredients: "Brown Rice, Buckwheat, Millet, Water, Tapioca Starch.",
    allergens: null,
    facility: "A 100% wheat-free facility.",
    reviews: 5,
    photos: ["files/web-83-JacquelineC_r1_1x1_01E_4585.jpg?v=1746317809", "files/Ecommerce_0525-5.jpg?v=1747089650",
             "files/New_Multigrain_Slides-3.jpg?v=1750802231", "files/03_brighter.jpg?v=1750802231", "files/Ecommerce_0525-24.jpg?v=1750802231"],
  },
  stickers: {
    handle: "samabila-sticker-pack-no-1",
    about: "A limited-edition SAMABILA sticker pack.",
    uses: [],
    ingredients: null,
    allergens: null,
    reviews: 0,
    photos: ["products/stickerpacknew-01_a3d99e74-5f22-48dc-8bba-2f27f356cf9a.jpg?v=1669361127"],
  },
};
export const photoURL = p => CDN + p;
export const productURL = id => `${STORE}/products/${DETAILS[id].handle}`;
