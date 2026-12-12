import type { LocaleMap } from "../constants/locales.js";

const tx = (en: string, es: string, nl: string, de: string, ar: string): LocaleMap => ({
  en,
  es,
  nl,
  de,
  ar,
});

export type CategorySeedInput = {
  name: string;
  slug: string;
  names: LocaleMap;
  descriptions: LocaleMap;
  parentSlug?: string;
  icon?: string;
  image?: string;
  /** Additional image URLs. Keep image as the legacy cover URL. */
  images?: string[];
  sortOrder?: number;
  isActive?: boolean;
  softDelete?: boolean;
};

const MAIN_IMAGES = {
  "jute-bags":
    "https://images.unsplash.com/photo-1547949003-9792a18a2601?auto=format&fit=crop&w=900&q=80",
  "food-beverage-packaging":
    "https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=900&q=80",
  "home-lifestyle-decor":
    "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=80",
  "fashion-apparel-footwear":
    "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=900&q=80",
  "gardening-industrial-supplies":
    "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=900&q=80",
} as const;

const node = (
  slug: string,
  names: LocaleMap,
  descriptions: LocaleMap,
  opts: Omit<CategorySeedInput, "name" | "slug" | "names" | "descriptions"> = {},
): CategorySeedInput => ({
  name: names.en,
  slug,
  names,
  descriptions,
  ...opts,
});

/** Map retired catalogue slugs onto the Spain-focused tree. */
export const CATEGORY_SLUG_ALIASES: Record<string, string> = {
  "home-decor": "home-lifestyle-decor",
  "bags-and-accessories": "jute-bags",
  "kitchen-and-dining": "home-lifestyle-decor",
  "wall-hangings": "hammocks-macrame",
  "floor-mats": "welcome-mats-doormats",
  "table-runners": "placemats-table-runners",
  "seasonal-decor": "home-lifestyle-decor",
  "shopping-tote": "market-totes",
  "beach-tote": "beach-bags",
  placemats: "placemats-table-runners",
  "coasters-and-trivets": "drink-coasters",
  "dining-accessories": "tableware-furniture",
  "legacy-collections": "jute-bags",
};

