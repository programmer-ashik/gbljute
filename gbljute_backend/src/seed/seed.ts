import mongoose from "mongoose";
import { connectDatabase } from "../config/database.js";
import logger from "../config/logger.js";
import { User } from "../models/user.model.js";
import { Category } from "../models/category.model.js";
import { Product } from "../models/product.model.js";
import { Cart } from "../models/cart.model.js";
import { Order, OrderStatus, PaymentMethod, PaymentStatus } from "../models/order.model.js";
import { Review } from "../models/review.model.js";
import { Wishlist } from "../models/wishlist.model.js";
import { StockHistory, StockHistoryType } from "../models/stock-history.model.js";
import { NotificationLog } from "../models/notification-log.model.js";
import { slugify } from "../utils/slug.js";
import { cbmFromCm } from "../utils/cbm.js";
import { calculateContainerCapacity, DEFAULT_CONTAINER_CONFIG } from "../utils/container.js";
import { categoryCodeFromSlug, formatItemCode } from "../utils/item-code.js";
import { DEFAULT_CUSTOMIZATION } from "../utils/pricing.js";
import { emptyLocaleMap, type LocaleMap, SUPPORTED_LOCALES } from "../constants/locales.js";
import { colorLocaleMap } from "../constants/catalog-labels.js";
import { PRODUCT_SPECS, type ProductSpec } from "./product-specs.js";
import {
  CATEGORY_SEEDS,
  categoryRootSlug,
  resolveCategorySlug,
  type CategorySeedInput,
} from "./category-seeds.js";
import {
  SiteSettings,
  DEFAULT_ACTIVE_LANGUAGES,
} from "../models/cms.model.js";
import { DesignTemplate } from "../models/design-template.model.js";
import { ImportCostConfig, defaultImportCostConfig } from "../models/import-cost.model.js";
import { AppSettings, defaultAppSettings } from "../models/settings.model.js";
import { Quotation } from "../models/quotation.model.js";

const PASSWORD = "Test@123456";

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000);
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

const image = (seed: string, index = 1) =>
  `https://picsum.photos/seed/${seed}-${index}/800/800`;

let skuCounter = 1;
const nextSku = (categoryCode: string, color: string) => {
  const code = categoryCode.slice(0, 8).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const colorCode = color.slice(0, 3).toUpperCase();
  const n = String(skuCounter++).padStart(4, "0");
  return `JUTE-${code}-${colorCode}-${n}`;
};

const dropCollections = async () => {
  await Promise.all([
    User.deleteMany({}),
    Category.deleteMany({}),
    Product.deleteMany({}),
    Cart.deleteMany({}),
    Order.deleteMany({}),
    Review.deleteMany({}),
    Wishlist.deleteMany({}),
    StockHistory.deleteMany({}),
    NotificationLog.deleteMany({}),
    Quotation.deleteMany({}),
    DesignTemplate.deleteMany({}),
    ImportCostConfig.deleteMany({}),
  ]);
  logger.info("Existing collections cleared");
};

