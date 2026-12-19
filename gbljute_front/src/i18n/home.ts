import type { AppLocale } from "@/i18n/locales";

/**
 * Home page section copy (services, families, process, customization, tools,
 * catalogue band and final call to action) in all five site languages.
 * Spanish, Dutch, German and Arabic are drafts: have a native speaker review them.
 */
export type FamilySlug =
  | "bags"
  | "tote-bags"
  | "rugs"
  | "seagrass-home-decor"
  | "jute-home-decor";

export type ServiceKey =
  | "catalogue"
  | "book"
  | "customize"
  | "quote"
  | "calculator"
  | "account";

type HomeCopy = {
  services: {
    kicker: string;
    title: string;
    intro: string;
    items: Record<ServiceKey, { title: string; text: string }>;
  };
  families: {
    kicker: string;
    title: string;
    view: string;
    count: (n: number) => string;
    items: Record<FamilySlug, { name: string; text: string }>;
  };
  process: {
    kicker: string;
    title: string;
    steps: { title: string; text: string }[];
  };
  customize: {
    kicker: string;
    title: string;
    intro: string;
    options: string[];
    note: string;
    cta: string;
    secondary: string;
  };
  tools: {
    kicker: string;
    title: string;
    intro: string;
    points: string[];
    disclaimer: string;
    cta: string;
  };
  catalogue: {
    title: string;
    text: string;
    book: string;
    pdf: string;
  };
  proof: {
    kicker: string;
    intro: string;
    view: string;
  };
  journal: {
    kicker: string;
    intro: string;
  };
  final: {
    title: string;
    text: string;
    quote: string;
    register: string;
  };
};

const en: HomeCopy = {
  services: {
    kicker: "Services",
    title: "What we do for you",
    intro: "Everything a wholesale buyer needs, from the first look to the shipment.",
    items: {
      catalogue: { title: "Browse the catalogue", text: "All product families with specifications, sizes and SKU details." },
      book: { title: "Flip-book and PDF", text: "Leaf through the catalogue online or download it as a PDF." },
      customize: { title: "Customize your product", text: "Change size, colour, parts, print or logo on customizable products." },
      quote: { title: "Request a quotation", text: "Send your products and quantities. We reply with a quotation." },
      calculator: { title: "CBM and landed-cost calculator", text: "Estimate CBM, container fill and landed cost before you order." },
      account: { title: "Wholesale buyer account", text: "Register your company and follow your quotations in one place." },
    },
  },
  families: {
    kicker: "Product families",
    title: "What we make",
    view: "View products",
    count: (n) => `${n} ${n === 1 ? "product" : "products"}`,
    items: {
      bags: { name: "Bags", text: "Jute bags for fashion, promotion and everyday use." },
      "tote-bags": { name: "Tote bags", text: "Reusable jute totes for retail and branded merchandise." },
      rugs: { name: "Rugs", text: "Jute and seagrass rugs: braided, woven, round and runners." },
      "seagrass-home-decor": { name: "Seagrass home décor", text: "Baskets, planters, food buckets and storage." },
      "jute-home-decor": { name: "Jute home décor", text: "Organizers, tableware and woven accents." },
    },
  },
  process: {
    kicker: "How it works",
    title: "From idea to shipment in five steps",
    steps: [
      { title: "Choose", text: "Pick products from the catalogue or send us your own idea." },
      { title: "Customize", text: "Set size, colour and materials, and add your logo or print." },
      { title: "Request a quotation", text: "Send your list. We reply with price and lead time." },
      { title: "Approve a sample or proof", text: "Check a sample or a digital proof before production starts." },
      { title: "Production and shipping", text: "We produce, pack and ship your order." },
    ],
  },
  customize: {
    kicker: "Made for your brand",
    title: "Customize what you sell",
    intro: "On customizable products you can change:",
    options: ["Size", "Colour", "Material and finish", "Handles, lining and closures", "Print and logo", "Your own design file"],
    note: "Available options depend on the product.",
    cta: "Start customizing",
    secondary: "Ask about a custom product",
  },
  tools: {
    kicker: "Tools for importers",
    title: "Plan your import before you order",
    intro: "Use the calculator to see what an order means for your logistics and costs.",
    points: [
      "Cartons and CBM from the carton size",
      "Container fill for 20′ and 40′ containers",
      "Sea or air freight",
      "Landed cost with insurance, duty and VAT",
    ],
    disclaimer: "All results are estimates, not a quotation.",
    cta: "Open the calculator",
  },
  catalogue: {
    title: "Take the catalogue with you",
    text: "Browse the flip-book online or download the full catalogue as a PDF.",
    book: "Open the flip-book",
    pdf: "Download PDF",
  },
  proof: {
    kicker: "Certificates",
    intro: "Open any certificate to see the full document.",
    view: "View certificate",
  },
  journal: {
    kicker: "Journal",
    intro: "Notes on materials, care and sourcing from our team.",
  },
  final: {
    title: "Sourcing jute or seagrass products for your business?",
    text: "Register your company or send us your product list. We reply with a quotation.",
    quote: "Request a quotation",
    register: "Register as a buyer",
  },
};

