// Product details for the shop's detail view, from samabila.com (checked Dec 4, 2026).
//
// about: a short version of the store's own description (not new claims).
// uses: what the store suggests it for.
// ingredients: the exact ingredient statement from the store's product listing.
// diet: why each diet badge applies to this product, from its ingredients (shown in the detail view).
// allergens: as the store states it. facility: where it's made, as the store states it.
// reviews: the store's review average and count (the reviews themselves are in reviews.js).
// photos: the store's own product photos on Shopify's image server. They load on the live site;
//   pages that can't reach other sites (like the Claude preview) just leave the strip out.

const CDN = "https://cdn.shopify.com/s/files/1/0625/5938/7836/";
export const STORE = "https://www.samabila.com";

export const DETAILS = {
  korean: {
    handle: "korean-instant-ramen-seasoning",
    about: "Inspired by the bold flavors of traditional Korean ramen: rich, beefy and savory, with a little heat.",
    uses: ["Noodles", "Seafood", "Poultry", "Tofu", "Rice", "Veggies", "Budae jjigae", "Jjamppong", "Kimchi fried rice"],
    ingredients: "Beef Flavor (Tapioca Maltodextrin, Salt, Dehydrated Vegetables [Celery, Onion, Spinach, Carrot, Garlic], Yeast Extract, Sunflower Oil, Spices), Gluten-Free Soy Sauce Powder (Soy Beans, Maltodextrin, Salt), Salt, Fermented Soybean Powder (Modified Tapioca Starch, Soybeans, Salt, Rice), Spices, Vegetable Extract Powder, Nutritional Yeast, Disodium Guanylate, Disodium Inosinate, Sugar, Mushroom Extract Powder, Garlic, Onion, Molasses, Silicon Dioxide (2% or less to prevent caking).",
    allergens: "Soy",
    reviews: { average: 4.52, count: 21 },
    photos: ["files/01_d9300001-1dd4-4654-8adc-6c5c07ba7a17.jpg?v=1746480536", "files/Ecommerce_0525-6.png?v=1784755996",
             "files/My_project-6_2_d326aea5-ee19-4467-8d88-8a99aa3bf6ec.jpg?v=1746569155", "files/Ecommerce_0525-10_2.jpg?v=1746569155",
             "files/Ecommerce_0525-13_2.jpg?v=1746569155"],
    diet: {"vegan": "No meat, fish, egg or dairy. The beef flavor is made with vegetables, yeast extract and spices.", "gluten-free": "Seasoned with gluten-free soy sauce powder. Regular soy sauce is brewed with wheat."},
  },
  chicken: {
    handle: "chicken-instant-ramen-seasoning",
    about: "Chicken with a touch of curry, with the taste of classic instant ramen. Our best-selling seasoning.",
    uses: ["Noodles", "Seafood", "Poultry", "Tofu", "Rice", "Veggies"],
    ingredients: "Gluten-Free Soy Sauce Powder (Soy Beans, Maltodextrin, Salt), Salt, Chicken Flavor (Maltodextrin, Salt, Natural Flavor, Torula Yeast, Dehydrated Vegetables [Onion, Celery, Spinach, Carrot, Garlic], Yeast Extract, Potato Flour, Sunflower Oil, Spices, Xanthan Gum, Turmeric Extract), Fermented Soybean Powder (Modified Tapioca Starch, Soybeans, Salt, Rice), Vegetable Extract Powder, Nutritional Yeast, Spices, Garlic, Onion, Disodium Guanylate, Disodium Inosinate, Sugar, Mushroom Extract Powder, Molasses, Silicon Dioxide (2% or less to prevent caking).",
    allergens: "Soy",
    reviews: { average: 4.92, count: 13 },
    photos: ["files/01.jpg?v=1746480445", "files/Ecommerce_0525-1.png?v=1786836788", "files/Ecommerce_0525-5_2.jpg?v=1746569110",
             "files/My_project-7_2_066dd55c-6fff-44ea-8e15-d061b1730af5.jpg?v=1746569110", "files/Ecommerce_0525-4_2.jpg?v=1746569102"],
    diet: {"vegan": "No meat, fish, egg or dairy. The chicken flavor is made with vegetables, yeast and spices.", "gluten-free": "Seasoned with gluten-free soy sauce powder. Regular soy sauce is brewed with wheat."},
  },
  lite: {
    handle: "chicken-lite-instant-ramen-seasoning-35-less-sodium",
    about: "A lighter take on our chicken seasoning, with ginger and a hint of garlic. 35% less sodium, and no added salt, sugar or MSG.",
    uses: ["Noodles", "Soups", "Rice", "Veggies"],
    ingredients: "Chicken Flavor (Maltodextrin, Salt, Natural Flavor, Torula Yeast, Dehydrated Vegetables [Onion, Celery, Spinach, Carrot, Garlic], Yeast Extract, Potato Flour, Sunflower Oil, Spices, Xanthan Gum, Turmeric Extract), Gluten-Free Soy Sauce Powder (Soybeans, Maltodextrin, Salt), Vegetable Extract Powder, Salt, Disodium Guanylate, Disodium Inosinate, Nutritional Yeast, Garlic, Spices, Mushroom Extract Powder, Fermented Soybean Powder (Modified Tapioca Starch, Soybeans, Salt, Rice), Silicon Dioxide (2% or less to prevent caking).",
    allergens: "Soy",
    reviews: { average: 5.0, count: 13 },
    photos: ["files/01_ba27db7d-7f61-4c8d-b497-1a5c4f1315f0.jpg?v=1746480499", "files/Ecommerce_0525-4_1.png?v=1786837182",
             "files/My_project-5_2_d61ef0b3-dad3-4721-bc19-e614eb429dd6.jpg?v=1746569048", "files/Ecommerce_0525-8_2.jpg?v=1746569048",
             "files/Ecommerce_0525-16_2.jpg?v=1746569048"],
    diet: {"vegan": "No meat, fish, egg or dairy. The chicken flavor is made with vegetables, yeast and spices.", "gluten-free": "Seasoned with gluten-free soy sauce powder. Regular soy sauce is brewed with wheat."},
  },
  pho: {
    handle: "viet-beef-phở-powder",
    about: "A quick way to a plant-based, gluten-free pho bowl, with rich beef-style umami.",
    uses: ["Pho", "Noodle soups", "Quick ramen"],
    ingredients: "Beef Flavor (Tapioca Maltodextrin, Salt, Dehydrated Vegetables [Celery, Onion, Spinach, Carrot, Garlic], Yeast Extract, Sunflower Oil, Spices), Salt, Gluten-Free Soy Sauce Powder (Soy Beans, Maltodextrin, Salt), Vegetable Extract Powder, Fermented Soybean Powder (Modified Tapioca Starch, Soybeans, Salt, Rice), Spices, Nutritional Yeast, Disodium Guanylate, Disodium Inosinate, Sugar, Onion, Garlic, Mushroom Extract Powder, Molasses, Silicon Dioxide (2% or less to prevent caking).",
    allergens: "Soy",
    reviews: { average: 5.0, count: 8 },
    photos: ["files/PHO_Main_0525.jpg?v=1746527828", "files/Ecommerce_0525-5.png?v=1786837003",
             "files/My_project-4_2_34a6eb55-238a-4195-b563-674a5b8e8220.jpg?v=1746569006", "files/Ecommerce_0525-9_2.jpg?v=1746569006",
             "files/Ecommerce_0525-12_2.jpg?v=1746569006"],
    diet: {"vegan": "No meat, fish, egg or dairy. The beef flavor is made with vegetables, yeast extract and spices.", "gluten-free": "Seasoned with gluten-free soy sauce powder. Regular soy sauce is brewed with wheat."},
  },
  multigrain: {
    handle: "samabila-multigrain-ramen",
    about: "Air-dried noodles made from brown rice, buckwheat and millet. No frying, additives or preservatives needed.",
    uses: ["Any SAMABILA seasoning", "Soups", "Stir-fries"],
    ingredients: "Brown Rice, Buckwheat, Millet, Water, Tapioca Starch.",
    allergens: null,
    facility: "A 100% wheat-free facility.",
    reviews: { average: 4.6, count: 5 },
    photos: ["files/web-83-JacquelineC_r1_1x1_01E_4585.jpg?v=1746317809", "files/Ecommerce_0525-5.jpg?v=1747089650",
             "files/New_Multigrain_Slides-3.jpg?v=1750802231", "files/03_brighter.jpg?v=1750802231", "files/Ecommerce_0525-24.jpg?v=1750802231"],
    diet: {"vegan": "Just brown rice, buckwheat, millet, water and tapioca starch.", "gluten-free": "No wheat (buckwheat isn't wheat, despite the name), and made in a 100% wheat-free facility."},
  },
  stickers: {
    handle: "samabila-sticker-pack-no-1",
    about: "A limited-edition SAMABILA sticker pack.",
    uses: [],
    ingredients: null,
    allergens: null,
    reviews: null,
    photos: ["products/stickerpacknew-01_a3d99e74-5f22-48dc-8bba-2f27f356cf9a.jpg?v=1669361127"],
  },
};
export const photoURL = p => CDN + p;
export const productURL = id => `${STORE}/products/${DETAILS[id].handle}`;