const seedUsers = async () => {
  const users = await User.create([
    {
      name: "Amina Rahman",
      email: "admin@jute.com",
      password: PASSWORD,
      role: "admin",
      phone: "+8801711000001",
      addresses: [
        {
          label: "Office",
          fullName: "Amina Rahman",
          phone: "+8801711000001",
          street: "12 Gulshan Avenue",
          city: "Dhaka",
          postalCode: "1212",
          country: "Bangladesh",
          isDefault: true,
        },
      ],
    },
    {
      name: "Nadia Chowdhury",
      email: "superadmin@jute.com",
      password: PASSWORD,
      role: "super_admin",
      phone: "+8801711000000",
      addresses: [
        {
          label: "HQ",
          fullName: "Nadia Chowdhury",
          phone: "+8801711000000",
          street: "1 Corporate Plaza",
          city: "Dhaka",
          postalCode: "1212",
          country: "Bangladesh",
          isDefault: true,
        },
      ],
    },
    {
      name: "Karim Hossain",
      email: "vendor@jute.com",
      password: PASSWORD,
      role: "vendor",
      phone: "+8801711000002",
      addresses: [
        {
          label: "Workshop",
          fullName: "Karim Hossain",
          phone: "+8801711000002",
          street: "88 Jute Mill Road",
          city: "Khulna",
          postalCode: "9100",
          country: "Bangladesh",
          isDefault: true,
        },
      ],
    },
    {
      name: "Elena Márquez",
      email: "elena.marquez@example.com",
      password: PASSWORD,
      role: "customer",
      phone: "+34600111222",
      addresses: [
        {
          label: "Casa",
          fullName: "Elena Márquez Peña",
          phone: "+34600111222",
          street: "Calle Peña 12, Bajo B",
          city: "Málaga",
          state: "Andalucía",
          postalCode: "29001",
          country: "España",
          isDefault: true,
        },
        {
          label: "Trabajo",
          fullName: "Elena Márquez",
          phone: "+34600111222",
          street: "Avenida de España 45",
          city: "Málaga",
          postalCode: "29006",
          country: "España",
        },
        {
          label: "Familia",
          fullName: "José Peña",
          phone: "+34600999888",
          street: "Paseo del Niño 3",
          city: "Granada",
          postalCode: "18001",
          country: "España",
        },
      ],
    },
    {
      name: "Noah Bennett",
      email: "noah.bennett@example.com",
      password: PASSWORD,
      role: "customer",
      phone: "+447700900123",
      addresses: [
        {
          label: "Home",
          fullName: "Noah Bennett",
          phone: "+447700900123",
          street: "14 Brick Lane",
          city: "London",
          postalCode: "E1 6QL",
          country: "United Kingdom",
          isDefault: true,
        },
      ],
    },
    {
      name: "Sofia Rahman",
      email: "sofia.rahman@example.com",
      password: PASSWORD,
      role: "customer",
      phone: "+8801711000005",
      addresses: [
        {
          label: "Home",
          fullName: "Sofia Rahman",
          phone: "+8801711000005",
          street: "5 Banani Road",
          city: "Dhaka",
          postalCode: "1213",
          country: "Bangladesh",
          isDefault: true,
        },
      ],
    },
  ]);

  logger.info(`Seeded ${users.length} users`);
  return users;
};

const tx = (en: string, es: string, nl: string, de: string, ar: string): LocaleMap => ({
  en,
  es,
  nl,
  de,
  ar,
});

const buildCategoryDoc = (
  input: CategorySeedInput,
  adminId?: mongoose.Types.ObjectId,
) => {
  const slug = input.slug ?? slugify(input.name);
  const translations = Object.fromEntries(
    SUPPORTED_LOCALES.map((locale) => [
      locale,
      { name: input.names[locale], description: input.descriptions[locale] },
    ]),
  );
  return {
    name: input.names.en,
    slug,
    description: input.descriptions.en,
    icon: input.icon,
    image: input.image || image(`cat-${slug}`),
    images: input.images ?? [input.image || image(`cat-${slug}`)],
    sortOrder: input.sortOrder ?? 0,
    isActive: input.isActive ?? true,
    translations,
    ...(input.softDelete && adminId
      ? {
          isActive: false,
          deletedAt: daysAgo(14),
          deletedBy: adminId,
        }
      : {}),
  };
};

const seedCategories = async (adminId?: mongoose.Types.ObjectId) => {
  const bySlug = new Map<string, { _id: mongoose.Types.ObjectId; slug: string }>();
  const created: { _id: mongoose.Types.ObjectId; slug: string }[] = [];

  const roots = CATEGORY_SEEDS.filter((item) => !item.parentSlug);
  for (const input of roots) {
    const doc = buildCategoryDoc(input, adminId);
    const category = await Category.findOneAndUpdate(
      { slug: input.slug },
      { $setOnInsert: doc },
      { upsert: true, new: true, runValidators: true },
    );
    if (!category) throw new Error(`Unable to seed category ${input.slug}`);
    const entry = { _id: category._id, slug: category.slug };
    bySlug.set(category.slug, entry);
    created.push(entry);
  }

  let pending = CATEGORY_SEEDS.filter((item) => item.parentSlug);
  while (pending.length > 0) {
    const nextBatch = pending.filter((item) => bySlug.has(item.parentSlug!));
    if (nextBatch.length === 0) {
      throw new Error(
        `Unable to resolve category parents: ${pending.map((item) => item.slug ?? item.name).join(", ")}`,
      );
    }

    for (const input of nextBatch) {
      const parent = bySlug.get(input.parentSlug!);
      if (!parent) {
        continue;
      }

      const doc = {
        ...buildCategoryDoc(input, adminId),
        parentCategory: parent._id,
      };
      const category = await Category.findOneAndUpdate(
        { slug: input.slug },
        { $setOnInsert: doc },
        { upsert: true, new: true, runValidators: true },
      );
      if (!category) throw new Error(`Unable to seed category ${input.slug}`);
      const entry = { _id: category._id, slug: category.slug };
      bySlug.set(category.slug, entry);
      created.push(entry);
    }

    pending = pending.filter((item) => !bySlug.has(item.slug ?? slugify(item.name)));
  }

  const parents = roots.length;
  const subCategories = created.length - parents;
  logger.info(
    `Seeded ${created.length} categories (${parents} parents, ${subCategories} sub-categories)`,
  );

  return Object.fromEntries(created.map((category) => [category.slug, category]));
};