const es: HomeCopy = {
  services: {
    kicker: "Servicios",
    title: "Lo que hacemos por usted",
    intro: "Todo lo que necesita un comprador mayorista, desde el primer vistazo hasta el envío.",
    items: {
      catalogue: { title: "Explorar el catálogo", text: "Todas las familias de productos con especificaciones, medidas y SKU." },
      book: { title: "Catálogo hojeable y PDF", text: "Hojee el catálogo en línea o descárguelo en PDF." },
      customize: { title: "Personalice su producto", text: "Cambie medidas, color, piezas, impresión o logotipo en los productos personalizables." },
      quote: { title: "Solicitar un presupuesto", text: "Envíe sus productos y cantidades. Le respondemos con un presupuesto." },
      calculator: { title: "Calculadora de CBM y coste de importación", text: "Calcule CBM, ocupación del contenedor y coste final antes de pedir." },
      account: { title: "Cuenta de comprador mayorista", text: "Registre su empresa y siga sus presupuestos en un solo lugar." },
    },
  },
  families: {
    kicker: "Familias de productos",
    title: "Lo que fabricamos",
    view: "Ver productos",
    count: (n) => `${n} ${n === 1 ? "producto" : "productos"}`,
    items: {
      bags: { name: "Bolsos", text: "Bolsos de yute para moda, promoción y uso diario." },
      "tote-bags": { name: "Bolsos tote", text: "Totes de yute reutilizables para comercio y merchandising de marca." },
      rugs: { name: "Alfombras", text: "Alfombras de yute y seagrass: trenzadas, tejidas, redondas y de pasillo." },
      "seagrass-home-decor": { name: "Decoración de seagrass", text: "Cestas, maceteros, cubos y almacenaje." },
      "jute-home-decor": { name: "Decoración de yute", text: "Organizadores, menaje y accesorios tejidos." },
    },
  },
  process: {
    kicker: "Cómo funciona",
    title: "De la idea al envío en cinco pasos",
    steps: [
      { title: "Elija", text: "Escoja productos del catálogo o envíenos su propia idea." },
      { title: "Personalice", text: "Defina medidas, color y materiales, y añada su logotipo o impresión." },
      { title: "Solicite un presupuesto", text: "Envíe su lista. Le respondemos con precio y plazo de entrega." },
      { title: "Apruebe una muestra o prueba", text: "Revise una muestra o una prueba digital antes de iniciar la producción." },
      { title: "Producción y envío", text: "Fabricamos, embalamos y enviamos su pedido." },
    ],
  },
  customize: {
    kicker: "Hecho para su marca",
    title: "Personalice lo que vende",
    intro: "En los productos personalizables puede cambiar:",
    options: ["Medidas", "Color", "Material y acabado", "Asas, forro y cierres", "Impresión y logotipo", "Su propio archivo de diseño"],
    note: "Las opciones disponibles dependen del producto.",
    cta: "Empezar a personalizar",
    secondary: "Consultar un producto a medida",
  },
  tools: {
    kicker: "Herramientas para importadores",
    title: "Planifique su importación antes de pedir",
    intro: "Use la calculadora para ver lo que supone un pedido para su logística y sus costes.",
    points: [
      "Cajas y CBM a partir de la medida de la caja",
      "Ocupación de contenedores de 20′ y 40′",
      "Flete marítimo o aéreo",
      "Coste de importación con seguro, aranceles e IVA",
    ],
    disclaimer: "Todos los resultados son estimaciones, no un presupuesto.",
    cta: "Abrir la calculadora",
  },
  catalogue: {
    title: "Llévese el catálogo",
    text: "Hojee el catálogo en línea o descargue el catálogo completo en PDF.",
    book: "Abrir el catálogo hojeable",
    pdf: "Descargar PDF",
  },
  proof: {
    kicker: "Certificados",
    intro: "Abra cualquier certificado para ver el documento completo.",
    view: "Ver certificado",
  },
  journal: {
    kicker: "Artículos",
    intro: "Notas de nuestro equipo sobre materiales, cuidado y abastecimiento.",
  },
  final: {
    title: "¿Busca productos de yute o seagrass para su empresa?",
    text: "Registre su empresa o envíenos su lista de productos. Le respondemos con un presupuesto.",
    quote: "Solicitar un presupuesto",
    register: "Registrarse como comprador",
  },
};

