/* Example farms for Ferma Market. Made up: not real farms, ratings or prices.
   Real farms come from Supabase (farm_profiles + listings, published from the farmer app) and use the same shape. */

// Product types used by the filter chips. c = colour from the Ferma theme.
const TYPES = {
  milk:   { en: 'Milk',       sq: 'Qumësht',    c: 'var(--c-milk)',  icon: 'milk' },
  dairy:  { en: 'Cheese & dairy', sq: 'Djathë & bulmet', c: 'var(--c-dairy)', icon: 'cheese' },
  eggs:   { en: 'Eggs',       sq: 'Vezë',       c: 'var(--c-egg)',   icon: 'egg' },
  meat:   { en: 'Meat',       sq: 'Mish',       c: 'var(--c-bull)',  icon: 'meat' },
  honey:  { en: 'Honey',      sq: 'Mjaltë',     c: 'var(--c-feed)',  icon: 'honey' },
  veg:    { en: 'Vegetables', sq: 'Perime',     c: 'var(--c-res)',   icon: 'leaf' }
};

// Where the map starts when the browser doesn't share a location: Tetovo centre.
const DEFAULT_HOME = { lat: 42.0106, lng: 20.9715, en: 'Tetovo centre', sq: 'Qendra e Tetovës' };

// Show the example farms next to the real ones (set to false once enough real farms are published)
const SHOW_EXAMPLES = false;   // only the farms published from the Ferma app (Supabase)

// All farms on the page: real ones from Supabase (js/backend.js) + these examples. Filled by start() in shop.js.
let FARMS = [];