const PRODUCT_IMAGES = [
  "https://res.cloudinary.com/dba0ebn3c/image/upload/v1787133168/gbljute/1787133165169-9d0726d8967f_fsgev3.jpg",
  "https://res.cloudinary.com/dba0ebn3c/image/upload/v1787133168/gbljute/1787133165172-667e205aa18b_esvidx.jpg",
  "https://res.cloudinary.com/dba0ebn3c/image/upload/v1787133169/gbljute/1787133165182-406150a445dc_ge8xjv.jpg",
  "https://res.cloudinary.com/dba0ebn3c/image/upload/v1787133169/gbljute/1787133165177-d41150347b1a_ngonbp.jpg",
  "https://res.cloudinary.com/dba0ebn3c/image/upload/v1787133170/gbljute/1787133165190-296386202d3b_ie3zde.jpg",
  "https://res.cloudinary.com/dba0ebn3c/image/upload/v1787133170/gbljute/1787133165184-b5a370bf2426_fuvyl9.jpg",
  "https://res.cloudinary.com/dba0ebn3c/image/upload/v1787133172/gbljute/1787133165193-be32cfcc031a_h7i845.jpg",
];

const pickImages = (index: number, count = 4) => {
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    result.push(PRODUCT_IMAGES[(index + i) % PRODUCT_IMAGES.length]);
  }
  return result;
};

const COLOR_HEX: Record<string, string> = {
  Natural: "#D4B896",
  Brown: "#8B4513",
  Black: "#2C2C2C",
  White: "#F5F5F0",
  Green: "#556B2F",
  Blue: "#4682B4",
};

const joinLocale = (left: LocaleMap, right: LocaleMap, sep = " — "): LocaleMap =>
  Object.fromEntries(
    SUPPORTED_LOCALES.map((locale) => [locale, `${left[locale]}${sep}${right[locale]}`]),
  ) as LocaleMap;

const txDim = (value: string): LocaleMap =>
  Object.fromEntries(SUPPORTED_LOCALES.map((locale) => [locale, value])) as LocaleMap;