const nl: HomeCopy = {
  services: {
    kicker: "Diensten",
    title: "Wat wij voor u doen",
    intro: "Alles wat een groothandelskoper nodig heeft, van de eerste blik tot de verzending.",
    items: {
      catalogue: { title: "Blader door de catalogus", text: "Alle productfamilies met specificaties, maten en SKU-gegevens." },
      book: { title: "Bladercatalogus en pdf", text: "Blader online door de catalogus of download hem als pdf." },
      customize: { title: "Personaliseer uw product", text: "Pas maat, kleur, onderdelen, bedrukking of logo aan bij personaliseerbare producten." },
      quote: { title: "Offerte aanvragen", text: "Stuur uw producten en aantallen. Wij antwoorden met een offerte." },
      calculator: { title: "CBM- en kostprijscalculator", text: "Schat CBM, containervulling en totale importkosten voordat u bestelt." },
      account: { title: "Groothandelsaccount", text: "Registreer uw bedrijf en volg uw offertes op één plek." },
    },
  },
  families: {
    kicker: "Productfamilies",
    title: "Wat wij maken",
    view: "Bekijk producten",
    count: (n) => `${n} ${n === 1 ? "product" : "producten"}`,
    items: {
      bags: { name: "Tassen", text: "Juten tassen voor mode, promotie en dagelijks gebruik." },
      "tote-bags": { name: "Totebags", text: "Herbruikbare juten totes voor retail en merchandise." },
      rugs: { name: "Vloerkleden", text: "Vloerkleden van jute en zeegras: gevlochten, geweven, rond en lopers." },
      "seagrass-home-decor": { name: "Zeegras woondecoratie", text: "Manden, plantenbakken, emmers en opbergers." },
      "jute-home-decor": { name: "Jute woondecoratie", text: "Organizers, tafelgerei en geweven accessoires." },
    },
  },
  process: {
    kicker: "Hoe het werkt",
    title: "Van idee tot verzending in vijf stappen",
    steps: [
      { title: "Kies", text: "Kies producten uit de catalogus of stuur ons uw eigen idee." },
      { title: "Personaliseer", text: "Bepaal maat, kleur en materialen en voeg uw logo of bedrukking toe." },
      { title: "Vraag een offerte aan", text: "Stuur uw lijst. Wij antwoorden met prijs en levertijd." },
      { title: "Keur een sample of proef goed", text: "Controleer een sample of digitale proef voordat de productie start." },
      { title: "Productie en verzending", text: "Wij produceren, verpakken en verzenden uw bestelling." },
    ],
  },
  customize: {
    kicker: "Gemaakt voor uw merk",
    title: "Personaliseer wat u verkoopt",
    intro: "Bij personaliseerbare producten kunt u aanpassen:",
    options: ["Maat", "Kleur", "Materiaal en afwerking", "Hengsels, voering en sluitingen", "Bedrukking en logo", "Uw eigen ontwerpbestand"],
    note: "De beschikbare opties hangen af van het product.",
    cta: "Begin met personaliseren",
    secondary: "Vraag naar een maatwerkproduct",
  },
  tools: {
    kicker: "Tools voor importeurs",
    title: "Plan uw import voordat u bestelt",
    intro: "Gebruik de calculator om te zien wat een bestelling betekent voor uw logistiek en kosten.",
    points: [
      "Dozen en CBM op basis van de doosmaat",
      "Containervulling voor 20′- en 40′-containers",
      "Zee- of luchtvracht",
      "Importkosten met verzekering, invoerrechten en btw",
    ],
    disclaimer: "Alle resultaten zijn schattingen, geen offerte.",
    cta: "Open de calculator",
  },
  catalogue: {
    title: "Neem de catalogus mee",
    text: "Blader online door de catalogus of download de volledige catalogus als pdf.",
    book: "Open de bladercatalogus",
    pdf: "Download pdf",
  },
  proof: {
    kicker: "Certificaten",
    intro: "Open een certificaat om het volledige document te bekijken.",
    view: "Certificaat bekijken",
  },
  journal: {
    kicker: "Artikelen",
    intro: "Notities van ons team over materialen, onderhoud en inkoop.",
  },
  final: {
    title: "Op zoek naar jute- of zeegrasproducten voor uw bedrijf?",
    text: "Registreer uw bedrijf of stuur ons uw productlijst. Wij antwoorden met een offerte.",
    quote: "Offerte aanvragen",
    register: "Registreer als koper",
  },
};

