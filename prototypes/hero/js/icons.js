// Icons for the recipes page, drawn inline so they take the text color.
// "feather": from the Feather icon set Billy provided. "kitchen": drawn for SAMABILA to match it
// (24px grid, 2px stroke, round ends, no fill); also saved as files in icons/kitchen/ for a designer
// to replace later.
const P = {
  "check": "<path d=\"M20 6L9 17L4 12\"/>",
  "chevron": "<path d=\"M6 9.5l6 6 6-6\"/>",
  "ginger": "<path d=\"M3 16c0-2 1.5-3.2 3.3-3.2.3-2.6 1.6-4.3 3.3-4.3s2.6 1.6 2.6 3.4c.9-.6 1.7-2.9 1.7-4.6C13.9 5.6 15 4 16.8 4S20 5.7 19.5 8c-.4 1.8-1.6 3-1.6 4.4 1.8.4 3.1 1.6 3.1 3.4 0 2.4-2.1 3.9-4.6 3.9H7.2C4.8 19.7 3 18.3 3 16z\"/><path d=\"M8.6 11.7c.7.5 1.6.5 2.2 0M15.4 7.8c.7.5 1.6.5 2.2 0M10.5 16c.9.6 2 .6 2.9 0\"/>",
  "printer": "<path d=\"M6 9V2H18V9\"/> <path d=\"M6 18H4C3.46957 18 2.96086 17.7893 2.58579 17.4142C2.21071 17.0391 2 16.5304 2 16V11C2 10.4696 2.21071 9.96086 2.58579 9.58579C2.96086 9.21071 3.46957 9 4 9H20C20.5304 9 21.0391 9.21071 21.4142 9.58579C21.7893 9.96086 22 10.4696 22 11V16C22 16.5304 21.7893 17.0391 21.4142 17.4142C21.0391 17.7893 20.5304 18 20 18H18\"/> <path d=\"M6 14H18V22H6V14Z\"/>",
  "share": "<path d=\"M4 12V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V12\"/> <path d=\"M16 6L12 2L8 6\"/> <path d=\"M12 2V15\"/>",
  "minus": "<path d=\"M5 12H19\"/>",
  "plus": "<path d=\"M12 5V19\"/> <path d=\"M5 12H19\"/>",
  "clock": "<path d=\"M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z\"/> <path d=\"M12 6V12L16 14\"/>",
  "users": "<path d=\"M17 21V19C17 17.9391 16.5786 16.9217 15.8284 16.1716C15.0783 15.4214 14.0609 15 13 15H5C3.93913 15 2.92172 15.4214 2.17157 16.1716C1.42143 16.9217 1 17.9391 1 19V21\"/> <path d=\"M13 7C13 9.20914 11.2091 11 9 11C6.79086 11 5 9.20914 5 7C5 4.79086 6.79086 3 9 3C11.2091 3 13 4.79086 13 7Z\"/> <path d=\"M23 21V19C22.9993 18.1137 22.7044 17.2528 22.1614 16.5523C21.6184 15.8519 20.8581 15.3516 20 15.13\"/> <path d=\"M16 3.13C16.8604 3.35031 17.623 3.85071 18.1676 4.55232C18.7122 5.25392 19.0078 6.11683 19.0078 7.005C19.0078 7.89318 18.7122 8.75608 18.1676 9.45769C17.623 10.1593 16.8604 10.6597 16 10.88\"/>",
  "list": "<g clip-path=\"url(#clip0_120_3076)\"> <path d=\"M8 6H21\"/> <path d=\"M8 12H21\"/> <path d=\"M8 18H21\"/> </g> <defs> <clipPath id=\"clip0_120_3076\"> <rect width=\"24\" height=\"24\" fill=\"white\"/> </clipPath> </defs>",
  "search": "<g clip-path=\"url(#clip0_120_3306)\"> <path d=\"M17 9C17 13.4183 13.4183 17 9 17C4.58172 17 1 13.4183 1 9C1 4.58172 4.58172 1 9 1C13.4183 1 17 4.58172 17 9Z\"/> <path d=\"M19 19L14.65 14.65\"/> </g> <defs> <clipPath id=\"clip0_120_3306\"> <rect width=\"20\" height=\"20\" fill=\"white\"/> </clipPath> </defs>",
  "chevron-down": "<g clip-path=\"url(#clip0_120_2738)\"> <path d=\"M1 1L7 7L13 1\"/> </g> <defs> <clipPath id=\"clip0_120_2738\"> <rect width=\"14\" height=\"8\" fill=\"white\"/> </clipPath> </defs>",
  "x": "<path d=\"M18 6L6 18\"/> <path d=\"M6 6L18 18\"/>",
  "droplet": "<path d=\"M12 2.69L17.66 8.35C18.7794 9.46861 19.5418 10.8941 19.8509 12.4461C20.16 13.998 20.0019 15.6069 19.3965 17.069C18.7912 18.5311 17.7658 19.7808 16.4501 20.6601C15.1344 21.5394 13.5875 22.0087 12.005 22.0087C10.4225 22.0087 8.87561 21.5394 7.5599 20.6601C6.24419 19.7808 5.21882 18.5311 4.61347 17.069C4.00812 15.6069 3.85 13.998 4.15911 12.4461C4.46822 10.8941 5.23066 9.46861 6.35001 8.35L12 2.69Z\"/>",
  "tablespoon": "<ellipse cx=\"12\" cy=\"7\" rx=\"4.5\" ry=\"5\"/><path d=\"M12 12v10\"/>",
  "teaspoon": "<ellipse cx=\"12\" cy=\"9\" rx=\"3\" ry=\"3.5\"/><path d=\"M12 12.5V22\"/>",
  "measuring-cup": "<path d=\"M4 5h14v12a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V5z\"/><path d=\"M18 8h1a3 3 0 0 1 0 6h-1\"/><path d=\"M4 9h4M4 13h4\"/>",
  "weight": "<path d=\"M6.5 9h11L21 21H3L6.5 9z\"/><path d=\"M9 9V7.5a3 3 0 0 1 6 0V9\"/>",
  "ramen-block": "<rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"3\"/><path d=\"M6.5 9q1.38-1.5 2.75 0t2.75 0t2.75 0t2.75 0\"/><path d=\"M6.5 15q1.38-1.5 2.75 0t2.75 0t2.75 0t2.75 0\"/>",
  "seasoning-packet": "<path d=\"M5 3l1.75 1.5L8.5 3l1.75 1.5L12 3l1.75 1.5L15.5 3l1.75 1.5L19 3\"/><path d=\"M5 7h14v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7z\"/><path d=\"M9 12h6\"/>",
  "tofu": "<path d=\"M4 8l8-4 8 4v8l-8 4-8-4V8z\"/><path d=\"M4 8l8 4 8-4\"/><path d=\"M12 12v8\"/>",
  "leaf": "<path d=\"M20 4C11 4 4 8.5 4 16c0 1.4.3 2.7.9 3.9C6.2 19.3 7.6 19 9 19c7 0 11-6 11-15z\"/><path d=\"M4 20l9-9\"/>",
  "jar": "<path d=\"M8 2h8\"/><path d=\"M9 2v3.5C6.6 6.3 5 8.4 5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8c0-2.6-1.6-4.7-4-5.5V2\"/><path d=\"M5 13h14\"/>",
  "chili": "<path d=\"M16.5 7.5C16 14 11 19.5 3 20.5 7 22 15 21.5 18.5 14c1.3-2.8 1-5.4-.3-6.8\"/><path d=\"M16.5 7.5c1-.6 2-.6 2.7-.3\"/><path d=\"M17.5 7c0-2 .8-3.5 2.5-4\"/>",
  "mushroom": "<path d=\"M3 12a9 8 0 0 1 18 0H3z\"/><path d=\"M9 12v6a3 3 0 0 0 6 0v-6\"/>",
  "garlic": "<path d=\"M12 3c0 3.5-7 5.5-7 11.5a7 6.5 0 0 0 14 0C19 8.5 12 6.5 12 3z\"/><path d=\"M12 8.5c-1.8 2.5-2.5 6-1.5 12.4\"/><path d=\"M12 8.5c1.8 2.5 2.5 6 1.5 12.4\"/>",
  "bottle": "<path d=\"M10 2h4\"/><path d=\"M10.5 2v4L8 9.5V20a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V9.5L13.5 6V2\"/><path d=\"M8 13h8\"/>",
  "rice-bowl": "<path d=\"M3 12h18a9 8.5 0 0 1-18 0z\"/><path d=\"M6 12c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5\"/><path d=\"M9 9.5h.01M12 8.5h.01M15 9.5h.01\"/>",
  "noodle-bowl": "<path d=\"M3 12h18a9 8.5 0 0 1-18 0z\"/><path d=\"M8 12V9.5M11 12V8.5M14 12V9.5\"/><path d=\"M13 3l-4 6\"/><path d=\"M19 3l-6 6\"/>",
  "citrus": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"5.5\"/><path d=\"M12 6.5v11M7.2 9.25l9.6 5.5M7.2 14.75l9.6-5.5\"/>",
  "sprout": "<path d=\"M12 22V12\"/><path d=\"M12 12C12 8 9.5 5.5 5 5.5c0 4 3 6.5 7 6.5z\"/><path d=\"M12 14.5c0-3.5 2.5-6 6.5-6 0 3.5-2.5 6-6.5 6z\"/>",
  "potato": "<path d=\"M6.5 5.5c4-3.2 12.3-1.6 13.4 4.6 1 5.6-3.7 10.4-9 10.4C6.5 20.5 3 17.6 3 13.6c0-3.2 1.2-6.3 3.5-8.1z\"/><path d=\"M9.5 10h.01M14.5 12h.01M10.5 15.5h.01\"/>",
  "popcorn": "<path d=\"M5 10l2 11h10l2-11\"/><path d=\"M10 10l.5 11M14 10l-.5 11\"/><path d=\"M5 10a2.5 2.5 0 0 1 1.5-4.5 3 3 0 0 1 5.5-2 3 3 0 0 1 5.5 2A2.5 2.5 0 0 1 19 10\"/>",
  "butter": "<path d=\"M3 11l4-4h14v7l-4 4H3v-7z\"/><path d=\"M3 11h14v7\"/><path d=\"M17 11l4-4\"/>",
  "can": "<ellipse cx=\"12\" cy=\"5\" rx=\"7\" ry=\"2.5\"/><path d=\"M5 5v14c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V5\"/><path d=\"M5 9.5c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5\"/>",
  "seeds": "<ellipse cx=\"8\" cy=\"8\" rx=\"2\" ry=\"3.3\" transform=\"rotate(-35 8 8)\"/><ellipse cx=\"16\" cy=\"9.5\" rx=\"2\" ry=\"3.3\" transform=\"rotate(25 16 9.5)\"/><ellipse cx=\"11\" cy=\"16.5\" rx=\"2\" ry=\"3.3\" transform=\"rotate(70 11 16.5)\"/>",
  "corn": "<path d=\"M12 2c2.8 0 4 4 4 9.5S14.5 20 12 22c-2.5-2-4-5-4-10.5S9.2 2 12 2z\"/><path d=\"M8.3 8h7.4M8 12h8M8.6 16h6.8M12 2v20\"/>",
  "nori": "<rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"1.5\"/><path d=\"M4 9h16M4 15h16\"/>",
  "cucumber": "<path d=\"M5.5 18.5C3 16 4 11 8.5 6.5S18 3 18.5 5.5 20 13 15.5 17.5 8 21 5.5 18.5z\"/><path d=\"M9 12h.01M12 9h.01M12 14h.01M15 11h.01\"/>",
  "rice-cake": "<rect x=\"3\" y=\"7\" width=\"8\" height=\"10\" rx=\"4\"/><rect x=\"13\" y=\"7\" width=\"8\" height=\"10\" rx=\"4\"/>",
  "cabbage": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 3c-3 3-4 6-4 9s1 6 4 9\"/><path d=\"M12 3c3 3 4 6 4 9s-1 6-4 9\"/>",
  "onion": "<path d=\"M12 4c-1 2.5-7 4.5-7 10a7 6.5 0 0 0 14 0c0-5.5-6-7.5-7-10z\"/><path d=\"M12 2v2\"/><path d=\"M9 21.5l-1 1.5M12 21.5V23M15 21.5l1 1.5\"/><path d=\"M12 8c-2.5 2-3.5 4.5-3.5 7.5M12 8c2.5 2 3.5 4.5 3.5 7.5\"/>",
};
export const iconPaths = name => P[name];
export const icon = (name, cls = "ic") => P[name] ? `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>` : "";