const variantPlan = async (spec: ProductSpec, index: number) => {
  const mode = spec.stockMode ?? "normal";
  const variants = [];
  for (let colorIdx = 0; colorIdx < spec.colors.length; colorIdx++) {
    const color = spec.colors[colorIdx];
    for (let sizeIdx = 0; sizeIdx < spec.sizes.length; sizeIdx++) {
      const size = spec.sizes[sizeIdx];
      const variantIdx = colorIdx * spec.sizes.length + sizeIdx;
      let stock = 20 + variantIdx * 5;
      let price = spec.basePrice + sizeIdx * 4 + colorIdx * 2;
      if (mode === "low") stock = Math.max(1, 3 - variantIdx);
      if (mode === "out") stock = 0;
      if (mode === "high") stock = 50 + variantIdx * 10;
      if (mode === "budget") price = spec.basePrice + sizeIdx * 1;

      const imgSet = pickImages(index + colorIdx, 3);
      const colorName = colorLocaleMap(color);
      const scale = size === "S" ? 0.85 : size === "L" ? 1.2 : size === "XL" ? 1.35 : 1;
      const widthCm = Math.max(1, Math.round((spec.widthCm ?? 40) * scale));
      const heightCm = Math.max(1, Math.round((spec.heightCm ?? 40) * scale));
      const depthCm = Math.max(spec.depthCm ?? 1, 0.3);
      const dimCore =
        depthCm >= 1
          ? `${widthCm}x${heightCm}x${Math.round(depthCm)}`
          : `${widthCm}x${heightCm}`;
      const dimensions = `D:${dimCore}`;
      const sizeName = txDim(dimensions);
      const title = joinLocale(spec.title, joinLocale(colorName, sizeName, " / "));
      const description = joinLocale(
        spec.description,
        joinLocale(
          colorName,
          sizeName,
          " · ",
        ),
      );
      const altText = joinLocale(spec.title, joinLocale(colorName, sizeName, " "));

      variants.push({
        size,
        sizeName,
        color,
        colorName,
        colorHex: COLOR_HEX[color] || "#D4B896",
        stock,
        price,
        sku: nextSku(spec.categorySlug.replace(/-/g, "").slice(0, 8), color),
        images: imgSet.map((url) => ({
          url,
          altText,
          color,
        })),
        title,
        description,
        specifications: spec.specifications,
        manufacturer: spec.manufacturer,
        materials: spec.materials,
        weight: spec.weight ?? 200,
        widthCm,
        heightCm,
        depthCm,
        dimensions,
        isPrimary: variantIdx === 0,
      });
    }
  }
  return variants;
};

const seedSiteLanguages = async () => {
  let settings = await SiteSettings.findOne();
  if (!settings) {
    settings = await SiteSettings.create({
      logoUrl: "",
      logoAlt: tx("GBL Jute", "GBL Jute", "GBL Jute", "GBL Jute", "GBL Jute"),
      activeLanguages: [...DEFAULT_ACTIVE_LANGUAGES],
      contact: { phones: [], emails: [], addresses: [] },
    });
  } else {
    settings.activeLanguages = [...DEFAULT_ACTIVE_LANGUAGES];
    await settings.save();
  }
  logger.info(`Site languages: ${settings.activeLanguages.join(", ")}`);
};