export const CATEGORY_SEEDS: CategorySeedInput[] = [
  node(
    "jute-bags",
    tx("Jute Bags", "Bolsas de Yute", "Jutetassen", "Jutetaschen", "حقائب الجوت"),
    tx(
      "Fashion, professional, and reusable jute bags for daily European use.",
      "Bolsos de yute de moda, profesionales y reutilizables para el uso diario en Europa.",
      "Modieuze, professionele en herbruikbare jutetassen voor dagelijks Europees gebruik.",
      "Modische, professionelle und wiederverwendbare Jutetaschen für den europäischen Alltag.",
      "حقائب جوت للأزياء والاستخدام المهني والتسوق اليومي في أوروبا.",
    ),
    { icon: "bag", image: MAIN_IMAGES["jute-bags"], sortOrder: 1 },
  ),
  node(
    "fashion-personal-use",
    tx(
      "Fashion & Personal Use",
      "Moda y uso personal",
      "Mode en persoonlijk gebruik",
      "Mode & persönlicher Gebrauch",
      "أزياء واستخدام شخصي",
    ),
    tx(
      "Handbags, totes, beach bags, backpacks, and cosmetic pouches.",
      "Bolsos de mano, totes, bolsos de playa, mochilas y neceseres.",
      "Handtassen, shoppers, strandtassen, rugzakken en cosmeticatasjes.",
      "Handtaschen, Shopper, Strandtaschen, Rucksäcke und Kosmetiktaschen.",
      "حقائب يد وتوت وحقائب شاطئ وحقائب ظهر ومرابط تجميل.",
    ),
    { parentSlug: "jute-bags", icon: "fashion", sortOrder: 1 },
  ),
  node(
    "ladies-handbags",
    tx("Ladies Handbags", "Bolsos de señora", "Dameshandtassen", "Damenhandtaschen", "حقائب نسائية"),
    tx(
      "Structured and casual jute handbags for everyday wear.",
      "Bolsos de yute estructurados y casuales para el día a día.",
      "Gestructureerde en casual jute handtassen voor alledag.",
      "Strukturierte und lässige Jute-Handtaschen für den Alltag.",
      "حقائب يد من الجوت منظمة وكاجوال للاستخدام اليومي.",
    ),
    { parentSlug: "fashion-personal-use", icon: "handbag", sortOrder: 1 },
  ),
  node(
    "tote-bags",
    tx("Tote Bags", "Bolsos tote", "Shoppers", "Shopper-Taschen", "حقائب توت"),
    tx(
      "Highly popular jute totes for daily use.",
      "Totes de yute muy populares para el uso diario.",
      "Zeer populaire jute shoppers voor dagelijks gebruik.",
      "Sehr beliebte Jute-Shopper für den Alltag.",
      "حقائب توت من الجوت شائعة جداً للاستخدام اليومي.",
    ),
    { parentSlug: "fashion-personal-use", icon: "tote", sortOrder: 2 },
  ),
  node(
    "beach-bags",
    tx("Beach Bags", "Bolsos de playa", "Strandtassen", "Strandtaschen", "حقائب الشاطئ"),
    tx(
      "Roomy beach bags for coastal tourism areas like Costa del Sol, Ibiza, and Valencia.",
      "Bolsos de playa amplios para zonas turísticas como Costa del Sol, Ibiza y Valencia.",
      "Ruime strandtassen voor kustgebieden zoals Costa del Sol, Ibiza en Valencia.",
      "Geräumige Strandtaschen für Küstenregionen wie Costa del Sol, Ibiza und Valencia.",
      "حقائب شاطئ واسعة لمناطق السياحة الساحلية مثل كوستا ديل سول وإيبيزا وفالنسيا.",
    ),
    { parentSlug: "fashion-personal-use", icon: "sun", sortOrder: 3 },
  ),
  node(
    "backpacks-sling-bags",
    tx(
      "Backpacks & Sling Bags",
      "Mochilas y bandoleras",
      "Rugzakken en slingbags",
      "Rucksäcke & Sling-Bags",
      "حقائب ظهر وسلة كتف",
    ),
    tx(
      "Hands-free jute backpacks and sling bags for travel and city use.",
      "Mochilas y bandoleras de yute para viajes y ciudad.",
      "Handsfree jute rugzakken en slingbags voor reizen en de stad.",
      "Jute-Rucksäcke und Sling-Bags für Reise und Stadt.",
      "حقائب ظهر وسلة كتف من الجوت للسفر والمدينة.",
    ),
    { parentSlug: "fashion-personal-use", icon: "backpack", sortOrder: 4 },
  ),
  node(
    "cosmetic-pouches",
    tx("Cosmetic Pouches", "Neceseres", "Cosmeticatasjes", "Kosmetiktaschen", "حقائب مستحضرات"),
    tx(
      "Small jute pouches for cosmetics and personal items.",
      "Neceseres de yute para cosmética y objetos personales.",
      "Kleine jute tasjes voor cosmetica en persoonlijke spullen.",
      "Kleine Jutebeutel für Kosmetik und persönliche Dinge.",
      "حقائب جوت صغيرة لمستحضرات التجميل والأغراض الشخصية.",
    ),
    { parentSlug: "fashion-personal-use", icon: "pouch", sortOrder: 5 },
  ),
  node(
    "professional-utility",
    tx(
      "Professional & Utility",
      "Profesional y utilidad",
      "Professioneel en functioneel",
      "Beruf & Nutzen",
      "مهني ومنفعي",
    ),
    tx(
      "Laptop bags, messengers, and briefcases for work.",
      "Bolsas para portátil, bandoleras y maletines para el trabajo.",
      "Laptoptassen, messengers en aktetassen voor werk.",
      "Laptoptaschen, Messenger-Bags und Aktentaschen für die Arbeit.",
      "حقائب لابتوب وحقائب رسول وحقائب عمل.",
    ),
    { parentSlug: "jute-bags", icon: "briefcase", sortOrder: 2 },
  ),
  node(
    "laptop-bags",
    tx("Laptop Bags", "Bolsas para portátil", "Laptoptassen", "Laptoptaschen", "حقائب لابتوب"),
    tx(
      "Padded jute laptop bags and sleeves.",
      "Bolsas y fundas de yute acolchadas para portátil.",
      "Gevoerde jute laptoptassen en hoezen.",
      "Gepolsterte Jute-Laptoptaschen und -Hüllen.",
      "حقائب وأكمام جوت مبطنة للابتوب.",
    ),
    { parentSlug: "professional-utility", icon: "laptop", sortOrder: 1 },
  ),
  node(
    "messenger-bags-briefcases",
    tx(
      "Messenger Bags / Briefcases",
      "Bandoleras / maletines",
      "Messengertassen / aktetassen",
      "Umhängetaschen / Aktentaschen",
      "حقائب رسول / حقائب عمل",
    ),
    tx(
      "Workday messengers and briefcases in natural jute.",
      "Bandoleras y maletines de yute natural para el día laboral.",
      "Messengers en aktetassen van natuurlijke jute voor werkdagen.",
      "Alltags-Messenger und Aktentaschen aus natürlicher Jute.",
      "حقائب رسول وحقائب عمل من الجوت الطبيعي لأيام العمل.",
    ),
    { parentSlug: "professional-utility", icon: "messenger", sortOrder: 2 },
  ),
  node(
    "shopping-retail",
    tx("Shopping & Retail", "Compras y retail", "Winkelen en retail", "Einkauf & Handel", "تسوق وتجزئة"),
    tx(
      "Reusable grocery shoppers, market totes, and produce bags.",
      "Bolsas reutilizables de compra, totes de mercado y bolsas de verdura.",
      "Herbruikbare boodschappentassen, markttassen en groentenzakken.",
      "Wiederverwendbare Einkaufstaschen, Markttaschen und Gemüsebeutel.",
      "حقائب تسوق قابلة لإعادة الاستخدام وحقائب سوق وأكياس منتجات.",
    ),
    { parentSlug: "jute-bags", icon: "cart", sortOrder: 3 },
  ),
  node(
    "reusable-grocery-shoppers",
    tx(
      "Reusable Grocery Shoppers",
      "Bolsas reutilizables de compra",
      "Herbruikbare boodschappentassen",
      "Wiederverwendbare Einkaufstaschen",
      "حقائب بقالة قابلة لإعادة الاستخدام",
    ),
    tx(
      "Sturdy reusable shoppers to replace single-use plastic bags.",
      "Bolsas reutilizables resistentes para sustituir las de plástico de un solo uso.",
      "Stevige herbruikbare tassen als vervanging van plastic wegwerpzakken.",
      "Stabile Mehrwegtaschen als Ersatz für Einwegplastik.",
      "حقائب متينة قابلة لإعادة الاستخدام بديلاً عن الأكياس البلاستيكية.",
    ),
    { parentSlug: "shopping-retail", icon: "shopper", sortOrder: 1 },
  ),
  node(
    "market-totes",
    tx("Market Totes", "Totes de mercado", "Markttassen", "Markttaschen", "حقائب السوق"),
    tx(
      "Ideal for local Spanish farmers' markets.",
      "Ideales para los mercadillos de agricultores en España.",
      "Ideaal voor lokale Spaanse boerenmarkten.",
      "Ideal für lokale spanische Bauernmärkte.",
      "مثالية لأسواق المزارعين المحلية في إسبانيا.",
    ),
    { parentSlug: "shopping-retail", icon: "market", sortOrder: 2 },
  ),
  node(
    "drawstring-produce-bags",
    tx(
      "Drawstring Produce Bags",
      "Bolsas de cordón para verdura",
      "Trekkoordzakken voor groente",
      "Kordelzugbeutel für Obst und Gemüse",
      "أكياس منتجات برباط",
    ),
    tx(
      "Lightweight drawstring bags for fruit, vegetables, and dry goods.",
      "Bolsas ligeras con cordón para fruta, verdura y secos.",
      "Lichte trekkoordzakken voor fruit, groente en droge waren.",
      "Leichte Kordelbeutel für Obst, Gemüse und Trockenwaren.",
      "أكياس خفيفة برباط للفاكهة والخضار والبقول.",
    ),
    { parentSlug: "shopping-retail", icon: "drawstring", sortOrder: 3 },
  ),

  node(
    "food-beverage-packaging",
    tx(
      "Food & Beverage Packaging",
      "Envases de alimentación y bebidas",
      "Voedsel- en drankverpakkingen",
      "Lebensmittel- und Getränkeverpackung",
      "تغليف الأغذية والمشروبات",
    ),
    tx(
      "Wine, gourmet, and bulk produce packaging with high potential in Spain.",
      "Envases para vino, gourmet y productos a granel con alto potencial en España.",
      "Verpakkingen voor wijn, gourmetproducten en bulkproduce met groot potentieel in Spanje.",
      "Verpackungen für Wein, Feinkost und Schüttgut mit hohem Potenzial in Spanien.",
      "تغليف للنبيذ والأغذية الفاخرة والمنتجات السائبة بإمكانيات عالية في إسبانيا.",
    ),
    { icon: "bottle", image: MAIN_IMAGES["food-beverage-packaging"], sortOrder: 2 },
  ),
  node(
    "wine-spirits",
    tx("Wine & Spirits", "Vino y licores", "Wijn en sterke drank", "Wein & Spirituosen", "نبيذ ومشروبات روحية"),
    tx(
      "Single and multi-bottle wine bags and glass carriers.",
      "Bolsas para una o varias botellas de vino y porta copas.",
      "Tassen voor één of meerdere wijnflessen en glazendragers.",
      "Taschen für eine oder mehrere Weinflaschen und Glasträger.",
      "حقائب لزجاجة أو عدة زجاجات نبيذ وحاملات كؤوس.",
    ),
    { parentSlug: "food-beverage-packaging", icon: "wine", sortOrder: 1 },
  ),
  node(
    "single-bottle-wine-bags",
    tx(
      "Single Bottle Wine Bags",
      "Bolsas para una botella de vino",
      "Tassen voor één wijnfles",
      "Weintaschen für eine Flasche",
      "حقائب زجاجة نبيذ واحدة",
    ),
    tx(
      "Perfect for vineyards in La Rioja and Ribera del Duero.",
      "Perfectas para viñedos de La Rioja y Ribera del Duero.",
      "Perfect voor wijngaarden in La Rioja en Ribera del Duero.",
      "Ideal für Weingüter in La Rioja und Ribera del Duero.",
      "مثالية لكروم لا ريوخا وريبيرا ديل دويرو.",
    ),
    { parentSlug: "wine-spirits", icon: "wine-single", sortOrder: 1 },
  ),
  node(
    "multi-bottle-wine-bags",
    tx(
      "Double/Multi-Bottle Wine Bags",
      "Bolsas para dos o más botellas",
      "Tassen voor twee of meer flessen",
      "Weintaschen für zwei oder mehr Flaschen",
      "حقائب لزجاجتين أو أكثر",
    ),
    tx(
      "Divided jute carriers for two or more wine bottles.",
      "Portabotellas de yute con divisiones para dos o más botellas.",
      "Jute dragers met vakken voor twee of meer wijnflessen.",
      "Jute-Träger mit Fächern für zwei oder mehr Weinflaschen.",
      "حاملات جوت مقسمة لزجاجتين أو أكثر من النبيذ.",
    ),
    { parentSlug: "wine-spirits", icon: "wine-multi", sortOrder: 2 },
  ),
  node(
    "wine-glass-carrier-bags",
    tx(
      "Wine Glass Carrier Bags",
      "Bolsas porta copas",
      "Tassen voor wijnglazen",
      "Trägertaschen für Weingläser",
      "حقائب حاملة لكؤوس النبيذ",
    ),
    tx(
      "Protective jute carriers for stemware.",
      "Porta copas de yute para proteger las copas.",
      "Beschermende jute dragers voor wijnglazen.",
      "Schützende Jute-Träger für Weingläser.",
      "حاملات جوت واقية لكؤوس النبيذ.",
    ),
    { parentSlug: "wine-spirits", icon: "glass", sortOrder: 3 },
  ),
  node(
    "gourmet-food-packaging",
    tx(
      "Gourmet Food Packaging",
      "Envases para gourmet",
      "Verpakkingen voor fijnkost",
      "Feinkostverpackung",
      "تغليف أغذية فاخرة",
    ),
    tx(
      "Olive oil bags, jamón sacks, and coffee bean sacks.",
      "Bolsas para aceite de oliva, sacos de jamón y de café.",
      "Tassen voor olijfolie, jamón-zakken en koffiebonenzakken.",
      "Taschen für Olivenöl, Jamón-Säcke und Kaffeebohnensäcke.",
      "حقائب زيت الزيتون وأكياس خامون وأكياس بن.",
    ),
    { parentSlug: "food-beverage-packaging", icon: "gourmet", sortOrder: 2 },
  ),
  node(
    "olive-oil-bottle-bags",
    tx(
      "Olive Oil Bottle Bags",
      "Bolsas para botellas de aceite de oliva",
      "Tassen voor olijoliefles",
      "Taschen für Olivenölflaschen",
      "حقائب زجاجات زيت الزيتون",
    ),
    tx(
      "Gift and retail bags for Spain, the world's largest olive oil producer.",
      "Bolsas de regalo y retail para España, el mayor productor mundial de aceite de oliva.",
      "Cadeau- en retailtassen voor Spanje, 's werelds grootste olijfolieproducent.",
      "Geschenk- und Retailtaschen für Spanien, den weltweit größten Olivenölproduzenten.",
      "حقائب هدايا وتجزئة لإسبانيا، أكبر منتج لزيت الزيتون في العالم.",
    ),
    { parentSlug: "gourmet-food-packaging", icon: "olive", sortOrder: 1 },
  ),
  node(
    "jamon-wrapping-sacks",
    tx(
      "Jamón (Cured Ham) Wrapping/Sacks",
      "Sacos / envoltorios para jamón",
      "Zakken / wikkels voor jamón",
      "Säcke / Umhüllungen für Jamón",
      "أكياس وتغليف للخامون",
    ),
    tx(
      "Breathable jute wrapping and sacks for cured ham.",
      "Envoltorios y sacos de yute transpirables para jamón curado.",
      "Ademende jute wikkels en zakken voor gedroogde ham.",
      "Atmungsaktive Jute-Umhüllungen und Säcke für luftgetrockneten Schinken.",
      "تغليف وأكياس جوت قابلة للتنفس للخامون المقدد.",
    ),
    { parentSlug: "gourmet-food-packaging", icon: "ham", sortOrder: 2 },
  ),
  node(
    "coffee-bean-sacks",
    tx("Coffee Bean Sacks", "Sacos de café", "Koffiebonenzakken", "Kaffeebohnensäcke", "أكياس حبوب البن"),
    tx(
      "Classic jute sacks for roasting and gourmet coffee retail.",
      "Sacos clásicos de yute para tostado y venta gourmet de café.",
      "Klassieke jutezakken voor branden en gourmet koffieverkoop.",
      "Klassische Jutesäcke für Röstung und Feinkost-Kaffeehandel.",
      "أكياس جوت كلاسيكية لتحميص البن وبيعه الفاخر.",
    ),
    { parentSlug: "gourmet-food-packaging", icon: "coffee", sortOrder: 3 },
  ),
  node(
    "agriculture-bulk-produce",
    tx(
      "Agriculture & Bulk Produce",
      "Agricultura y granel",
      "Landbouw en bulkproduce",
      "Landwirtschaft & Schüttgut",
      "زراعة ومنتجات سائبة",
    ),
    tx(
      "Potato, onion, and nut sacks for farms and markets.",
      "Sacos para patata, cebolla y frutos secos para campo y mercado.",
      "Zakken voor aardappelen, uien en noten voor boerderij en markt.",
      "Säcke für Kartoffeln, Zwiebeln und Nüsse für Hof und Markt.",
      "أكياس للبطاطس والبصل والمكسرات للمزارع والأسواق.",
    ),
    { parentSlug: "food-beverage-packaging", icon: "sack", sortOrder: 3 },
  ),
  node(
    "potato-onion-sacks",
    tx(
      "Potato / Onion Sacks",
      "Sacos de patata / cebolla",
      "Aardappel- / uienzakken",
      "Kartoffel- / Zwiebelsäcke",
      "أكياس بطاطس / بصل",
    ),
    tx(
      "Open-weave sacks that let produce breathe in storage and transit.",
      "Sacos de tejido abierto que dejan respirar el producto en almacén y transporte.",
      "Open geweven zakken zodat produce kan ademen bij opslag en transport.",
      "Offen gewebte Säcke, damit Ware bei Lagerung und Transport atmen kann.",
      "أكياس بنسيج مفتوح تسمح للمنتجات بالتنفس أثناء التخزين والنقل.",
    ),
    { parentSlug: "agriculture-bulk-produce", icon: "potato", sortOrder: 1 },
  ),
  node(
    "nut-sacks",
    tx("Nut Sacks", "Sacos de frutos secos", "Notenzakken", "Nusssäcke", "أكياس مكسرات"),
    tx(
      "Sacks for almonds, chestnuts, and other nuts.",
      "Sacos para almendras, castañas y otros frutos secos.",
      "Zakken voor amandelen, kastanjes en andere noten.",
      "Säcke für Mandeln, Kastanien und andere Nüsse.",
      "أكياس للوز والكستناء وغيرها من المكسرات.",
    ),
    { parentSlug: "agriculture-bulk-produce", icon: "nut", sortOrder: 2 },
  ),

  node(
    "home-lifestyle-decor",
    tx(
      "Home & Lifestyle Decor",
      "Decoración del Hogar",
      "Woon- en lifestyledecoratie",
      "Wohn- und Lifestyle-Dekor",
      "ديكور المنزل ونمط الحياة",
    ),
    tx(
      "Rugs, storage, tableware, and woven home accents in Mediterranean style.",
      "Alfombras, almacenamiento, mesa y acentos tejidos de estilo mediterráneo.",
      "Kleden, opbergen, tafelgoed en geweven woonaccenten in mediterrane stijl.",
      "Teppiche, Aufbewahrung, Tischwaren und gewebte Wohnakzente im mediterranen Stil.",
      "سجاد وتخزين وأدوات مائدة ولمسات منسوجة بطابع متوسطي.",
    ),
    { icon: "home", image: MAIN_IMAGES["home-lifestyle-decor"], sortOrder: 3 },
  ),
  node(
    "floor-coverings",
    tx("Floor Coverings", "Revestimientos de suelo", "Vloerbedekking", "Bodenbeläge", "أغطية الأرضيات"),
    tx(
      "Jute area rugs and doormats for Mediterranean interiors.",
      "Alfombras de yute y felpudos para interiores mediterráneos.",
      "Jute vloerkleden en deurmatten voor mediterrane interieurs.",
      "Jute-Teppiche und Fußmatten für mediterrane Innenräume.",
      "سجاد جوت وحصائر أبواب للديكورات المتوسطية.",
    ),
    { parentSlug: "home-lifestyle-decor", icon: "rug", sortOrder: 1 },
  ),
  node(
    "jute-area-rugs",
    tx(
      "Jute Area Rugs",
      "Alfombras de Yute",
      "Jute vloerkleden",
      "Jute-Teppiche",
      "سجاد جوت للمساحات",
    ),
    tx(
      "Very trendy in Mediterranean interior design.",
      "Muy tendencia en el interiorismo mediterráneo.",
      "Zeer trendy in mediterrane interieurdesign.",
      "Sehr angesagt im mediterranen Interior Design.",
      "رائجة جداً في التصميم الداخلي المتوسطي.",
    ),
    { parentSlug: "floor-coverings", icon: "area-rug", sortOrder: 1 },
  ),
  node(
    "welcome-mats-doormats",
    tx(
      "Welcome Mats / Doormats",
      "Felpudos de entrada",
      "Welkomstmatten / deurmatten",
      "Fußmatten / Schmutzfangmatten",
      "حصائر ترحيب / أبواب",
    ),
    tx(
      "Natural fibre mats for entryways and terraces.",
      "Felpudos de fibra natural para entradas y terrazas.",
      "Natuurlijke vezelmatten voor entrees en terrassen.",
      "Naturfasermatten für Eingänge und Terrassen.",
      "حصائر ألياف طبيعية للمداخل والتراسات.",
    ),
    { parentSlug: "floor-coverings", icon: "doormat", sortOrder: 2 },
  ),
  node(
    "storage-organization",
    tx(
      "Storage & Organization",
      "Almacenamiento y organización",
      "Opbergen en organiseren",
      "Aufbewahrung & Organisation",
      "تخزين وتنظيم",
    ),
    tx(
      "Laundry baskets, planter covers, and storage bins.",
      "Cestos de ropa, cubremacetas y cajas de almacenaje.",
      "Wasmanden, plantenbakhoezen en opbergbakken.",
      "Wäschekörbe, Übertöpfe und Aufbewahrungskörbe.",
      "سلال غسيل وأغطية أصص وصناديق تخزين.",
    ),
    { parentSlug: "home-lifestyle-decor", icon: "basket", sortOrder: 2 },
  ),
  node(
    "laundry-baskets",
    tx("Laundry Baskets", "Cestos de ropa", "Wasmanden", "Wäschekörbe", "سلال الغسيل"),
    tx(
      "Tall woven baskets for laundry and household storage.",
      "Cestos altos tejidos para ropa y almacenaje del hogar.",
      "Hoge geweven manden voor wasgoed en huishoudelijke opslag.",
      "Hohe gewebte Körbe für Wäsche und Haushalt.",
      "سلال منسوجة طويلة للغسيل والتخزين المنزلي.",
    ),
    { parentSlug: "storage-organization", icon: "laundry", sortOrder: 1 },
  ),
  node(
    "planter-baskets",
    tx(
      "Planter Baskets / Pot Covers",
      "Cestos para macetas / cubremacetas",
      "Plantenmanden / potcovers",
      "Pflanzkörbe / Übertöpfe",
      "سلال أصص / أغطية أوانٍ",
    ),
    tx(
      "Jute covers that dress plant pots for indoor and patio use.",
      "Cubiertas de yute que visten las macetas en interior y terraza.",
      "Jute hoezen die plantenpotten aankleden voor binnen en terras.",
      "Jute-Bezüge, die Blumentöpfe für Innenraum und Terrasse kleiden.",
      "أغطية جوت تُجمّل أصص النباتات للداخل والتراس.",
    ),
    { parentSlug: "storage-organization", icon: "planter", sortOrder: 2 },
  ),
  node(
    "storage-bins",
    tx("Storage Bins", "Cajas de almacenaje", "Opbergbakken", "Aufbewahrungskörbe", "صناديق تخزين"),
    tx(
      "Stackable woven bins for closets, shelves, and kids' rooms.",
      "Cajas tejidas apilables para armarios, estantes y habitaciones infantiles.",
      "Stapelbare geweven bakken voor kasten, planken en kinderkamers.",
      "Stapelbare gewebte Körbe für Schränke, Regale und Kinderzimmer.",
      "صناديق منسوجة قابلة للتكديس للخزائن والأرفف وغرف الأطفال.",
    ),
    { parentSlug: "storage-organization", icon: "bin", sortOrder: 3 },
  ),
  node(
    "tableware-furniture",
    tx(
      "Tableware & Furniture",
      "Mesa y mobiliario",
      "Tafelservies en meubels",
      "Tischwaren & Möbel",
      "أدوات مائدة وأثاث",
    ),
    tx(
      "Placemats, coasters, hammocks, macrame, and pouf covers.",
      "Manteles individuales, posavasos, hamacas, macramé y fundas de puff.",
      "Placemats, onderzetters, hangmatten, macramé en poefhoezen.",
      "Platzsets, Untersetzer, Hängematten, Makramee und Pouf-Bezüge.",
      "مفارش وقواعد أكواب وأراجيح ومكرمية وأغطية عثماني.",
    ),
    { parentSlug: "home-lifestyle-decor", icon: "table", sortOrder: 3 },
  ),
  node(
    "placemats-table-runners",
    tx(
      "Placemats & Table Runners",
      "Manteles individuales y caminos de mesa",
      "Placemats en tafellopers",
      "Platzsets & Tischläufer",
      "مفارش أطباق وممرات طاولة",
    ),
    tx(
      "Woven table textiles for everyday dining.",
      "Textiles de mesa tejidos para el comedor diario.",
      "Geweven tafeltextiel voor alledag.",
      "Gewebte Tischtextilien für den Alltagstisch.",
      "منسوجات مائدة منسوجة للطعام اليومي.",
    ),
    { parentSlug: "tableware-furniture", icon: "placemat", sortOrder: 1 },
  ),
  node(
    "drink-coasters",
    tx("Drink Coasters", "Posavasos", "Onderzetters", "Untersetzer", "قواعد أكواب"),
    tx(
      "Heat-safe jute coasters for glasses and cups.",
      "Posavasos de yute resistentes al calor para vasos y tazas.",
      "Hittebestendige jute onderzetters voor glazen en kopjes.",
      "Hitzebeständige Jute-Untersetzer für Gläser und Tassen.",
      "قواعد جوت مقاومة للحرارة للكؤوس والأكواب.",
    ),
    { parentSlug: "tableware-furniture", icon: "coaster", sortOrder: 2 },
  ),
  node(
    "hammocks-macrame",
    tx(
      "Hammocks & Macrame Wall Hangings",
      "Hamacas y tapices de macramé",
      "Hangmatten en macramé wandhangers",
      "Hängematten & Makramee-Wandbehänge",
      "أراجيح ومعلقات مكرمية",
    ),
    tx(
      "Woven hammocks and macrame art for terraces and living rooms.",
      "Hamacas tejidas y arte de macramé para terrazas y salones.",
      "Geweven hangmatten en macramékunst voor terrassen en woonkamers.",
      "Gewebte Hängematten und Makramee-Kunst für Terrassen und Wohnzimmer.",
      "أراجيح منسوجة وفن مكرمية للتراسات وغرف المعيشة.",
    ),
    { parentSlug: "tableware-furniture", icon: "macrame", sortOrder: 3 },
  ),
  node(
    "poufs-ottoman-covers",
    tx(
      "Poufs / Ottoman Covers",
      "Fundas de puff / otomana",
      "Poef- / ottomanehoezen",
      "Pouf- / Ottoman-Bezüge",
      "أغطية عثماني / بوف",
    ),
    tx(
      "Textured jute covers for poufs and ottomans.",
      "Fundas de yute con textura para puffs y otomanas.",
      "Getextureerde jute hoezen voor poefs en ottomanen.",
      "Strukturierte Jute-Bezüge für Poufs und Ottomane.",
      "أغطية جوت بملمس بارز للبوف والعثماني.",
    ),
    { parentSlug: "tableware-furniture", icon: "pouf", sortOrder: 4 },
  ),

  node(
    "fashion-apparel-footwear",
    tx(
      "Fashion Apparel & Footwear",
      "Moda, prendas y calzado",
      "Mode, kleding en schoenen",
      "Mode, Bekleidung & Schuhe",
      "أزياء وملابس وأحذية",
    ),
    tx(
      "Espadrille soles, slippers, woven belts, and sun hats.",
      "Suelas de alpargata, zapatillas, cinturones tejidos y sombreros.",
      "Espadrilleszolen, pantoffels, geweven riemen en zonhoeden.",
      "Espadrillesohlen, Hausschuhe, gewebte Gürtel und Sonnenhüte.",
      "نعال إسبادريل ونعال داخلية وأحزمة منسوجة وقبعات شمس.",
    ),
    { icon: "apparel", image: MAIN_IMAGES["fashion-apparel-footwear"], sortOrder: 4 },
  ),
  node(
    "footwear",
    tx("Footwear", "Calzado", "Schoenen", "Schuhe", "أحذية"),
    tx(
      "Traditional Spanish espadrille soles and indoor slippers.",
      "Suelas de alpargata tradicionales y zapatillas de casa.",
      "Traditionele Spaanse espadrilleszolen en pantoffels.",
      "Traditionelle spanische Espadrillesohlen und Hausschuhe.",
      "نعال إسبادريل إسبانية تقليدية ونعال منزلية.",
    ),
    { parentSlug: "fashion-apparel-footwear", icon: "shoe", sortOrder: 1 },
  ),
  node(
    "espadrille-soles",
    tx(
      "Espadrille Soles",
      "Suelas de alpargata",
      "Espadrilleszolen",
      "Espadrillesohlen",
      "نعال الإسبادريل",
    ),
    tx(
      "Traditional Spanish footwear heavily relies on woven jute soles (alpargatas).",
      "El calzado tradicional español depende en gran medida de suelas de yute (alpargatas).",
      "Traditioneel Spaans schoeisel steunt sterk op geweven jutezolen (alpargatas).",
      "Traditionelles spanisches Schuhwerk basiert stark auf gewebten Jutesohlen (Alpargatas).",
      "الأحذية الإسبانية التقليدية تعتمد بقوة على نعال الجوت المنسوجة (الألبارغاتاس).",
    ),
    { parentSlug: "footwear", icon: "espadrille", sortOrder: 1 },
  ),
  node(
    "indoor-slippers",
    tx("Indoor Slippers", "Zapatillas de casa", "Pantoffels", "Hausschuhe", "نعال منزلية"),
    tx(
      "Soft indoor slippers with a natural jute sole.",
      "Zapatillas de casa suaves con suela de yute natural.",
      "Zachte pantoffels met een natuurlijke jutezool.",
      "Weiche Hausschuhe mit natürlicher Jutesohle.",
      "نعال منزلية ناعمة بنعل جوت طبيعي.",
    ),
    { parentSlug: "footwear", icon: "slipper", sortOrder: 2 },
  ),
  node(
    "fashion-accessories",
    tx("Accessories", "Accesorios", "Accessoires", "Accessoires", "إكسسوارات"),
    tx(
      "Woven belts and sun hats in natural fibre.",
      "Cinturones tejidos y sombreros de fibra natural.",
      "Geweven riemen en zonhoeden van natuurlijke vezel.",
      "Gewebte Gürtel und Sonnenhüte aus Naturfaser.",
      "أحزمة منسوجة وقبعات شمس من الألياف الطبيعية.",
    ),
    { parentSlug: "fashion-apparel-footwear", icon: "accessory", sortOrder: 2 },
  ),
  node(
    "woven-belts",
    tx("Woven Belts", "Cinturones tejidos", "Geweven riemen", "Gewebte Gürtel", "أحزمة منسوجة"),
    tx(
      "Braided and woven jute belts for summer wardrobes.",
      "Cinturones de yute trenzados y tejidos para el armario de verano.",
      "Gevlochten en geweven jute riemen voor de zomerwardrobe.",
      "Geflochtene und gewebte Jute-Gürtel für die Sommergarderobe.",
      "أحزمة جوت مضفرة ومنسوجة لخزانة الصيف.",
    ),
    { parentSlug: "fashion-accessories", icon: "belt", sortOrder: 1 },
  ),
  node(
    "sun-hats",
    tx("Sun Hats", "Sombreros de sol", "Zonhoeden", "Sonnenhüte", "قبعات الشمس"),
    tx(
      "Wide-brim sun hats in woven jute for coastal summers.",
      "Sombreros de ala ancha de yute tejido para el verano en la costa.",
      "Brede zonhoeden van geweven jute voor zomers aan de kust.",
      "Jute-Sonnenhüte mit breiter Krempe für Küstensommer.",
      "قبعات شمس عريضة الحافة من الجوت المنسوج لصيف الساحل.",
    ),
    { parentSlug: "fashion-accessories", icon: "hat", sortOrder: 2 },
  ),

  node(
    "gardening-industrial-supplies",
    tx(
      "Gardening & Industrial Supplies",
      "Jardinería y suministros industriales",
      "Tuinieren en industriële benodigdheden",
      "Garten- und Industriebedarf",
      "مستلزمات الحدائق والصناعة",
    ),
    tx(
      "Twine, root-ball netting, geotextiles, and furniture webbing.",
      "Cuerda, mallas para cepellón, geotextiles y cinchas para muebles.",
      "Touw, kluitnetten, geotextiel en meubelband.",
      "Garn, Ballennetze, Geotextilien und Möbelgurte.",
      "خيوط وشبك كرات الجذور وجيوتكستيل وأشرطة أثاث.",
    ),
    { icon: "garden", image: MAIN_IMAGES["gardening-industrial-supplies"], sortOrder: 5 },
  ),
  node(
    "horticulture",
    tx("Horticulture", "Horticultura", "Tuinbouw", "Gartenbau", "بستنة"),
    tx(
      "Jute twine, rope, and root-ball netting for nurseries and vineyards.",
      "Cuerda de yute y mallas para cepellón en viveros y viñedos.",
      "Jutetouw en kluitnetten voor kwekerijen en wijngaarden.",
      "Jutegarn und Ballennetze für Baumschulen und Weinberge.",
      "خيوط جوت وشبك كرات الجذور للمشاتل والكروم.",
    ),
    { parentSlug: "gardening-industrial-supplies", icon: "plant", sortOrder: 1 },
  ),
  node(
    "jute-twine-rope",
    tx("Jute Twine & Rope", "Cuerda y bramante de yute", "Jutetouw en -koord", "Jutegarn & -seil", "خيوط وحبال الجوت"),
    tx(
      "Used heavily in vineyards for tying vines.",
      "Muy usada en viñedos para atar las vides.",
      "Wordt veel gebruikt in wijngaarden om ranken te binden.",
      "Wird in Weinbergen häufig zum Anbinden der Reben verwendet.",
      "تُستخدم بكثافة في الكروم لربط العنب.",
    ),
    { parentSlug: "horticulture", icon: "twine", sortOrder: 1 },
  ),
  node(
    "root-ball-netting",
    tx(
      "Root Ball Netting",
      "Malla para cepellón",
      "Kluitnetten",
      "Ballennetze",
      "شبك كرة الجذور",
    ),
    tx(
      "Biodegradable netting for nurseries and transplanting.",
      "Malla biodegradable para viveros y trasplantes.",
      "Biologisch afbreekbaar net voor kwekerijen en verplanten.",
      "Biologisch abbaubares Netz für Baumschulen und das Umpflanzen.",
      "شبك قابل للتحلل للمشاتل ونقل الشتلات.",
    ),
    { parentSlug: "horticulture", icon: "netting", sortOrder: 2 },
  ),
  node(
    "construction-landscaping",
    tx(
      "Construction & Landscaping",
      "Construcción y paisajismo",
      "Bouw en landschapsarchitectuur",
      "Bau & Landschaftsbau",
      "إنشاء وتنسيق حدائق",
    ),
    tx(
      "Geotextiles for erosion control and webbing for furniture making.",
      "Geotextiles para control de erosión y cinchas para fabricación de muebles.",
      "Geotextiel voor erosiebestrijding en band voor meubelproductie.",
      "Geotextilien zur Erosionskontrolle und Gurte für die Möbelherstellung.",
      "جيوتكستيل لمكافحة التعرية وأشرطة لصناعة الأثاث.",
    ),
    { parentSlug: "gardening-industrial-supplies", icon: "industrial", sortOrder: 2 },
  ),
  node(
    "geotextiles",
    tx("Geotextiles", "Geotextiles", "Geotextiel", "Geotextilien", "جيوتكستيل"),
    tx(
      "Jute geotextiles for soil erosion control.",
      "Geotextiles de yute para el control de la erosión del suelo.",
      "Jute geotextiel voor bodemerosiebestrijding.",
      "Jute-Geotextilien zur Bodenerosionskontrolle.",
      "جيوتكستيل الجوت لمكافحة تعرية التربة.",
    ),
    { parentSlug: "construction-landscaping", icon: "geo", sortOrder: 1 },
  ),
  node(
    "furniture-webbing",
    tx(
      "Webbing for furniture making",
      "Cinchas para fabricación de muebles",
      "Band voor meubelproductie",
      "Gurte für die Möbelherstellung",
      "أشرطة لصناعة الأثاث",
    ),
    tx(
      "Strong woven webbing used in upholstery and furniture frames.",
      "Cinchas tejidas resistentes para tapicería y estructuras de muebles.",
      "Sterk geweven band voor bekleding en meubelconstructies.",
      "Starkes gewebtes Gurtband für Polsterung und Möbelgestelle.",
      "أشرطة منسوجة متينة للتنجيد وهياكل الأثاث.",
    ),
    { parentSlug: "construction-landscaping", icon: "webbing", sortOrder: 2 },
  ),
];

export const categoryRootSlug = (slug: string): string => {
  const bySlug = new Map(CATEGORY_SEEDS.map((item) => [item.slug, item]));
  let current = bySlug.get(slug);
  while (current?.parentSlug) {
    current = bySlug.get(current.parentSlug);
  }
  return current?.slug ?? slug;
};

export const resolveCategorySlug = (slug?: string | null): string | undefined => {
  if (!slug) return undefined;
  if (CATEGORY_SEEDS.some((item) => item.slug === slug)) return slug;
  return CATEGORY_SLUG_ALIASES[slug];
};