// which icon goes with an ingredient: the first rule whose words appear in it (no match, no icon)
const ITEM = [
  [/samabila .*seasoning|any samabila seasoning/i, "seasoning-packet"], [/ramen/i, "ramen-block"], [/rice noodles/i, "noodle-bowl"],
  [/\boil\b/i, "bottle"], [/butter/i, "butter"], [/water/i, "droplet"], [/tofu/i, "tofu"], [/kimchi/i, "jar"],
  [/mushroom/i, "mushroom"], [/popcorn/i, "popcorn"], [/corn/i, "corn"], [/nori/i, "nori"], [/sprouts/i, "sprout"],
  [/lime|lemon/i, "citrus"], [/jalape|gochugaru|chili/i, "chili"], [/\brice\b(?! cakes)/i, "rice-bowl"], [/rice cakes/i, "rice-cake"],
  [/garlic/i, "garlic"], [/onion/i, "onion"], [/cucumber|zucchini/i, "cucumber"], [/beans/i, "can"], [/cabbage/i, "cabbage"],
  [/potato/i, "potato"], [/ginger/i, "ginger"], [/sesame seeds/i, "seeds"], [/scallion|bok choy|basil|cilantro|parsley|herbs/i, "leaf"],
];
const UNIT = [[/tbsp/i, "tablespoon"], [/tsp/i, "teaspoon"], [/cup/i, "measuring-cup"], [/\b(oz|lb)\b/i, "weight"]];
export const itemIcon = text => ITEM.find(([re]) => re.test(text))?.[1];
export const unitIcon = amount => UNIT.find(([re]) => re.test(amount))?.[1];
