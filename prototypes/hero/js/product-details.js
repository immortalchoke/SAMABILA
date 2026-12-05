// Product details for the shop's detail view, from samabila.com (checked Dec 4, 2026).
//
// about: a short version of the store's own description (not new claims).
// uses: what the store suggests it for.
// ingredients: the exact ingredient statement from the store's product listing.
// diet: why each diet badge applies to this product, from its ingredients (shown in the detail view).
// allergens: as the store states it. facility: where it's made, as the store states it.
// reviews: the store's review average and count, and its 5 latest reviews (Judge.me on samabila.com),
//   copied word for word Dec 4, 2026, with reviewers' last names shortened to an initial. A snapshot:
//   to refresh it, copy again, or connect the live Judge.me feed later.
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
    reviews: {"average": 4.52, "count": 21, "latest": [{"stars": 5, "name": "Alicea O.", "date": "2026-11-24", "title": "Happy I found this!", "text": "Happy I found this and ordered!"}, {"stars": 5, "name": "Camille Y.", "date": "2026-11-17", "title": "Excellent!", "text": "This vegan beef broth powder has a little heat and a great and versatile flavor. Hold your breath when you open the bag or you’ll inhale some spice! Its uses go way beyond ramen seasoning. I use this and the vegan chicken broth powder as a secret ingredient for any soup, alfredo cashew cream sauce, seitan, baked tofu, seasoned potatoes, and just about any savory dish that needs a flavor boost."}, {"stars": 5, "name": "Lane G.", "date": "2026-07-13", "title": "Love this stuff", "text": "Love this stuff. I’ve tried multiple varieties of ramen seasoning, and this is the one I keep coming back to."}, {"stars": 4, "name": "Jane P.", "date": "2026-07-02", "title": "Ichiban", "text": "Tastes almost exactly like japanese instant ramen (from my memory). It's great--a little spicy but not overwhelming. I discovered I had a gluten sensitivity very late in life, so it's a relief to find foods like this that remind me of my gluten-filled past."}, {"stars": 5, "name": "Evan K.", "date": "2026-06-30", "title": "Amazing to have a gluten-free ramen seasoning substitute", "text": "Amazing to have a gluten-free ramen seasoning substitute."}]},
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
    reviews: {"average": 4.92, "count": 13, "latest": [{"stars": 5, "name": "Alyssa", "date": "2026-07-12", "title": "Amazing", "text": "To me it tastes exactly like the instant ramen packets with gluten in them. So yummy!!"}, {"stars": 5, "name": "Shaina T.", "date": "2026-06-10", "title": "We’re hooked", "text": "We’re hooked. No notes"}, {"stars": 5, "name": "Anonymous", "date": "2026-06-05", "title": "Great", "text": "Great product!"}, {"stars": 5, "name": "Donna S.", "date": "2026-05-18", "title": "Best Ramen seasoning and only seasoning my daughter will use", "text": "Best Ramen seasoning and only seasoning my daughter will use. She is unable to eat regular Ramen and seasoning due to food allergies so this is amazing."}, {"stars": 5, "name": "April P.", "date": "2026-05-15", "title": "So yummy!", "text": "So yummy! My celiac child can finally have the same lunch as his non-celiac sibling and is thrilled, but also it's just really good."}]},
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
    reviews: {"average": 5.0, "count": 13, "latest": [{"stars": 5, "name": "Max R.", "date": "2026-12-04", "title": "Tastes great", "text": "Tastes great, arrived quickly"}, {"stars": 5, "name": "Breezy", "date": "2026-09-10", "title": "Tasty!", "text": "Tasty! Ramen seasoning is perfect! Fantastic seasoning with lower sodium. I got it for my husband and he uses it nearly every day."}, {"stars": 5, "name": "C.G.", "date": "2026-01-03", "title": "", "text": "The taste and quality are so much better than the store bought stuff that comes in the ramen packets. The sodium is lower in this, which I like because my son can enjoy his ramen and it will not effect his sodium level and he enjoys every bite!"}, {"stars": 5, "name": "James B.", "date": "2025-11-24", "title": "I’m 79 and only just started eating Top Ramen", "text": "I’m 79 and only just started eating Top Ramen. Friends (in the know) told me about Samabila (chicken flavor) so I ditch the TR seasoning and sub in the Samabila…perfection"}, {"stars": 5, "name": "Jessica O.", "date": "2025-10-05", "title": "Very nice seasoning", "text": "Very nice seasoning. I'm so happy to have found a GF and Vegan seasoning. Now I can eat comfort food without worry!"}]},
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
    reviews: {"average": 5.0, "count": 8, "latest": [{"stars": 5, "name": "Breezy", "date": "2026-09-15", "title": "Fantastic!", "text": "Fantastic! This powder is super tasty and a great addition to use when making quick Ramen. Smells and tastes like a wonderful Pho"}, {"stars": 5, "name": "Alfredo", "date": "2026-07-25", "title": "", "text": "Great flavor"}, {"stars": 5, "name": "Renee", "date": "2025-08-16", "title": "So amazing", "text": "Delicious, love being able to control the intensity of flavor. Made it for my parents and my mom couldn’t stop raving about it."}, {"stars": 5, "name": "Thad K.", "date": "2025-03-14", "title": "Excellent", "text": "Delicious and nutritious! Plus speedy delivery! Thank you!!"}, {"stars": 5, "name": "Jeanne F.", "date": "2025-03-04", "title": "Great taste and convenient", "text": "Great authentic taste for a quick pho noodle bowl, without the hours of the cooking. Will order again"}]},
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
    reviews: {"average": 4.6, "count": 5, "latest": [{"stars": 5, "name": "Breezy", "date": "2026-09-07", "title": "Excellent noodles", "text": "Excellent noodles. They are a little prone to sticking together but very tasty. Just break them up a little while you are cooking them"}, {"stars": 5, "name": "Nicole T.", "date": "2026-08-28", "title": "The best!", "text": "Delicious and don't leave a cloud of dissolved starch in the pot like many other gf noodles. 13/10!"}, {"stars": 3, "name": "Jane P.", "date": "2026-07-11", "title": "Noodles plump up", "text": "The little pack of noodles expands into a good amount when cooked! They taste good and have a nice, chewy texture. I haven't been successful in keeping the noodles from breaking apart quite a bit, though. I may need to experiment a little more with using more water or soaking before cooking."}, {"stars": 5, "name": "tj", "date": "2026-02-27", "title": "I cried after my first bite", "text": "This ramen is amazing! I fully believe that ramen is all about the crinkle and Samabila definitely has the crinkle. I've tried other products, but when the cooking is over, it's either a flat noodle or like a little, barely there ripple wave, so I was skeptical but willing to try this brand. Now, not only am I glad I purchased these, Samabila is my go-to for ramen."}, {"stars": 5, "name": "Bethany", "date": "2025-09-04", "title": "These ramen noodles are the best gluten free ramen noodles I've ever had! 10/10", "text": "These ramen noodles are the best gluten free ramen noodles I've ever had! 10/10. Will buy again!"}]},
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