// Example farms. Made up, as are their ratings and prices. Photos and logos: generated with Gemini (img/farms/).
// art: the drawn picture used when a farm has no photo (shop.js farmArt())
const EXAMPLE_FARMS = [
  {
    id: 'bjeshka', photo: 'img/farms/bjeshka.jpg', logo: 'img/farms/bjeshka-logo.jpg', name: 'Ferma Bjeshka', village: 'Shipkovicë', lat: 42.0335, lng: 20.9160,
    rating: 4.9, reviews: 63, since: 2009,
    about: { en: 'Family dairy on the slopes of Sharr. 18 cows on summer pasture; white cheese made every morning.',
             sq: 'Bulmetore familjare në shpatet e Sharrit. 18 lopë në kullotë verore; djathë i bardhë çdo mëngjes.' },
    pickup: { en: 'Pickup every day 16:00–19:00', sq: 'Merre çdo ditë 16:00–19:00' },
    delivers: true,
    art: { sky: '#cfe6f5', hills: ['#7fb069', '#5a8f4e'], building: 'barn', roof: '#b5523b', extra: 'cows' },
    products: [
      { id: 'm1', type: 'milk',  name: { en: 'Fresh cow milk', sq: 'Qumësht lope i freskët' }, unit: { en: '1.5 L bottle', sq: 'shishe 1.5 L' }, price: 60 },
      { id: 'd1', type: 'dairy', name: { en: 'White cheese', sq: 'Djathë i bardhë' }, unit: { en: 'kg', sq: 'kg' }, price: 420 },
      { id: 'd2', type: 'dairy', name: { en: 'Homemade yogurt', sq: 'Kos shtëpie' }, unit: { en: '1 L jar', sq: 'kavanoz 1 L' }, price: 90 },
      { id: 'd3', type: 'dairy', name: { en: 'Butter', sq: 'Gjalpë' }, unit: { en: '250 g', sq: '250 g' }, price: 220, soldOut: true }
    ]
  },
  {
    id: 'lugina', photo: 'img/farms/lugina.jpg', logo: 'img/farms/lugina-logo.jpg', name: 'Ferma Lugina', village: 'Bogovinë', lat: 41.9235, lng: 20.9135,
    rating: 4.7, reviews: 41, since: 2015,
    about: { en: 'Cows and a big flock of free-range hens in the valley. Eggs collected twice a day.',
             sq: 'Lopë dhe një tufë e madhe pulash të lira në luginë. Vezët mblidhen dy herë në ditë.' },
    pickup: { en: 'Pickup Mon–Sat 8:00–12:00', sq: 'Merre hën–sht 8:00–12:00' },
    delivers: false,
    art: { sky: '#f6e3c3', hills: ['#a3c26b', '#6f9a4a'], building: 'house', roof: '#8a5a3c', extra: 'hens' },
    products: [
      { id: 'm1', type: 'milk', name: { en: 'Fresh cow milk', sq: 'Qumësht lope i freskët' }, unit: { en: '1.5 L bottle', sq: 'shishe 1.5 L' }, price: 55 },
      { id: 'e1', type: 'eggs', name: { en: 'Free-range eggs', sq: 'Vezë fshati' }, unit: { en: 'tray of 30', sq: 'pjatë me 30' }, price: 280 },
      { id: 'e2', type: 'eggs', name: { en: 'Free-range eggs', sq: 'Vezë fshati' }, unit: { en: '10 eggs', sq: '10 vezë' }, price: 100 }
    ]
  },
  {
    id: 'sharri', photo: 'img/farms/sharri.jpg', logo: 'img/farms/sharri-logo.jpg', name: 'Bulmeti i Sharrit', village: 'Poroj', lat: 42.0312, lng: 20.9925,
    rating: 4.8, reviews: 112, since: 1998,
    about: { en: 'Sheep and cow dairy known for aged kashkaval. Three generations of cheese makers.',
             sq: 'Bulmetore deleje dhe lope, e njohur për kaçkavallin e regjur. Tre breza djathëbërësish.' },
    pickup: { en: 'Pickup every day 9:00–18:00', sq: 'Merre çdo ditë 9:00–18:00' },
    delivers: true,
    art: { sky: '#d9ecf2', hills: ['#8fbf7a', '#4f7f45'], building: 'barn', roof: '#2e6f40', extra: 'sheep' },
    products: [
      { id: 'd1', type: 'dairy', name: { en: 'Aged kashkaval', sq: 'Kaçkavall i regjur' }, unit: { en: 'kg', sq: 'kg' }, price: 680 },
      { id: 'd2', type: 'dairy', name: { en: 'Sheep white cheese', sq: 'Djathë deleje' }, unit: { en: 'kg', sq: 'kg' }, price: 520 },
      { id: 'd3', type: 'dairy', name: { en: 'Urda (whey cheese)', sq: 'Gjizë' }, unit: { en: '500 g', sq: '500 g' }, price: 150 },
      { id: 'm1', type: 'milk',  name: { en: 'Sheep milk', sq: 'Qumësht deleje' }, unit: { en: '1 L bottle', sq: 'shishe 1 L' }, price: 90 }
    ]
  },
  {
    id: 'lisi', photo: 'img/farms/lisi.jpg', logo: 'img/farms/lisi-logo.jpg', name: 'Ferma Lisi', village: 'Zhelinë', lat: 41.9805, lng: 21.0640,
    rating: 4.5, reviews: 28, since: 2012,
    about: { en: 'Grass-fed beef and lamb. Meat is cut to order after each slaughter: reserve your part early.',
             sq: 'Viç dhe qengj të ushqyer me bar. Mishi pritet sipas porosisë pas çdo therjeje: rezervoje herët.' },
    pickup: { en: 'Pickup Fri–Sun 10:00–17:00', sq: 'Merre pre–die 10:00–17:00' },
    delivers: true,
    art: { sky: '#e7e2f3', hills: ['#9cbf6a', '#6e8f3f'], building: 'barn', roof: '#7a3b2e', extra: 'cows' },
    products: [
      { id: 'k1', type: 'meat', name: { en: 'Beef, mixed cuts', sq: 'Mish viçi, i përzier' }, unit: { en: 'kg', sq: 'kg' }, price: 560 },
      { id: 'k2', type: 'meat', name: { en: 'Beef steak', sq: 'Biftek viçi' }, unit: { en: 'kg', sq: 'kg' }, price: 890 },
      { id: 'k3', type: 'meat', name: { en: 'Lamb', sq: 'Mish qengji' }, unit: { en: 'kg', sq: 'kg' }, price: 650 },
      { id: 'm1', type: 'milk', name: { en: 'Fresh cow milk', sq: 'Qumësht lope i freskët' }, unit: { en: '1.5 L bottle', sq: 'shishe 1.5 L' }, price: 60 }
    ]
  },
  {
    id: 'mjalti', photo: 'img/farms/mjalti.jpg', name: 'Mjalti i Malit', village: 'Tearcë', lat: 42.0770, lng: 21.0525,
    rating: 4.9, reviews: 37, since: 2017,
    about: { en: '140 hives in the hills above Tearcë. Meadow and chestnut honey, plus eggs from our own hens.',
             sq: '140 koshere në kodrat mbi Tearcë. Mjaltë lulesh dhe gështenje, edhe vezë nga pulat tona.' },
    pickup: { en: 'Pickup Sat 9:00–14:00', sq: 'Merre të shtunën 9:00–14:00' },
    delivers: true,
    art: { sky: '#fbe8c8', hills: ['#b8c96a', '#86a046'], building: 'hives', roof: '#c98500', extra: 'flowers' },
    products: [
      { id: 'h1', type: 'honey', name: { en: 'Meadow honey', sq: 'Mjaltë lulesh' }, unit: { en: '1 kg jar', sq: 'kavanoz 1 kg' }, price: 700 },
      { id: 'h2', type: 'honey', name: { en: 'Chestnut honey', sq: 'Mjaltë gështenje' }, unit: { en: '1 kg jar', sq: 'kavanoz 1 kg' }, price: 850 },
      { id: 'e1', type: 'eggs',  name: { en: 'Free-range eggs', sq: 'Vezë fshati' }, unit: { en: '10 eggs', sq: '10 vezë' }, price: 110 }
    ]
  },
  {
    id: 'kopshti', photo: 'img/farms/kopshti.jpg', logo: 'img/farms/kopshti-logo.jpg', name: 'Kopshti i Nënës', village: 'Bërvenicë', lat: 41.9685, lng: 20.9810,
    rating: 4.6, reviews: 54, since: 2011,
    about: { en: 'Vegetable garden and a few cows by the Vardar. Seasonal vegetables picked the day you collect.',
             sq: 'Kopsht perimesh dhe disa lopë pranë Vardarit. Perime stinore të vjela ditën që i merr.' },
    pickup: { en: 'Pickup every day 7:00–11:00', sq: 'Merre çdo ditë 7:00–11:00' },
    delivers: false,
    art: { sky: '#d6efe6', hills: ['#86c07a', '#4f9a4a'], building: 'greenhouse', roof: '#e4efe6', extra: 'rows' },
    products: [
      { id: 'v1', type: 'veg',   name: { en: 'Tomatoes', sq: 'Domate' }, unit: { en: 'kg', sq: 'kg' }, price: 60 },
      { id: 'v2', type: 'veg',   name: { en: 'Peppers', sq: 'Speca' }, unit: { en: 'kg', sq: 'kg' }, price: 70 },
      { id: 'v3', type: 'veg',   name: { en: 'Potatoes', sq: 'Patate' }, unit: { en: '5 kg bag', sq: 'thes 5 kg' }, price: 150 },
      { id: 'm1', type: 'milk',  name: { en: 'Fresh cow milk', sq: 'Qumësht lope i freskët' }, unit: { en: '1.5 L bottle', sq: 'shishe 1.5 L' }, price: 60 },
      { id: 'd1', type: 'dairy', name: { en: 'Homemade yogurt', sq: 'Kos shtëpie' }, unit: { en: '1 L jar', sq: 'kavanoz 1 L' }, price: 85 }
    ]
  },
  {
    id: 'dielli', logo: 'img/farms/dielli-logo.jpg', name: 'Ferma Dielli', village: 'Jegunovcë', lat: 42.0740, lng: 21.1230,
    rating: 4.3, reviews: 19, since: 2020,
    about: { en: 'Young farm with 30 cows. Milk, cream and a weekly milk subscription for families.',
             sq: 'Fermë e re me 30 lopë. Qumësht, ajkë dhe abonim javor qumështi për familje.' },
    pickup: { en: 'Pickup every day 17:00–20:00', sq: 'Merre çdo ditë 17:00–20:00' },
    delivers: true,
    art: { sky: '#fde7d9', hills: ['#a7c77b', '#719a52'], building: 'barn', roof: '#c5362c', extra: 'sun' },
    products: [
      { id: 'm1', type: 'milk',  name: { en: 'Fresh cow milk', sq: 'Qumësht lope i freskët' }, unit: { en: '1.5 L bottle', sq: 'shishe 1.5 L' }, price: 58 },
      { id: 'm2', type: 'milk',  name: { en: 'Weekly milk, 7 bottles', sq: 'Qumësht javor, 7 shishe' }, unit: { en: 'week', sq: 'javë' }, price: 380 },
      { id: 'd1', type: 'dairy', name: { en: 'Cream (kajmak)', sq: 'Ajkë' }, unit: { en: '500 g', sq: '500 g' }, price: 300 }
    ]
  },
  {
    id: 'gostivar', photo: 'img/farms/fusha.jpg', logo: 'img/farms/fusha-logo.jpg', name: 'Ferma Fusha', village: 'Vrapçisht', lat: 41.8345, lng: 20.8850,
    rating: 4.4, reviews: 22, since: 2014,
    about: { en: 'Mixed farm on the Polog plain: eggs, chickens and beef from our own calves.',
             sq: 'Fermë e përzier në fushën e Pollogut: vezë, pula dhe mish nga viçat tanë.' },
    pickup: { en: 'Pickup Tue, Thu, Sat 9:00–13:00', sq: 'Merre mar, enj, sht 9:00–13:00' },
    delivers: false,
    art: { sky: '#dfeaf7', hills: ['#b5cf84', '#7fa65a'], building: 'house', roof: '#b5523b', extra: 'hens' },
    products: [
      { id: 'e1', type: 'eggs', name: { en: 'Free-range eggs', sq: 'Vezë fshati' }, unit: { en: 'tray of 30', sq: 'pjatë me 30' }, price: 270 },
      { id: 'k1', type: 'meat', name: { en: 'Whole chicken', sq: 'Pulë e plotë' }, unit: { en: 'about 2 kg', sq: 'rreth 2 kg' }, price: 520 },
      { id: 'k2', type: 'meat', name: { en: 'Beef, mixed cuts', sq: 'Mish viçi, i përzier' }, unit: { en: 'kg', sq: 'kg' }, price: 540 }
    ]
  }
];