const seedProducts = async (categories: Record<string, { _id: mongoose.Types.ObjectId; slug: string }>) => {
  await Product.deleteMany({});
  logger.info("Cleared existing products");

  const products = [];
  for (let index = 0; index < PRODUCT_SPECS.length; index++) {
    const spec = PRODUCT_SPECS[index];
    const leafSlug = resolveCategorySlug(spec.categorySlug) ?? spec.categorySlug;
    const leaf = categories[leafSlug];
    const root = categories[categoryRootSlug(leafSlug)] ?? leaf;
    if (!leaf || !root) {
      throw new Error(`Missing category ${spec.categorySlug} (resolved ${leafSlug})`);
    }
    const variants = await variantPlan(spec, index);
    const basePrice = Math.min(...variants.map((v) => v.price));

    const title = spec.title;
    const description = spec.description;
    const seoTitle = spec.title;
    const specifications = spec.specifications;
    const manufacturer = spec.manufacturer;
    const materials = spec.materials;

    const imageUrls = pickImages(index, 4);
    const images = imageUrls.map((url) => ({
      url,
      publicId: url.split("/").pop()?.split(".")[0] ?? "",
      altText: spec.title,
    }));

    const width = spec.widthCm ?? 40;
    const height = spec.heightCm ?? 40;
    const depth = Math.max(spec.depthCm ?? 1, 0.3);
    const unitsPerBox = spec.unitsPerBox ?? 50;
    const cbmPerUnit =
      spec.cbmPerUnit != null && spec.cbmPerUnit > 0
        ? spec.cbmPerUnit
        : cbmFromCm(width, height, depth);
    const containerCapacity = calculateContainerCapacity(cbmPerUnit, DEFAULT_CONTAINER_CONFIG);
    const year = new Date().getUTCFullYear();
    const itemCode = formatItemCode(categoryCodeFromSlug(spec.categorySlug), year, index + 1);

    const product = await Product.create({
      name: title.en,
      description: description.en,
      category: root._id as unknown as mongoose.Types.ObjectId,
      subcategory:
        String(leaf._id) === String(root._id)
          ? null
          : (leaf._id as unknown as mongoose.Types.ObjectId),
      basePrice,
      variants,
      images,
      sku: variants[0]?.sku,
      itemCode,
      hsCode: spec.hsCode ?? "630510",
      countryOfOrigin: spec.countryOfOrigin ?? "Bangladesh",
      isCustomizable: spec.isCustomizable ?? false,
      customization: {
        ...DEFAULT_CUSTOMIZATION,
        enabled: Boolean(spec.isCustomizable),
        moq: spec.minimumOrderQty ?? DEFAULT_CUSTOMIZATION.moq,
      },
      unitType: spec.unitType ?? "piece",
      unitsPerBox,
      boxSize: { length: width, width: depth, height },
      cbmPerUnit,
      containerCapacity,
      isB2B: spec.isB2B ?? true,
      isB2C: spec.isB2C ?? true,
      minimumOrderQty: spec.minimumOrderQty ?? 1,
      isActive: spec.isActive !== false,
      isFeatured: Boolean(spec.isFeatured),
      isNewArrival: spec.isNewArrival ?? false,
      discount: { type: "none" as const, value: 0, discountPrice: 0, isActive: false },
      specifications,
      manufacturer,
      materials,
      translations: {
        title,
        description,
        seoTitle,
        en: {
          name: title.en,
          description: description.en,
          specifications: specifications.en,
          manufacturer: manufacturer.en,
          materials: materials.en,
        },
        es: {
          name: title.es,
          description: description.es,
          specifications: specifications.es,
          manufacturer: manufacturer.es,
          materials: materials.es,
        },
        nl: {
          name: title.nl,
          description: description.nl,
          specifications: specifications.nl,
          manufacturer: manufacturer.nl,
          materials: materials.nl,
        },
        de: {
          name: title.de,
          description: description.de,
          specifications: specifications.de,
          manufacturer: manufacturer.de,
          materials: materials.de,
        },
        ar: {
          name: title.ar,
          description: description.ar,
          specifications: specifications.ar,
          manufacturer: manufacturer.ar,
          materials: materials.ar,
        },
      },
      seo: {
        metaTitle: { ...emptyLocaleMap(), ...seoTitle },
        metaDescription: { ...emptyLocaleMap(), ...description },
        keywords: ["jute", "eco", "gbl"],
      },
    });
    products.push(product);
    logger.info(
      `Product ${index + 1}/${PRODUCT_SPECS.length}: ${title.en} | es=${Boolean(title.es)} nl=${Boolean(title.nl)} de=${Boolean(title.de)} ar=${Boolean(title.ar)} | variants=${variants.length}`,
    );
  }

  logger.info(`Seeded ${products.length} products with 5-locale titles and variant features`);
  for (const product of products.slice(0, 5)) {
    logger.info(`PDP: /${product.slugPath} | ${product.itemCode} | HS ${product.hsCode}`);
  }
  return products;
};

const seedTemplates = async (adminId?: mongoose.Types.ObjectId) => {
  const templates = await DesignTemplate.create([
    {
      name: "Front logo lockup",
      description: "Centered brand mark for tote fronts.",
      category: "logo",
      previewImage: image("tpl-logo", 1),
      colors: ["#1A1A1A", "#6D7C61", "#C4A574"],
      positions: ["front"],
      isActive: true,
      createdBy: adminId,
    },
    {
      name: "Handle stripe",
      description: "Narrow stripe artwork for handles.",
      category: "stripe",
      previewImage: image("tpl-stripe", 1),
      colors: ["#1A1A1A", "#FBF9F5"],
      positions: ["handle"],
      isActive: true,
      createdBy: adminId,
    },
    {
      name: "Full-panel pattern",
      description: "Repeat pattern covering front and back.",
      category: "pattern",
      previewImage: image("tpl-pattern", 1),
      colors: ["#6D7C61", "#C4A574", "#1A1A1A"],
      positions: ["front", "back"],
      isActive: true,
      createdBy: adminId,
    },
  ]);
  logger.info(`Seeded ${templates.length} design templates`);
  return templates;
};

const seedB2bSettings = async () => {
  await AppSettings.findOneAndUpdate(
    { key: "default" },
    defaultAppSettings(),
    { upsert: true, new: true },
  );
  await ImportCostConfig.create(defaultImportCostConfig());
  logger.info("Seeded B2B settings and import cost rates");
};

