'use strict';
/* Made by update-prices.js. Source: Department of Agriculture, Bantay Presyo, Region VII.
   price = middle price in Mandaue's public markets (nearby Metro Cebu markets when here is 0). lo and hi cover all Metro Cebu markets listed. */
const PRICE_DATA = {
 "asOf": "2026-12-28",
 "items": {
  "rice": {
   "name": "Rice, well-milled (local)",
   "unit": "kg",
   "price": 52,
   "lo": 48,
   "hi": 56,
   "here": 3
  },
  "ricep": {
   "name": "Rice, premium (local)",
   "unit": "kg",
   "price": 60,
   "lo": 58,
   "hi": 60,
   "here": 3
  },
  "ricei": {
   "name": "Rice, premium (imported)",
   "unit": "kg",
   "price": 55,
   "lo": 50,
   "hi": 57,
   "here": 3
  },
  "mong": {
   "name": "Monggo",
   "unit": "kg",
   "price": 100,
   "lo": 95,
   "hi": 100,
   "here": 3
  },
  "egg": {
   "name": "Egg, medium (56–60 g)",
   "unit": "pc",
   "price": 8,
   "lo": 7,
   "hi": 8.5,
   "here": 2
  },
  "eggs": {
   "name": "Egg, small (51–55 g)",
   "unit": "pc",
   "price": 6.75,
   "lo": 6.5,
   "hi": 8,
   "here": 2
  },
  "eggl": {
   "name": "Egg, large (61–65 g)",
   "unit": "pc",
   "price": 9,
   "lo": 8,
   "hi": 9,
   "here": 2
  },
  "chicken": {
   "name": "Whole chicken, dressed",
   "unit": "kg",
   "price": 200,
   "lo": 185,
   "hi": 210,
   "here": 2
  },
  "kasim": {
   "name": "Pork kasim",
   "unit": "kg",
   "price": 310,
   "lo": 280,
   "hi": 330,
   "here": 2
  },
  "liempo": {
   "name": "Pork liempo",
   "unit": "kg",
   "price": 325,
   "lo": 280,
   "hi": 340,
   "here": 2
  },
  "sayote": {
   "name": "Sayote",
   "unit": "kg",
   "price": 40,
   "lo": 30,
   "hi": 60,
   "here": 2
  },
  "cabbage": {
   "name": "Cabbage (rare ball)",
   "unit": "kg",
   "price": 110,
   "lo": 80,
   "hi": 140,
   "here": 2
  },
  "tomato": {
   "name": "Tomato",
   "unit": "kg",
   "price": 100,
   "lo": 40,
   "hi": 120,
   "here": 2
  },
  "squash": {
   "name": "Squash",
   "unit": "kg",
   "price": 37.5,
   "lo": 30,
   "hi": 50,
   "here": 2
  },
  "eggplant": {
   "name": "Eggplant",
   "unit": "kg",
   "price": 100,
   "lo": 65,
   "hi": 100,
   "here": 2
  },
  "sitaw": {
   "name": "String beans (sitaw)",
   "unit": "kg",
   "price": 75,
   "lo": 40,
   "hi": 140,
   "here": 2
  },
  "ampalaya": {
   "name": "Ampalaya",
   "unit": "kg",
   "price": 120,
   "lo": 100,
   "hi": 120,
   "here": 2
  },
  "pechay": {
   "name": "Pechay (native)",
   "unit": "kg",
   "price": 110,
   "lo": 50,
   "hi": 120,
   "here": 2
  },
  "potato": {
   "name": "Potato",
   "unit": "kg",
   "price": 160,
   "lo": 120,
   "hi": 190,
   "here": 2
  },
  "carrot": {
   "name": "Carrots",
   "unit": "kg",
   "price": 120,
   "lo": 75,
   "hi": 140,
   "here": 2
  },
  "onion": {
   "name": "White onion",
   "unit": "kg",
   "price": 100,
   "lo": 100,
   "hi": 100,
   "here": 2
  },
  "onionr": {
   "name": "Red onion (imported)",
   "unit": "kg",
   "price": 135,
   "lo": 110,
   "hi": 160,
   "here": 2
  },
  "garlic": {
   "name": "Garlic (imported)",
   "unit": "kg",
   "price": 130,
   "lo": 120,
   "hi": 140,
   "here": 2
  },
  "ginger": {
   "name": "Ginger",
   "unit": "kg",
   "price": 140,
   "lo": 80,
   "hi": 160,
   "here": 2
  },
  "oil": {
   "name": "Palm oil, 1 litre",
   "unit": "bottle",
   "price": 100,
   "lo": 100,
   "hi": 110,
   "here": 3
  },
  "oils": {
   "name": "Palm oil, 350 ml",
   "unit": "bottle",
   "price": 32,
   "lo": 28,
   "hi": 35,
   "here": 0
  },
  "sugar": {
   "name": "Sugar, brown",
   "unit": "kg",
   "price": 72,
   "lo": 64,
   "hi": 80,
   "here": 3
  }
 }
};
if (typeof module !== 'undefined') module.exports = PRICE_DATA;