const de: HomeCopy = {
  services: {
    kicker: "Leistungen",
    title: "Was wir für Sie tun",
    intro: "Alles, was ein Großhandelskäufer braucht – vom ersten Blick bis zum Versand.",
    items: {
      catalogue: { title: "Katalog durchsuchen", text: "Alle Produktfamilien mit Spezifikationen, Größen und SKU-Angaben." },
      book: { title: "Blätterkatalog und PDF", text: "Blättern Sie online durch den Katalog oder laden Sie ihn als PDF herunter." },
      customize: { title: "Produkt individualisieren", text: "Ändern Sie Größe, Farbe, Teile, Druck oder Logo bei individualisierbaren Produkten." },
      quote: { title: "Angebot anfordern", text: "Senden Sie Produkte und Mengen. Wir antworten mit einem Angebot." },
      calculator: { title: "CBM- und Einstandskostenrechner", text: "Schätzen Sie CBM, Containerauslastung und Einstandskosten vor der Bestellung." },
      account: { title: "Großhandelskonto", text: "Registrieren Sie Ihr Unternehmen und verfolgen Sie Ihre Angebote an einem Ort." },
    },
  },
  families: {
    kicker: "Produktfamilien",
    title: "Was wir herstellen",
    view: "Produkte ansehen",
    count: (n) => `${n} ${n === 1 ? "Produkt" : "Produkte"}`,
    items: {
      bags: { name: "Taschen", text: "Jutetaschen für Mode, Werbung und den Alltag." },
      "tote-bags": { name: "Tote Bags", text: "Wiederverwendbare Jute-Totes für Handel und Markenartikel." },
      rugs: { name: "Teppiche", text: "Teppiche aus Jute und Seegras: geflochten, gewebt, rund und Läufer." },
      "seagrass-home-decor": { name: "Wohndeko aus Seegras", text: "Körbe, Pflanzgefäße, Eimer und Aufbewahrung." },
      "jute-home-decor": { name: "Wohndeko aus Jute", text: "Organizer, Tischaccessoires und gewebte Akzente." },
    },
  },
  process: {
    kicker: "So funktioniert es",
    title: "Von der Idee zum Versand in fünf Schritten",
    steps: [
      { title: "Auswählen", text: "Wählen Sie Produkte aus dem Katalog oder senden Sie uns Ihre eigene Idee." },
      { title: "Individualisieren", text: "Legen Sie Größe, Farbe und Material fest und fügen Sie Ihr Logo oder Ihren Druck hinzu." },
      { title: "Angebot anfordern", text: "Senden Sie Ihre Liste. Wir antworten mit Preis und Lieferzeit." },
      { title: "Muster oder Andruck freigeben", text: "Prüfen Sie ein Muster oder einen digitalen Andruck vor Produktionsbeginn." },
      { title: "Produktion und Versand", text: "Wir produzieren, verpacken und versenden Ihre Bestellung." },
    ],
  },
  customize: {
    kicker: "Für Ihre Marke gemacht",
    title: "Individualisieren Sie, was Sie verkaufen",
    intro: "Bei individualisierbaren Produkten können Sie ändern:",
    options: ["Größe", "Farbe", "Material und Finish", "Griffe, Futter und Verschlüsse", "Druck und Logo", "Ihre eigene Designdatei"],
    note: "Die verfügbaren Optionen hängen vom Produkt ab.",
    cta: "Jetzt individualisieren",
    secondary: "Nach einem Sonderprodukt fragen",
  },
  tools: {
    kicker: "Tools für Importeure",
    title: "Planen Sie Ihren Import vor der Bestellung",
    intro: "Mit dem Rechner sehen Sie, was eine Bestellung für Ihre Logistik und Kosten bedeutet.",
    points: [
      "Kartons und CBM aus der Kartongröße",
      "Containerauslastung für 20′- und 40′-Container",
      "See- oder Luftfracht",
      "Einstandskosten mit Versicherung, Zoll und MwSt.",
    ],
    disclaimer: "Alle Ergebnisse sind Schätzungen, kein Angebot.",
    cta: "Rechner öffnen",
  },
  catalogue: {
    title: "Nehmen Sie den Katalog mit",
    text: "Blättern Sie online durch den Katalog oder laden Sie den vollständigen Katalog als PDF herunter.",
    book: "Blätterkatalog öffnen",
    pdf: "PDF herunterladen",
  },
  proof: {
    kicker: "Zertifikate",
    intro: "Öffnen Sie ein Zertifikat, um das vollständige Dokument zu sehen.",
    view: "Zertifikat ansehen",
  },
  journal: {
    kicker: "Artikel",
    intro: "Hinweise unseres Teams zu Materialien, Pflege und Beschaffung.",
  },
  final: {
    title: "Sie suchen Jute- oder Seegrasprodukte für Ihr Unternehmen?",
    text: "Registrieren Sie Ihr Unternehmen oder senden Sie uns Ihre Produktliste. Wir antworten mit einem Angebot.",
    quote: "Angebot anfordern",
    register: "Als Käufer registrieren",
  },
};