const seedCarts = async (users: Awaited<ReturnType<typeof seedUsers>>, products: Awaited<ReturnType<typeof seedProducts>>) => {
  const customers = users.filter((u) => u.role === "customer");
  const takeItems = (count: number, offset: number) =>
    products.slice(offset, offset + count).map((product) => {
      const variant = product.variants.find((v) => v.stock > 0) ?? product.variants[0];
      return {
        product: product._id,
        variant: { sku: variant.sku, size: variant.size, color: variant.color },
        quantity: 1 + (variant.stock > 1 ? 1 : 0),
        price: variant.price,
      };
    });

  const carts = await Cart.create([
    {
      user: customers[0]._id,
      items: takeItems(5, 0),
      lastActivity: hoursAgo(8),
      isAbandoned: false,
      abandonedRemindersSent: 0,
    },
    {
      user: customers[1]._id,
      items: takeItems(2, 2),
      lastActivity: hoursAgo(2),
      isAbandoned: false,
    },
    {
      user: customers[2]._id,
      items: takeItems(1, 4),
      lastActivity: hoursAgo(2),
      isAbandoned: false,
    },
  ]);

  logger.info(`Seeded ${carts.length} carts (1 abandoned-eligible at 8h)`);
  return carts;
};

const seedOrders = async (
  users: Awaited<ReturnType<typeof seedUsers>>,
  products: Awaited<ReturnType<typeof seedProducts>>,
) => {
  const customers = users.filter((u) => u.role === "customer");
  const statuses: Array<{
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    paymentMethod: PaymentMethod;
    days: number;
    userIndex: number;
    itemCount: number;
  }> = [
    { status: "delivered", paymentStatus: "paid", paymentMethod: "card", days: 28, userIndex: 0, itemCount: 2 },
    { status: "delivered", paymentStatus: "paid", paymentMethod: "paypal", days: 21, userIndex: 1, itemCount: 3 },
    { status: "processing", paymentStatus: "paid", paymentMethod: "card", days: 12, userIndex: 2, itemCount: 1 },
    { status: "processing", paymentStatus: "paid", paymentMethod: "paypal", days: 9, userIndex: 0, itemCount: 4 },
    { status: "processing", paymentStatus: "paid", paymentMethod: "cod", days: 7, userIndex: 1, itemCount: 2 },
    { status: "shipped", paymentStatus: "paid", paymentMethod: "card", days: 5, userIndex: 2, itemCount: 2 },
    { status: "shipped", paymentStatus: "pending", paymentMethod: "cod", days: 4, userIndex: 0, itemCount: 1 },
    { status: "pending", paymentStatus: "pending", paymentMethod: "card", days: 2, userIndex: 1, itemCount: 3 },
    { status: "pending", paymentStatus: "pending", paymentMethod: "paypal", days: 1, userIndex: 2, itemCount: 2 },
    { status: "cancelled", paymentStatus: "failed", paymentMethod: "card", days: 15, userIndex: 0, itemCount: 1 },
  ];

  const altAddress = {
    fullName: "Elena Márquez Peña",
    phone: "+34600111222",
    street: "Calle Peña 12, Bajo B",
    city: "Málaga",
    postalCode: "29001",
    country: "España",
  };

  const orders = await Promise.all(
    statuses.map(async (spec, index) => {
      const user = customers[spec.userIndex];
      const defaultAddr = user.addresses.find((a) => a.isDefault) ?? user.addresses[0];
      const items = products
        .slice(index % products.length, (index % products.length) + spec.itemCount)
        .concat(
          products.slice(0, Math.max(0, spec.itemCount - (products.length - (index % products.length)))),
        )
        .slice(0, spec.itemCount)
        .map((product) => {
        const variant = product.variants[0];
        return {
          product: product._id,
          name: product.name,
          variant: { sku: variant.sku, size: variant.size, color: variant.color },
          quantity: 1,
          price: variant.price,
        };
      });
      const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
      const shippingCost = spec.paymentMethod === "cod" ? 4.5 : 0;
      const date = daysAgo(spec.days);
      const orderNumber = `ORD-${date.toISOString().slice(0, 10).replace(/-/g, "")}-${String(index + 1).padStart(4, "0")}`;

      return Order.create({
        user: user._id,
        orderNumber,
        items,
        shippingAddress: index % 2 === 0 ? defaultAddr : altAddress,
        status: spec.status,
        paymentStatus: spec.paymentStatus,
        paymentMethod: spec.paymentMethod,
        subtotal,
        shippingCost,
        total: subtotal + shippingCost,
        createdAt: date,
        updatedAt: date,
      });
    }),
  );

  logger.info(`Seeded ${orders.length} orders`);
  return orders;
};

