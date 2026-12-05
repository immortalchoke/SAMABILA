// Recipes for the recipes page.
//
// DRAFTS: samabila.com has no written recipes yet (its recipes page is four videos), so these were
// written for this concept from SAMABILA's own suggested uses (the store copy and the packaging) and
// customers' reviews. The broth ratio is the packaging's tip: 1 Tbsp seasoning to 1¾ cups boiling
// water. Every recipe is vegan and, with the ingredients as listed, gluten-free. Replace them with
// SAMABILA's own recipes and photos before launch.
//
// Each recipe: id, title, blurb, products (SAMABILA products it uses: korean, chicken, lite, pho,
// multigrain), type (Noodles, Soups, Rice, Sides & snacks), minutes, serves, ingredients as
// [amount, item] pairs, and steps. In steps, an amount in {braces} scales with the servings like the
// ingredients do. photo: an image path (leave out to show the placeholder).

export const RECIPES = [
  {
    id: "korean-ramen", title: "Korean Ramen", type: "Noodles", minutes: 15, serves: 1,
    blurb: "The classic bowl: spicy, beefy broth with chewy noodles, tofu and kimchi.",
    products: ["korean", "multigrain"],
    ingredients: [
      ["1 Tbsp", "SAMABILA Korean seasoning"], ["1¾ cups", "water"], ["1 block", "SAMABILA Multigrain ramen"],
      ["3 oz", "firm tofu, sliced"], ["1 handful", "baby bok choy, halved"], ["¼ cup", "vegan kimchi"],
      ["1", "scallion, sliced"], ["", "toasted sesame seeds"],
    ],
    steps: [
      "Bring the water to a boil in a small pot.",
      "Add the noodles and the bok choy. Cook 4 to 5 minutes, loosening the noodles with chopsticks as they soften.",
      "Turn off the heat and stir in the seasoning. Taste and add more if you like it stronger.",
      "Pour into a bowl and top with the tofu, kimchi, scallion and sesame seeds.",
    ],
  },
  {
    id: "chicken-ramen", title: "Chicken Ramen", type: "Noodles", minutes: 15, serves: 1,
    blurb: "Golden, savory, a little curry: the instant ramen you grew up on, made vegan.",
    products: ["chicken", "multigrain"],
    ingredients: [
      ["1 Tbsp", "SAMABILA Chicken seasoning"], ["1¾ cups", "water"], ["1 block", "SAMABILA Multigrain ramen"],
      ["½ cup", "mushrooms, sliced"], ["¼ cup", "corn kernels"], ["1", "scallion, sliced"], ["1 sheet", "nori, cut in strips"],
    ],
    steps: [
      "Bring the water to a boil with the mushrooms.",
      "Add the noodles and cook 4 to 5 minutes, adding the corn for the last minute.",
      "Turn off the heat and stir in the seasoning.",
      "Serve topped with scallion and nori.",
    ],
  },
  {
    id: "beef-pho", title: "Beef-Style Pho", type: "Soups", minutes: 20, serves: 2,
    blurb: "A fragrant pho bowl in minutes, without simmering broth for hours.",
    products: ["pho"],
    ingredients: [
      ["2 Tbsp", "SAMABILA Pho seasoning"], ["3½ cups", "water"], ["6 oz", "dried rice noodles"], ["6 oz", "firm tofu, thinly sliced"],
      ["1 cup", "bean sprouts"], ["1 handful", "Thai basil and cilantro"], ["1", "lime, in wedges"], ["1", "jalapeño, thinly sliced"],
    ],
    steps: [
      "Soak or cook the rice noodles as the package says, then drain and divide between two bowls.",
      "Bring the water to a boil, turn off the heat and stir in the seasoning.",
      "Lay the tofu over the noodles and pour the hot broth on top.",
      "Serve with the sprouts, herbs, lime and jalapeño on the side to add at the table.",
    ],
  },
  {
    id: "hainanese-rice", title: "Hainanese-Style Rice with Tofu", type: "Rice", minutes: 35, serves: 2,
    blurb: "Rice cooked in ginger-garlic broth, with golden tofu and a punchy scallion sauce.",
    products: ["lite"],
    ingredients: [
      ["1 cup", "jasmine rice, rinsed"], ["1¼ cups", "water"], ["1 Tbsp", "SAMABILA Chicken Lite seasoning"],
      ["1 inch", "ginger, grated (divided)"], ["2 cloves", "garlic, minced"], ["8 oz", "extra-firm tofu, sliced"],
      ["3 Tbsp", "neutral oil (divided)"], ["3", "scallions, finely chopped"], ["½", "cucumber, sliced"],
    ],
    steps: [
      "Warm {1 Tbsp} oil in a pot and cook the garlic and half the ginger for 1 minute.",
      "Add the rice, water and seasoning. Bring to a boil, cover, and cook on low for 15 minutes. Rest 10 minutes, covered.",
      "Meanwhile, sear the tofu in {1 Tbsp} oil until golden on both sides.",
      "For the sauce, heat the last {1 Tbsp} oil until shimmering and pour it over the scallions and the rest of the ginger.",
      "Serve the rice with the tofu, cucumber and scallion sauce.",
    ],
  },
  {
    id: "kimchi-fried-rice", title: "Kimchi Fried Rice", type: "Rice", minutes: 15, serves: 2,
    blurb: "Leftover rice, kimchi and a spoon of seasoning. Dinner in fifteen minutes.",
    products: ["korean"],
    ingredients: [
      ["2 cups", "cooked rice, day-old"], ["1 cup", "vegan kimchi, chopped"], ["2 tsp", "SAMABILA Korean seasoning"],
      ["1 Tbsp", "neutral oil"], ["½", "onion, diced"], ["1 tsp", "toasted sesame oil"], ["2", "scallions, sliced"], ["", "toasted sesame seeds"],
    ],
    steps: [
      "Heat the oil in a large pan over medium-high heat and cook the onion until soft, about 3 minutes.",
      "Add the kimchi and cook 2 minutes more.",
      "Add the rice and the seasoning. Stir-fry until the rice is hot and a little crisp, 4 to 5 minutes.",
      "Finish with the sesame oil, scallions and sesame seeds.",
    ],
  },
  {
    id: "budae-jjigae", title: "Vegan Budae Jjigae", type: "Soups", minutes: 25, serves: 3,
    blurb: "Korean “army stew”: a bubbling pot of everything good, with noodles on top.",
    products: ["korean", "multigrain"],
    ingredients: [
      ["2 Tbsp", "SAMABILA Korean seasoning"], ["3½ cups", "water"], ["1 cup", "vegan kimchi"], ["7 oz", "firm tofu, sliced"],
      ["1 cup", "mushrooms"], ["½ cup", "baked beans"], ["1 cup", "rice cakes (tteok)"], ["1 block", "SAMABILA Multigrain ramen"],
      ["2", "scallions, cut in lengths"], ["1 tsp", "gochugaru (Korean chili flakes), optional"],
    ],
    steps: [
      "Arrange the kimchi, tofu, mushrooms, beans and rice cakes in a wide, shallow pot.",
      "Stir the seasoning (and gochugaru, if using) into the water and pour it over.",
      "Bring to a boil, then simmer 8 minutes.",
      "Add the noodles and scallions on top and cook until the noodles are tender, about 4 minutes. Serve from the pot.",
    ],
  },
  {
    id: "jjamppong", title: "Spicy Mushroom Jjamppong", type: "Noodles", minutes: 25, serves: 2,
    blurb: "A smoky, chili-red noodle soup with cabbage, zucchini and meaty mushrooms.",
    products: ["korean", "multigrain"],
    ingredients: [
      ["2 Tbsp", "SAMABILA Korean seasoning"], ["3½ cups", "water"], ["2 blocks", "SAMABILA Multigrain ramen"],
      ["1 Tbsp", "neutral oil"], ["2 cloves", "garlic, minced"], ["1 Tbsp", "gochugaru (Korean chili flakes)"],
      ["2 cups", "oyster mushrooms, torn"], ["1 cup", "cabbage, sliced"], ["½", "zucchini, in strips"],
    ],
    steps: [
      "Heat the oil in a pot over medium heat. Add the garlic and gochugaru and stir for 30 seconds, until fragrant.",
      "Add the mushrooms, cabbage and zucchini and stir-fry 3 minutes.",
      "Add the water and seasoning and simmer 5 minutes.",
      "Cook the noodles in the soup for 4 to 5 minutes, then divide between two bowls.",
    ],
  },
  {
    id: "sipping-broth", title: "Quick Sipping Broth", type: "Soups", minutes: 2, serves: 1,
    blurb: "A warm mug of savory broth, ready as soon as the kettle boils.",
    products: ["korean", "chicken", "lite", "pho"],
    ingredients: [
      ["1 Tbsp", "any SAMABILA seasoning"], ["1¾ cups", "boiling water"], ["", "sliced scallion or a squeeze of lemon, optional"],
    ],
    steps: [
      "Stir the seasoning into the boiling water until it dissolves.",
      "Taste and adjust: more seasoning for a richer broth, more water for a lighter one.",
      "Top with scallion or lemon, if you like, and sip.",
    ],
  },
  {
    id: "roasted-potatoes", title: "Crispy Seasoned Potatoes", type: "Sides & snacks", minutes: 40, serves: 4,
    blurb: "Roast potatoes with a savory, golden crust. A spoonful of seasoning does it all.",
    products: ["chicken"],
    ingredients: [
      ["2 lb", "small potatoes, halved"], ["3 Tbsp", "olive oil"], ["1½ Tbsp", "SAMABILA Chicken seasoning"], ["", "chopped parsley, to finish"],
    ],
    steps: [
      "Heat the oven to 425°F (220°C).",
      "Toss the potatoes with the oil and seasoning and spread them cut side down on a baking sheet.",
      "Roast 30 to 35 minutes, until golden and crisp underneath.",
      "Sprinkle with parsley and serve.",
    ],
  },
  {
    id: "popcorn", title: "Savory Ramen Popcorn", type: "Sides & snacks", minutes: 10, serves: 2,
    blurb: "Movie night, ramen style. Lighter on salt with Chicken Lite.",
    products: ["lite"],
    ingredients: [
      ["⅓ cup", "popcorn kernels"], ["2 Tbsp", "neutral oil"], ["2 Tbsp", "vegan butter, melted"], ["2 tsp", "SAMABILA Chicken Lite seasoning"],
    ],
    steps: [
      "Heat the oil with three kernels in a large covered pot over medium-high heat. When they pop, add the rest.",
      "Shake the pot now and then until the popping slows to a few seconds apart. Take it off the heat.",
      "Drizzle with the melted butter, sprinkle with the seasoning, and toss.",
    ],
  },
];
