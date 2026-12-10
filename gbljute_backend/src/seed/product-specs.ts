import type { ProductSize } from "../models/product.model.js";
import type { LocaleMap } from "../constants/locales.js";

const tx = (en: string, es: string, nl: string, de: string, ar: string): LocaleMap => ({
  en,
  es,
  nl,
  de,
  ar,
});

export type ProductSpec = {
  title: LocaleMap;
  description: LocaleMap;
  categorySlug: string;
  isFeatured?: boolean;
  isActive?: boolean;
  isNewArrival?: boolean;
  basePrice: number;
  stockMode?: "normal" | "low" | "out" | "high" | "budget";
  colors: string[];
  sizes: ProductSize[];
  weight?: number;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  dimensions?: string;
  materials: LocaleMap;
  specifications: LocaleMap;
  manufacturer: LocaleMap;
  hsCode?: string;
  isCustomizable?: boolean;
  unitType?: "piece" | "set" | "dozen";
  unitsPerBox?: number;
  cbmPerUnit?: number;
  isB2B?: boolean;
  isB2C?: boolean;
  minimumOrderQty?: number;
  countryOfOrigin?: string;
};

const artisan = tx(
  "GBL Jute Artisans",
  "Artesanos GBL Jute",
  "GBL Jute Ambachtslieden",
  "GBL Jute Handwerker",
  "حرفيو GBL Jute",
);