const seedReviews = async (
  users: Awaited<ReturnType<typeof seedUsers>>,
  products: Awaited<ReturnType<typeof seedProducts>>,
) => {
  const reviewers = users.filter((u) => u.role !== "admin" && u.role !== "super_admin");
  const comments = [
    { rating: 5, comment: "Beautiful weave and very sturdy handles. Using it every market day." },
    { rating: 5, comment: "Calidez natural, llega bien empaquetado y huele a fibra nueva." },
    { rating: 4, comment: "Nice texture. A little stiffer than expected but it softened after a week." },
    { rating: 4, comment: "Buen tamaño para el portátil. Las costuras se ven sólidas." },
    { rating: 5, comment: "Exactly the earthy look I wanted for the hallway." },
    { rating: 3, comment: "Fine overall. Color is slightly darker than the photos." },
    { rating: 3, comment: "Correcto, aunque suelta un poco de fibra al principio." },
    { rating: 2, comment: "Edges started to fray after two weeks of outdoor use." },
    { rating: 1, comment: "Arrived with a stain and the seller replacement took too long." },
    { rating: 5, comment: "Lightweight, folds flat, and still looks handmade. Highly recommend." },
    { rating: 4, comment: "Muy práctico para la playa. Arena se sacude fácil." },
    { rating: 5, comment: "Gifted this and they asked where to buy another. Soft natural tone." },
    { rating: 4, comment: "Solid everyday tote. I wish there was an inner pocket." },
    { rating: 5, comment: "The runner sits well and does not slide on the table." },
    { rating: 2, comment: "Too small for the advertised laptop size in my case." },
  ];

  const maxProduct = products.length - 1;
  const assignments: Array<{ user: number; product: number }> = [
    { user: 0, product: 0 },
    { user: 1, product: 0 },
    { user: 2, product: 0 },
    { user: 3, product: 0 },
    { user: 0, product: 3 },
    { user: 1, product: 3 },
    { user: 2, product: 3 },
    { user: 3, product: 3 },
    { user: 0, product: Math.min(9, maxProduct) },
    { user: 1, product: Math.min(9, maxProduct) },
    { user: 2, product: Math.min(9, maxProduct) },
    { user: 0, product: Math.min(15, maxProduct) },
    { user: 1, product: Math.min(12, maxProduct) },
    { user: 2, product: Math.min(14, maxProduct) },
    { user: 3, product: Math.min(6, maxProduct) },
  ];

  const reviews = await Review.insertMany(
    assignments.map((item, index) => ({
      user: reviewers[item.user]._id,
      product: products[item.product]._id,
      rating: comments[index].rating,
      comment: comments[index].comment,
      isVerifiedPurchase: index < 10,
    })),
  );

  const productIds = [...new Set(assignments.map((a) => String(products[a.product]._id)))];
  for (const id of productIds) {
    const list = reviews.filter((r) => String(r.product) === id);
    const averageRating = list.reduce((sum, r) => sum + r.rating, 0) / list.length;
    await Product.findByIdAndUpdate(id, {
      averageRating: Number(averageRating.toFixed(2)),
      totalReviews: list.length,
    });
  }

  logger.info(`Seeded ${reviews.length} reviews`);
  return reviews;
};

const seedWishlists = async (
  users: Awaited<ReturnType<typeof seedUsers>>,
  products: Awaited<ReturnType<typeof seedProducts>>,
) => {
  const customers = users.filter((u) => u.role === "customer");
  const wishlists = await Wishlist.create([
    { user: customers[0]._id, products: products.slice(0, 5).map((p) => p._id) },
    { user: customers[1]._id, products: products.slice(2, 5).map((p) => p._id) },
    { user: customers[2]._id, products: [products[0]._id] },
  ]);
  logger.info(`Seeded ${wishlists.length} wishlists`);
  return wishlists;
};