const ar: HomeCopy = {
  services: {
    kicker: "الخدمات",
    title: "ما نقدمه لك",
    intro: "كل ما يحتاجه مشتري الجملة، من النظرة الأولى حتى الشحن.",
    items: {
      catalogue: { title: "تصفح الكتالوج", text: "جميع فئات المنتجات مع المواصفات والمقاسات وتفاصيل رموز المنتجات." },
      book: { title: "كتالوج تفاعلي وملف PDF", text: "تصفح الكتالوج عبر الإنترنت أو نزّله كملف PDF." },
      customize: { title: "خصّص منتجك", text: "غيّر المقاس واللون والأجزاء والطباعة أو الشعار في المنتجات القابلة للتخصيص." },
      quote: { title: "اطلب عرض سعر", text: "أرسل المنتجات والكميات، وسنرد عليك بعرض سعر." },
      calculator: { title: "حاسبة الحجم وتكلفة الاستيراد", text: "قدّر الحجم بالمتر المكعب وامتلاء الحاوية وتكلفة الوصول قبل الطلب." },
      account: { title: "حساب مشتري جملة", text: "سجّل شركتك وتابع عروض الأسعار في مكان واحد." },
    },
  },
  families: {
    kicker: "فئات المنتجات",
    title: "ما نصنعه",
    view: "عرض المنتجات",
    count: (n) => `${n} ${n === 1 ? "منتج" : "منتجات"}`,
    items: {
      bags: { name: "الحقائب", text: "حقائب من الجوت للأزياء والترويج والاستخدام اليومي." },
      "tote-bags": { name: "حقائب التسوق", text: "حقائب جوت قابلة لإعادة الاستخدام للبيع بالتجزئة والمنتجات الترويجية." },
      rugs: { name: "السجاد", text: "سجاد من الجوت وعشب البحر: مضفور ومنسوج ودائري وممرات." },
      "seagrass-home-decor": { name: "ديكور منزلي من عشب البحر", text: "سلال وأحواض نباتات ودلاء وحلول تخزين." },
      "jute-home-decor": { name: "ديكور منزلي من الجوت", text: "منظمات وأدوات مائدة ولمسات منسوجة." },
    },
  },
  process: {
    kicker: "كيف نعمل",
    title: "من الفكرة إلى الشحن في خمس خطوات",
    steps: [
      { title: "اختر", text: "اختر منتجات من الكتالوج أو أرسل لنا فكرتك الخاصة." },
      { title: "خصّص", text: "حدّد المقاس واللون والمواد وأضف شعارك أو طباعتك." },
      { title: "اطلب عرض سعر", text: "أرسل قائمتك، وسنرد عليك بالسعر ومدة التسليم." },
      { title: "اعتمد عينة أو نموذجًا", text: "راجع عينة أو نموذجًا رقميًا قبل بدء الإنتاج." },
      { title: "الإنتاج والشحن", text: "ننتج طلبك ونغلفه ونشحنه." },
    ],
  },
  customize: {
    kicker: "مصمم لعلامتك التجارية",
    title: "خصّص ما تبيعه",
    intro: "في المنتجات القابلة للتخصيص يمكنك تغيير:",
    options: ["المقاس", "اللون", "المادة واللمسة النهائية", "المقابض والبطانة والإغلاق", "الطباعة والشعار", "ملف التصميم الخاص بك"],
    note: "تعتمد الخيارات المتاحة على المنتج.",
    cta: "ابدأ التخصيص",
    secondary: "استفسر عن منتج مخصص",
  },
  tools: {
    kicker: "أدوات للمستوردين",
    title: "خطط لاستيرادك قبل الطلب",
    intro: "استخدم الحاسبة لمعرفة ما يعنيه الطلب لخدماتك اللوجستية وتكاليفك.",
    points: [
      "عدد الكراتين والحجم بالمتر المكعب من مقاس الكرتونة",
      "امتلاء حاويات ٢٠ و٤٠ قدمًا",
      "شحن بحري أو جوي",
      "تكلفة الوصول مع التأمين والرسوم الجمركية وضريبة القيمة المضافة",
    ],
    disclaimer: "جميع النتائج تقديرية وليست عرض سعر.",
    cta: "افتح الحاسبة",
  },
  catalogue: {
    title: "خذ الكتالوج معك",
    text: "تصفح الكتالوج التفاعلي عبر الإنترنت أو نزّل الكتالوج الكامل كملف PDF.",
    book: "افتح الكتالوج التفاعلي",
    pdf: "تنزيل PDF",
  },
  proof: {
    kicker: "الشهادات",
    intro: "افتح أي شهادة لعرض المستند كاملاً.",
    view: "عرض الشهادة",
  },
  journal: {
    kicker: "مقالات",
    intro: "ملاحظات من فريقنا حول المواد والعناية والتوريد.",
  },
  final: {
    title: "هل تبحث عن منتجات من الجوت أو عشب البحر لشركتك؟",
    text: "سجّل شركتك أو أرسل لنا قائمة منتجاتك، وسنرد عليك بعرض سعر.",
    quote: "اطلب عرض سعر",
    register: "سجّل كمشترٍ",
  },
};

export const HOME_COPY: Record<AppLocale, HomeCopy> = { en, es, nl, de, ar };

export const homeCopy = (language: string): HomeCopy =>
  HOME_COPY[language as AppLocale] ?? en;