/** Five complete catalogue products with every supported locale filled. */
export const PRODUCT_SPECS: ProductSpec[] = [
  {
    title: tx(
      "Market Day Jute Tote",
      "Tote de Yute para el Mercado",
      "Jute Shopper voor Marktdag",
      "Jute-Shopper für den Markt",
      "حقيبة جوت ليوم السوق",
    ),
    description: tx(
      "A spacious and sturdy tote bag made from double-woven jute. Features reinforced handles and a flat bottom for stability. Perfect for groceries, farmers markets, or everyday carry.",
      "Un bolso tote espacioso y resistente hecho de yute de doble tejido. Asas reforzadas y fondo plano para estabilidad. Perfecto para compras, mercados o uso diario.",
      "Een ruime, stevige shopper van dubbelgeweven jute. Met versterkte hengsels en een vlakke bodem. Ideaal voor boodschappen, de markt of dagelijks gebruik.",
      "Eine geräumige, stabile Shopper-Tasche aus doppelt gewebter Jute. Verstärkte Henkel und flacher Boden für Standfestigkeit. Ideal für Einkauf, Markt oder den Alltag.",
      "حقيبة توت واسعة ومتينة من الجوت المنسوج مزدوجاً. مقابض معززة وقاعدة مسطحة للثبات. مثالية للتسوق والأسواق أو الاستخدام اليومي.",
    ),
    categorySlug: "tote-bags",
    isFeatured: true,
    isNewArrival: true,
    stockMode: "high",
    basePrice: 35,
    colors: ["Natural", "Brown", "Black"],
    sizes: ["ONE"],
    weight: 280,
    widthCm: 40,
    heightCm: 35,
    depthCm: 15,
    dimensions: "40×35×15 cm",
    materials: tx(
      "Double-woven jute, cotton lining",
      "Yute de doble tejido, forro de algodón",
      "Dubbelgeweven jute, katoenen voering",
      "Doppelt gewebte Jute, Baumwollfutter",
      "جوت منسوج مزدوج، بطانة قطنية",
    ),
    specifications: tx(
      "Reinforced handles, holds 15kg",
      "Asas reforzadas, soporta 15kg",
      "Versterkte hengsels, draagt 15 kg",
      "Verstärkte Henkel, trägt 15 kg",
      "مقابض معززة، تتحمل 15 كغ",
    ),
    manufacturer: artisan,
    hsCode: "630510",
    isCustomizable: true,
    unitType: "piece",
    unitsPerBox: 50,
    isB2B: true,
    isB2C: true,
    minimumOrderQty: 50,
    countryOfOrigin: "Bangladesh",
  },
  {
    title: tx(
      "Entryway Natural Jute Mat",
      "Felpudo Natural de Yute para Entrada",
      "Natuurlijke Jute Entree Mat",
      "Natürliche Jute-Fußmatte für den Eingang",
      "حصيرة جوت طبيعية للمدخل",
    ),
    description: tx(
      "A thick, durable doormat made from tightly woven jute. Perfect for entryways and hallways, it traps dirt effectively while adding a rustic natural charm.",
      "Un felpudo grueso y duradero hecho de yute tejido apretado. Perfecto para entradas y pasillos, atrapa la suciedad de forma efectiva añadiendo un encanto rústico natural.",
      "Een dikke, duurzame deurmat van strak geweven jute. Ideaal voor entrees en gangen: vangt vuil op en voegt rustieke, natuurlijke charme toe.",
      "Eine dicke, langlebige Fußmatte aus fest gewebter Jute. Ideal für Eingänge und Flure: fängt Schmutz auf und bringt rustikalen, natürlichen Charme.",
      "حصيرة باب سميكة ومتينة من الجوت المنسوج بإحكام. مثالية للمداخل والممرات، تحجز الأوساخ وتضفي لمسة ريفية طبيعية.",
    ),
    categorySlug: "welcome-mats-doormats",
    isFeatured: true,
    isNewArrival: true,
    basePrice: 28,
    colors: ["Natural", "Brown", "Black"],
    sizes: ["S", "M", "L"],
    weight: 800,
    widthCm: 60,
    heightCm: 90,
    depthCm: 2,
    dimensions: "60x90x2 cm",
    materials: tx(
      "Dense woven jute, anti-slip latex backing",
      "Yute denso tejido, respaldo antideslizante de látex",
      "Dichtgeweven jute, antislip latex backing",
      "Dicht gewebte Jute, rutschfeste Latexrückseite",
      "جوت كثيف النسج، ظهر لاتكس مانع للانزلاق",
    ),
    specifications: tx(
      "Indoor/outdoor use, shake to clean",
      "Uso interior/exterior, sacudir para limpiar",
      "Binnen/buiten gebruik, uitschudden om te reinigen",
      "Innen-/Außenbereich, zum Reinigen ausschütteln",
      "للاستخدام الداخلي/الخارجي، يُنظف بالرج",
    ),
    manufacturer: artisan,
    hsCode: "570220",
    isCustomizable: false,
    unitType: "piece",
    unitsPerBox: 20,
    isB2B: true,
    isB2C: true,
    minimumOrderQty: 20,
    countryOfOrigin: "Bangladesh",
  },
  {
    title: tx(
      "Braided Jute Wall Circle",
      "Círculo Trenzado de Yute para Pared",
      "Gevlochten Jute Wandcirkel",
      "Geflochtener Jute-Wandkreis",
      "دائرة جوت مضفرة للجدار",
    ),
    description: tx(
      "A hand-braided circular wall hanging crafted from natural jute fibers. The intricate braiding pattern adds organic texture to any living space. Each piece is unique with subtle variations in tone.",
      "Un colgante circular trenzado a mano con fibras naturales de yute. El patrón de trenzado añade textura orgánica a cualquier espacio. Cada pieza es única con sutiles variaciones de tono.",
      "Een handgevlochten ronde wandhanger van natuurlijke jutevezels. Het vlechtpatroon voegt organische textuur toe. Elk stuk is uniek met subtiele toonverschillen.",
      "Ein handgeflochtener runder Wandbehang aus natürlichen Jutefasern. Das Flechtmuster bringt organische Textur in den Raum. Jedes Stück ist einzigartig mit feinen Tonunterschieden.",
      "معلقة جدارية دائرية مضفرة يدوياً من ألياف الجوت الطبيعية. نمط الضفر يضيف ملمساً عضوياً لأي مساحة معيشة. كل قطعة فريدة بتدرجات لونية خفيفة.",
    ),
    categorySlug: "hammocks-macrame",
    isFeatured: true,
    isNewArrival: true,
    basePrice: 45,
    colors: ["Natural", "Brown"],
    sizes: ["ONE"],
    weight: 350,
    widthCm: 45,
    heightCm: 45,
    depthCm: 3,
    dimensions: "45×45×3 cm",
    materials: tx(
      "100% natural jute fiber",
      "Fibra de yute 100% natural",
      "100% natuurlijke jutevezel",
      "100% natürliche Jutefaser",
      "ألياف جوت طبيعية 100%",
    ),
    specifications: tx(
      "Handwoven, wall mount hook included",
      "Tejido a mano, gancho de pared incluido",
      "Handgeweven, ophanghaak inbegrepen",
      "Handgewebt, Wandhaken inklusive",
      "منسوج يدوياً، خطاف جداري مرفق",
    ),
    manufacturer: artisan,
    hsCode: "460219",
    isCustomizable: false,
    unitType: "piece",
    unitsPerBox: 12,
    isB2B: true,
    isB2C: true,
    minimumOrderQty: 12,
    countryOfOrigin: "Bangladesh",
  },
  {
    title: tx(
      "Wide Beach Carryall",
      "Bolso Grande de Playa de Yute",
      "Ruime Jute Strandtas",
      "Große Jute-Strandtasche",
      "حقيبة شاطئ جوت واسعة",
    ),
    description: tx(
      "An oversized jute beach bag with extra-wide handles for comfortable shoulder carry. Interior lined with water-resistant fabric to protect from sand and splashes.",
      "Un bolso de playa de yute de gran tamaño con asas extra anchas para llevar cómodamente al hombro. Interior forrado con tela resistente al agua para proteger de la arena.",
      "Een oversized jute strandtas met extra brede hengsels voor comfortabel schouderdragen. Binnenkant bekleed met waterafstotende stof tegen zand en spatten.",
      "Eine übergroße Jute-Strandtasche mit extra breiten Henkeln zum bequemen Tragen auf der Schulter. Innen mit wasserabweisendem Stoff gegen Sand und Spritzer gefüttert.",
      "حقيبة شاطئ جوت كبيرة بمقابض عريضة مريحة للكتف. البطانة مقاومة للماء لتحمي من الرمل والرش.",
    ),
    categorySlug: "beach-bags",
    isFeatured: true,
    isNewArrival: true,
    basePrice: 42,
    colors: ["Natural", "Blue"],
    sizes: ["ONE"],
    weight: 380,
    widthCm: 55,
    heightCm: 38,
    depthCm: 20,
    dimensions: "55×38×20 cm",
    materials: tx(
      "Jute exterior, waterproof polyester lining",
      "Exterior de yute, forro de poliéster impermeable",
      "Jute buitenkant, waterdicht polyester voering",
      "Jute-Außenmaterial, wasserdichtes Polyesterfutter",
      "خارج من الجوت، بطانة بوليستر مقاومة للماء",
    ),
    specifications: tx(
      "Inner zip pocket, sand-resistant base",
      "Bolsillo interior con cremallera, base resistente a la arena",
      "Binnenzak met rits, zandbestendige bodem",
      "Innenfach mit Reißverschluss, sandresistente Basis",
      "جيب داخلي بسحّاب، قاعدة مقاومة للرمل",
    ),
    manufacturer: artisan,
    hsCode: "630510",
    isCustomizable: true,
    unitType: "piece",
    unitsPerBox: 40,
    isB2B: true,
    isB2C: true,
    minimumOrderQty: 40,
    countryOfOrigin: "Bangladesh",
  },
  {
    title: tx(
      "Woven Jute Placemat Set (4 pcs)",
      "Juego de Individuales de Yute Tejido (4 uds)",
      "Geweven Jute Placematset (4 stuks)",
      "Gewebtes Jute-Platzset (4 Stück)",
      "طقم مفارش جوت منسوجة (4 قطع)",
    ),
    description: tx(
      "A set of four hand-woven jute placemats with a tight weave that protects surfaces from heat and stains. Each mat has a clean oval edge for an elegant table setting.",
      "Un juego de cuatro individuales de yute tejidos a mano con tejido apretado que protege las superficies del calor y las manchas. Cada uno tiene un borde ovalado limpio.",
      "Een set van vier handgeweven jute placemats met strakke binding die oppervlakken beschermt tegen hitte en vlekken. Elk matje heeft een strakke ovale rand.",
      "Ein Set aus vier handgewebten Jute-Platzsets mit dichter Bindung, das Flächen vor Hitze und Flecken schützt. Jede Matte hat eine klare ovale Kante.",
      "طقم من أربعة مفارش جوت منسوجة يدوياً بنسيج محكم يحمي الأسطح من الحرارة والبقع. لكل مفرش حافة بيضاوية أنيقة.",
    ),
    categorySlug: "placemats-table-runners",
    basePrice: 18,
    colors: ["Natural", "Brown"],
    sizes: ["ONE"],
    weight: 400,
    widthCm: 45,
    heightCm: 32,
    depthCm: 0.4,
    dimensions: "45x32 cm",
    materials: tx(
      "Tight-woven jute fiber",
      "Fibra de yute de tejido apretado",
      "Strak geweven jutevezel",
      "Fest gewebte Jutefaser",
      "ألياف جوت متماسكة النسج",
    ),
    specifications: tx(
      "Set of 4, heat resistant to 120°C",
      "Juego de 4, resistente al calor hasta 120°C",
      "Set van 4, hittebestendig tot 120°C",
      "Set aus 4, hitzebeständig bis 120°C",
      "طقم من 4، يتحمل الحرارة حتى 120°م",
    ),
    manufacturer: artisan,
    hsCode: "630510",
    isCustomizable: false,
    unitType: "set",
    unitsPerBox: 24,
    isB2B: true,
    isB2C: true,
    minimumOrderQty: 24,
    countryOfOrigin: "Bangladesh",
  },
];