const seedStockHistory = async (
  users: Awaited<ReturnType<typeof seedUsers>>,
  products: Awaited<ReturnType<typeof seedProducts>>,
) => {
  const admin = users.find((u) => u.role === "admin");
  const vendor = users.find((u) => u.role === "vendor");
  const types: Array<{ type: StockHistoryType; reason: string }> = [
    { type: "sale", reason: "sale" },
    { type: "return", reason: "return" },
    { type: "in", reason: "restock" },
    { type: "adjustment", reason: "adjustment" },
  ];

  const entries = Array.from({ length: 20 }, (_, index) => {
    const product = products[index % products.length];
    const variant = product.variants[index % product.variants.length];
    const meta = types[index % types.length];
    const qty = 1 + (index % 5);
    const previousStock = variant.stock + qty;
    return {
      product: product._id,
      sku: variant.sku,
      type: meta.type,
      previousStock,
      newStock: variant.stock,
      quantity: qty,
      reason: meta.reason,
      performedBy: index % 2 === 0 ? admin?._id : vendor?._id,
      createdAt: daysAgo(index % 15),
      updatedAt: daysAgo(index % 15),
    };
  });

  const history = await StockHistory.insertMany(entries);
  logger.info(`Seeded ${history.length} stock history rows`);
  return history;
};

const regenerateProductSlugs = async () => {
  const products = await Product.find();
  for (const product of products) {
    await product.save();
    logger.info(`${product.translations?.es?.name || product.name} → /${product.slug}`);
  }
  logger.info(`Updated slugs for ${products.length} products`);
};

const remapExistingProducts = async (
  snapshot: Array<{
    _id: mongoose.Types.ObjectId;
    category?: { slug?: string } | null;
    subcategory?: { slug?: string } | null;
  }>,
  categories: Record<string, { _id: mongoose.Types.ObjectId; slug: string }>,
) => {
  let updated = 0;
  for (const product of snapshot) {
    const leafSlug =
      resolveCategorySlug(product.subcategory?.slug) ??
      resolveCategorySlug(product.category?.slug);
    if (!leafSlug) continue;
    const leaf = categories[leafSlug];
    const root = categories[categoryRootSlug(leafSlug)] ?? leaf;
    if (!leaf || !root) continue;
    await Product.updateOne(
      { _id: product._id },
      {
        $set: {
          category: root._id,
          subcategory: String(leaf._id) === String(root._id) ? null : leaf._id,
        },
      },
    );
    updated += 1;
  }
  logger.info(`Remapped ${updated} existing products onto the new category tree`);
};

const main = async () => {
  const slugsOnly = process.argv.includes("--slugs");
  const categoriesOnly = process.argv.includes("--categories");

  try {
    await connectDatabase();
    if (slugsOnly) {
      await regenerateProductSlugs();
      return;
    }
    if (categoriesOnly) {
      const admin = await User.findOne({ role: "admin" });
      const snapshot = await Product.find({})
        .populate("category", "slug")
        .populate("subcategory", "slug")
        .lean();
      const categories = await seedCategories(admin?._id);
      await remapExistingProducts(
        snapshot as Array<{
          _id: mongoose.Types.ObjectId;
          category?: { slug?: string } | null;
          subcategory?: { slug?: string } | null;
        }>,
        categories,
      );
      logger.info("Category reseed complete");
      return;
    }
    await dropCollections();

    const users = await seedUsers();
    const admin = users.find((user) => user.role === "admin");
    await seedSiteLanguages();
    const categories = await seedCategories(admin?._id);
    const products = await seedProducts(categories);
    await seedTemplates(admin?._id);
    await seedB2bSettings();
    await seedCarts(users, products);
    await seedOrders(users, products);
    await seedReviews(users, products);
    await seedWishlists(users, products);
    await seedStockHistory(users, products);

    logger.info("Seed complete");
    logger.info("Login: superadmin@jute.com / admin@jute.com / vendor@jute.com / elena.marquez@example.com");
    logger.info(`Password: ${PASSWORD}`);
  } catch (error) {
    logger.error(error instanceof Error ? error.stack || error.message : String(error));
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

main();
