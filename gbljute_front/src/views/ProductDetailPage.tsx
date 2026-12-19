"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ProductCustomizer } from "@/components/product/ProductCustomizer";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductReviews } from "@/components/product/ProductReviews";
import { RelatedProducts } from "@/components/product/RelatedProducts";
import { useAppDispatch } from "@/store";
import { addQuoteItem } from "@/store";
import { useGetAppSettingsQuery, useGetTemplatesQuery } from "@/services/api";
import {
  productIsCustomizable,
  showDirectPurchase,
  showQuotation,
} from "@/utils/commerce";
import { useProductActions } from "@/hooks/useProductActions";
import { useShopCurrency } from "@/hooks/useShopCurrency";
import { colorToHex, isLightSwatch } from "@/lib/colorSwatch";
import { effectivePrice, vatLabel } from "@/utils/money";
import {
  categoryHref,
  productItemCode,
  collectProductGallery,
} from "@/utils/product";
import {
  GRAMMAGE_OPTIONS,
  defaultGrammage,
  fallbackDescription,
  applyColorToCopy,
  pickLocalized,
  pickLocaleValue,
  productLocalizedDescription,
  productLocalizedTitle,
  variantSizeLabel,
  variantDisplaySize,
  seoDimensionLabel,
  buildVariantSeoTitle,
  resolveVariantBoxSize,
  type GrammageOption,
} from "@/utils/productDisplay";
import { LOCALE_INTL, SUPPORTED_LOCALES } from "@/i18n/locales";
import {
  buildProductImageAlt,
  resolveProductVariant,
} from "@/utils/productSeo";
import {
  bestBulkUnitPrice,
  formatTierRange,
  productVolumeTiers,
  tierForQuantity,
  unitPriceForQuantity,
  customizationSideExtra,
} from "@/utils/volumePricing";
import { productCartons, quoteDraftFromProduct } from "@/utils/quoteDraft";
import { CartonPicker } from "@/components/product/CartonPicker";
import { t, dictTexts } from "@/i18n/dictionary";
import { catalogueText } from "@/i18n/catalogue";
import { setPieceCount, setPieceDetails, setPieceName } from "@/utils/productSet";
import type { CustomSpec, Product, ProductSize, QuoteDraftVariant } from "@/types";
import { CustomizationPanel } from "@/components/product/CustomizationPanel";
import { customizeText } from "@/i18n/customize";
import { uploadDataUrl } from "@/utils/designUpload";
import {
  cleanSpec,
  estimateExtra,
  productModules,
  productPrintOptions,
  specProblem,
  usedModules,
} from "@/utils/customSpec";
import { localizeColorKey } from "@/utils/colorLabels";
import {
  categoryDisplayName,
  productCategoryLabel,
} from "@/utils/categoryDisplay";
import { LocaleText } from "@/components/i18n/LocaleText";
import { usePricedProduct } from "@/hooks/usePricedProducts";
import { PriceNotice } from "@/components/product/PriceNotice";

export function ProductDetailPage({
  product: initialProduct,
  related = [],
  initialColor,
  initialSize,
}: {
  product: Product;
  related?: Product[];
  initialColor?: string;
  initialSize?: string;
}) {
  // Pages render without a session; approved buyers get prices filled in here.
  const { product, priceState } = usePricedProduct(initialProduct);
  const priced = priceState === "shown";
  const { language, format } = useShopCurrency();
  const dispatch = useAppDispatch();
  const router = useRouter();
  const copy = t(language);
  const { data: settingsData } = useGetAppSettingsQuery();
  const { data: templatesData } = useGetTemplatesQuery();
  const settings = settingsData?.data;
  const templates = templatesData?.data ?? [];
  const [selectedTemplateId, setSelectedTemplateId] = useState<
    string | undefined
  >();
  const locale = LOCALE_INTL[language];
  const { addToBag, adding } = useProductActions();
  const [activeImage, setActiveImage] = useState(0);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [descriptionCanExpand, setDescriptionCanExpand] = useState(false);
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    applications: true,
    specs: true,
  });
  const [quantity, setQuantity] = useState(1);
  const [cartonKey, setCartonKey] = useState<string | undefined>(undefined);
  const [customized, setCustomized] = useState(false);
  const [selectedSides, setSelectedSides] = useState<string[]>([]);
  const [specDraft, setSpecDraft] = useState<CustomSpec>({});
  const [specTried, setSpecTried] = useState(false);
  const [grammage, setGrammage] = useState<GrammageOption>(
    defaultGrammage(product),
  );
  const volumeTiers = productVolumeTiers(product);
  const boxUnits = product.boxPricing?.unitsPerBox ?? 150;
  const boxExtra = (product.boxPricing?.extraDiscountPct ?? 2) / 100;
  const brandedMoq = product.customization?.enabled
    ? Math.max(50, product.customization.moq || 50)
    : 1;

  const variants = product.variants ?? [];
  const colors = useMemo(
    () => [...new Set((product.variants ?? []).map((item) => item.color))],
    [product.variants],
  );
  const weights = useMemo(
    () =>
      [
        ...new Set(
          (product.variants ?? []).map((item) => item.weight).filter(Boolean),
        ),
      ] as number[],
    [product.variants],
  );
  const grammageOptions =
    weights.length > 0
      ? weights.map((value) => `${value}gr` as GrammageOption)
      : [...GRAMMAGE_OPTIONS];
  const primaryVariant = variants.find((item) => item.isPrimary) ?? variants[0];
  const initialVariant =
    resolveProductVariant(product, {
      color: initialColor,
      size: initialSize,
    }) ?? primaryVariant;
  const [size, setSize] = useState<ProductSize | "">(
    initialVariant?.size ?? "",
  );
  const [color, setColor] = useState(initialVariant?.color ?? "");
  const [selectedColor, setSelectedColor] = useState<string | null>(
    initialVariant?.color ?? null,
  );
  const variantTouched = useRef(Boolean(initialColor || initialSize));

  useEffect(() => {
    const forColor = (product.variants ?? []).filter(
      (item) => item.color === color,
    );
    if (!forColor.length) return;
    const sizeStillValid = !size || forColor.some((item) => item.size === size);
    const pick = sizeStillValid
      ? (forColor.find((item) => item.size === size && item.stock > 0) ??
        forColor.find((item) => item.size === size) ??
        forColor.find((item) => item.stock > 0) ??
        forColor[0])
      : (forColor.find((item) => item.stock > 0) ?? forColor[0]);
    if (!pick) return;
    if (pick.size && pick.size !== size) setSize(pick.size);
    if (pick.weight) setGrammage(`${pick.weight}gr` as GrammageOption);
  }, [color, product.variants, size]);

  const selected = useMemo(() => {
    const weightValue = Number.parseInt(String(grammage), 10);
    const variantsForColorSize = (product.variants ?? []).filter(
      (item) => item.size === size && item.color === color,
    );
    return (
      variantsForColorSize.find((item) => item.weight === weightValue) ??
      variantsForColorSize[0]
    );
  }, [product.variants, size, color, grammage]);

  const displayedImages = useMemo(
    () => collectProductGallery(product, selectedColor || color),
    [product, selectedColor, color],
  );

  useEffect(() => {
    setActiveImage(0);
  }, [selectedColor]);
  // Products set up with modules use the customization panel; older ones keep print sides only.
  const modules = productModules(product);
  const usesModules = Boolean(
    product.customization?.modules?.length ||
      (product.customization?.preset && product.customization.preset !== "custom"),
  );
  const printOptions = productPrintOptions(product, settings?.printOptions);
  const customSpec: CustomSpec | undefined =
    usesModules && customized
      ? cleanSpec({
          ...specDraft,
          print: specDraft.print?.method ? { ...specDraft.print, sides: selectedSides } : undefined,
          template:
            modules.includes("template") && selectedTemplateId ? { id: selectedTemplateId } : undefined,
        })
      : undefined;
  const specModules = customSpec ? usedModules(customSpec) : [];
  // Branded surcharge and print sides apply when something is printed (or on older products).
  const branded = customized && (!usesModules || Boolean(customSpec?.print || customSpec?.template));
  const specExtra = customSpec ? estimateExtra(product, printOptions, customSpec) : 0;
  const priceOnRequest = customSpec ? specExtra == null : false;
  const surcharge =
    (branded ? (product.customization?.brandedSurcharge ?? 0) : 0) +
    (branded ? customizationSideExtra(product, selectedSides) : 0) +
    (specExtra ?? 0);
  const baseUnit = selected?.price ?? effectivePrice(product);
  const listPrice = product.basePrice || baseUnit;
  const activeTier = tierForQuantity(quantity, volumeTiers);
  const unitPrice = unitPriceForQuantity(baseUnit, quantity, true, {
    tiers: volumeTiers,
    boxUnits,
    boxExtra,
    surcharge,
  });
  const bestBulk = bestBulkUnitPrice(baseUnit + surcharge, volumeTiers);
  const lineTotal = Math.round(unitPrice * quantity * 100) / 100;
  const showCompare =
    unitPrice < listPrice + surcharge || unitPrice < baseUnit + surcharge;
  const stock = selected?.stock ?? product.stock ?? 0;
  const unavailable = Boolean(variants.length && !selected);
  const outOfStock = stock < 1;
  const sku = selected?.sku ?? product.sku ?? "—";

  const categoryLabel = productCategoryLabel(product, language);
  const subcategoryLabel = categoryDisplayName(product.subcategory, language);

  const onAdd = () => {
    if (unavailable || outOfStock) return;
    void addToBag(product, selected, quantity, {
      customized,
      customizationSides: selectedSides,
    });
  };

  // The configuration this quote line is for, so two colours or customizations of the
  // same product stay separate lines in the quotation.
  const quoteVariant: QuoteDraftVariant | undefined =
    selected || branded
      ? {
          sku: selected?.sku,
          size: selected?.size,
          sizeName: selected?.sizeName,
          color: selected?.color,
          colorName: selected?.colorName,
          weight: selected?.weight,
          customization: branded ? 'branded' : undefined,
          customizationSides: branded ? selectedSides : undefined,
          sideNames: branded
            ? Object.fromEntries(
                SUPPORTED_LOCALES.map((lang) => [
                  lang,
                  selectedSides.map((key) => {
                    const side = product.customization?.sides?.find((entry) => entry.key === key);
                    return pickLocalized(side?.label, lang) || key;
                  }),
                ]),
              )
            : undefined,
        }
      : undefined;

  const minQty = customized ? brandedMoq : 1;
  const clampQuantity = (value: number) => {
    const max = Math.max(minQty, stock || minQty);
    return Math.min(max, Math.max(minQty, Math.round(value) || minQty));
  };

  const customizationSides = product.customization?.sides ?? [];
  const setCount = setPieceCount(product);
  const setHasWeight = Boolean(product.setContents?.pieces?.some((piece) => piece.weightKg));
  const canCustomize = productIsCustomizable(product);
  const showCustomizer =
    customized && canCustomize && (!usesModules || modules.includes("print") || modules.includes("template"));
  const showSides = !usesModules || modules.includes("print");
  const specIssue = customSpec ? specProblem(product, customSpec, language) : null;
  // The 2D mockup goes with the print choice, or with the files when there is no print.
  const mockupTarget: "print" | "attachment" | null = specDraft.print?.method
    ? "print"
    : modules.includes("attachment")
      ? "attachment"
      : null;
  const attachMockup = async (dataUrl: string) => {
    const file = await uploadDataUrl(dataUrl, "mockup.png");
    setSpecDraft((current) =>
      mockupTarget === "print" && current.print
        ? { ...current, print: { ...current.print, mockupUrl: file.url } }
        : { ...current, attachments: [...(current.attachments ?? []), { ...file, name: "2D mockup.png" }].slice(0, 5) },
    );
  };
  const canBuy = priced && showDirectPurchase(settings, product);
  const canQuote = showQuotation(settings, product);

  const sizeStatus = (item: ProductSize) => {
    const matches = (product.variants ?? []).filter(
      (variant) => variant.size === item,
    );
    if (!matches.length) return "missing" as const;
    if (matches.every((variant) => variant.stock < 1)) return "oos" as const;
    return "ok" as const;
  };

  const weightStatus = (option: GrammageOption) => {
    if (weights.length === 0) return "ok" as const;
    const weightValue = Number.parseInt(option, 10);
    const matches = (product.variants ?? []).filter(
      (variant) =>
        variant.color === color &&
        (!size || variant.size === size) &&
        variant.weight === weightValue,
    );
    if (!matches.length) return "missing" as const;
    if (matches.every((variant) => variant.stock < 1)) return "oos" as const;
    return "ok" as const;
  };

  const toggleSide = (key: string) => {
    setSelectedSides((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key],
    );
  };

  const toggleSection = (key: string) => {
    setOpenSections((current) => ({ ...current, [key]: !current[key] }));
  };

  const onSelectSize = (nextSize: ProductSize) => {
    variantTouched.current = true;
    const matches = (product.variants ?? []).filter(
      (variant) => variant.size === nextSize,
    );
    const preferred =
      matches.find((variant) => variant.color === color && variant.stock > 0) ??
      matches.find((variant) => variant.color === color) ??
      matches.find((variant) => variant.stock > 0) ??
      matches[0];
    setSize(nextSize);
    if (preferred?.color && preferred.color !== color) {
      setSelectedColor(preferred.color);
      setColor(preferred.color);
    }
    if (preferred?.weight) {
      setGrammage(`${preferred.weight}gr` as GrammageOption);
    }
  };

  const onSelectColor = (nextColor: string) => {
    variantTouched.current = true;
    setSelectedColor(nextColor);
    setColor(nextColor);
    setActiveImage(0);
  };

  const colorLabel = (name: string) => {
    const match = variants.find((item) => item.color === name);
    return (
      pickLocaleValue(match?.colorName, language) ||
      localizeColorKey(name, language) ||
      name
    );
  };

  const colorLabelTexts = (name: string) => {
    const match = variants.find((item) => item.color === name);
    return {
      en:
        pickLocaleValue(match?.colorName, "en") ||
        localizeColorKey(name, "en") ||
        name,
      es:
        pickLocaleValue(match?.colorName, "es") ||
        localizeColorKey(name, "es") ||
        name,
      nl:
        pickLocaleValue(match?.colorName, "nl") ||
        localizeColorKey(name, "nl") ||
        name,
      de:
        pickLocaleValue(match?.colorName, "de") ||
        localizeColorKey(name, "de") ||
        name,
      ar:
        pickLocaleValue(match?.colorName, "ar") ||
        localizeColorKey(name, "ar") ||
        name,
    };
  };

  const colorHex = (name: string) => {
    const match = variants.find((item) => item.color === name);
    return match?.colorHex || colorToHex(name);
  };

  const activeColor = selectedColor || color;
  const displayColor = activeColor ? colorLabel(activeColor) : "";
  const colorNames = variants.flatMap((item) =>
    [
      item.color,
      item.colorName?.en,
      item.colorName?.es,
      item.colorName?.nl,
      item.colorName?.de,
      item.colorName?.ar,
    ].filter(Boolean),
  ) as string[];
  const primaryDimensions = [product.widthCm, product.heightCm, product.depthCm]
    .filter((value): value is number => typeof value === "number" && value > 0)
    .join(" × ");
  const dimensions =
    variantSizeLabel(selected) ||
    product.dimensions || (primaryDimensions ? `${primaryDimensions} cm` : "");
  const seoDimensions = seoDimensionLabel(selected);
  const baseName = productLocalizedTitle(product, language) || product.name;
  const displayTitle = buildVariantSeoTitle({
    variantTitle: pickLocaleValue(selected?.title, language),
    productName: baseName,
    colorLabel: displayColor
  });
  const baseDescription =
    productLocalizedDescription(product, language).trim() ||
    fallbackDescription(language);
  const variantDescription = pickLocaleValue(selected?.description, language);
  const description =
    variantDescription ||
    (displayColor
      ? applyColorToCopy(baseDescription, colorNames, displayColor)
      : baseDescription);
  useEffect(() => {
    setDescriptionExpanded(false);
  }, [description]);
  useEffect(() => {
    const node = descriptionRef.current;
    if (!node || descriptionExpanded) return;
    const measure = () =>
      setDescriptionCanExpand(node.scrollHeight > node.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [description, descriptionExpanded]);
  const translationField = (
    field: "specifications" | "manufacturer" | "materials",
  ) =>
    pickLocalized(
      {
        en: product.translations?.en?.[field],
        es: product.translations?.es?.[field],
        nl: product.translations?.nl?.[field],
        de: product.translations?.de?.[field],
        ar: product.translations?.ar?.[field],
      },
      language,
    ).trim();
  const specCopy =
    pickLocaleValue(selected?.specifications, language) ||
    pickLocalized(product.specifications, language).trim() ||
    translationField("specifications");
  const manufacturerCopy =
    pickLocaleValue(selected?.manufacturer, language) ||
    pickLocalized(product.manufacturer, language).trim() ||
    translationField("manufacturer");
  const materialsCopy =
    pickLocaleValue(selected?.materials, language) ||
    pickLocalized(product.materials, language).trim() ||
    translationField("materials");
  const dimensionChoices = useMemo(() => {
    const labelsBySize = new Map<ProductSize, string>();
    for (const item of product.variants ?? []) {
      if (!item.size || labelsBySize.has(item.size)) continue;
      const label = variantDisplaySize(item, language);
      if (label) labelsBySize.set(item.size, label);
    }
    const labelFreq = new Map<string, number>();
    for (const label of labelsBySize.values()) {
      labelFreq.set(label, (labelFreq.get(label) ?? 0) + 1);
    }
    return [...labelsBySize.entries()].map(([choiceSize, label]) => ({
      size: choiceSize,
      label:
        (labelFreq.get(label) ?? 0) > 1 ? `${label} · ${choiceSize}` : label,
    }));
  }, [language, product.variants]);

  const imageAlt = buildProductImageAlt(
    baseName,
    displayColor,
    seoDimensions,
    language,
  );

  useEffect(() => {
    if (!displayTitle) return;
    document.title = displayTitle;
  }, [displayTitle]);

  useEffect(() => {
    if (!variantTouched.current) return;
    const url = new URL(window.location.href);
    if (color) url.searchParams.set("color", color);
    else url.searchParams.delete("color");
    if (size) url.searchParams.set("size", String(size));
    else url.searchParams.delete("size");
    const next = `${url.pathname}${url.search}${url.hash}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (current !== next) {
      window.history.replaceState(window.history.state, "", next);
    }
  }, [color, size]);

  return (
    <section className='mx-0 w-full min-w-0 max-w-7xl px-4 pb-8 pt-20 sm:mx-auto sm:px-6 sm:pb-12 sm:pt-24 lg:pt-[4.5rem]'>
      <nav
        aria-label='Breadcrumb'
        className='sticky top-16 z-30 -mx-4 min-w-0 border-b border-line/70 bg-canvas px-4 py-2.5 text-[12px] leading-5 text-ink-muted before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-20 before:bg-canvas before:content-[""] sm:top-[4.5rem] sm:-mx-6 sm:px-6'
      >
        <ol className='flex min-w-0 flex-nowrap items-center gap-x-1.5 overflow-hidden whitespace-nowrap'>
          <li className='shrink-0'>
            <Link href='/' className='hover:text-ink'>
              {copy.nav.home}
            </Link>
          </li>
          {categoryLabel ? (
            <>
              <li aria-hidden className='shrink-0 text-line'>
                /
              </li>
              <li className='min-w-0 max-w-[25%] truncate'>
                <Link
                  href={categoryHref(product.category)}
                  className='block truncate hover:text-ink'
                >
                  {categoryLabel}
                </Link>
              </li>
            </>
          ) : null}
          {subcategoryLabel ? (
            <>
              <li aria-hidden className='shrink-0 text-line'>
                /
              </li>
              <li className='min-w-0 max-w-[25%] truncate'>
                <Link
                  href={categoryHref(product.category, product.subcategory)}
                  className='block truncate hover:text-ink'
                >
                  {subcategoryLabel}
                </Link>
              </li>
            </>
          ) : null}
          <li aria-hidden className='shrink-0 text-line'>
            /
          </li>
          <li
            className='min-w-0 flex-1 truncate font-medium text-ink'
            aria-current='page'
            title={displayTitle}
          >
            {displayTitle}
          </li>
        </ol>
      </nav>

      <div className='mt-6 grid gap-10 lg:grid-cols-2 lg:items-start lg:gap-14'>
        <div
          className={`flex min-h-0 flex-col lg:sticky lg:top-[8.5625rem] lg:self-start ${
            showCustomizer
              ? "lg:max-h-[calc(100vh-10.0625rem)] lg:overflow-y-auto"
              : "lg:h-[calc(100vh-10.0625rem)] lg:overflow-hidden"
          }`}
        >
          {showCustomizer ? (
            <>
              <ProductCustomizer
                images={displayedImages}
                language={language}
                productName={displayTitle}
                imageAlt={imageAlt}
                activeIndex={activeImage}
                onChange={setActiveImage}
                copy={copy.product}
                templates={templates}
                selectedTemplateId={selectedTemplateId}
                onSelectTemplate={(template) =>
                  setSelectedTemplateId(template?._id)
                }
                onAttachMockup={usesModules && mockupTarget ? attachMockup : undefined}
                attachLabel={customizeText(language).attachMockup}
                attachedLabel={customizeText(language).mockupAttached}
                mockupAttached={Boolean(specDraft.print?.mockupUrl)}
              />
            </>
          ) : (
            <ProductGallery
              images={displayedImages}
              language={language}
              productName={displayTitle}
              imageAlt={imageAlt}
              activeIndex={activeImage}
              onChange={setActiveImage}
              customizableLabel={canCustomize ? copy.product.customizable : ""}
              prevLabel={copy.product.prevImage}
              nextLabel={copy.product.nextImage}
              closeLabel={copy.product.closeGallery}
              zoomHint={copy.product.zoomHint}
            />
          )}
        </div>

        <div className='min-w-0'>
          <p className='text-[11px] tracking-[0.14em] text-ink-muted'>{sku}</p>
          <h1 className='mt-2 font-display text-3xl font-bold leading-tight sm:text-4xl'>
            {displayTitle}
          </h1>
          <p
            ref={descriptionRef}
            className={`mt-4 max-w-xl text-sm leading-7 text-ink-muted ${descriptionExpanded ? "" : "line-clamp-4 md:line-clamp-none"}`}
          >
            {description}
          </p>
          {descriptionCanExpand ? (
            <button
              type='button'
              className='mt-1 text-sm font-semibold text-ink underline underline-offset-4 md:hidden'
              aria-expanded={descriptionExpanded}
              onClick={() => setDescriptionExpanded((expanded) => !expanded)}
            >
              {catalogueText(
                language,
                descriptionExpanded ? "showLess" : "showMore",
              )}
            </button>
          ) : null}

          {setCount > 0 ? (
            <p className='mt-6 inline-flex items-center rounded-full border border-line px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink'>
              {copy.product.setOf.replace("{n}", String(setCount))}
              <span className='ml-2 font-normal normal-case tracking-normal text-ink-muted'>
                · {copy.product.setPerSet}
              </span>
            </p>
          ) : null}

          {variants.length > 0 ? (
            <div className='mt-8 space-y-6'>
              {colors.length > 0 ? (
                <div>
                  <p className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
                    {copy.product.color}
                    {selectedColor ? (
                      <span className='ml-2 font-medium normal-case tracking-normal text-ink'>
                        <LocaleText
                          language={language}
                          texts={colorLabelTexts(selectedColor)}
                        />
                      </span>
                    ) : null}
                  </p>
                  <div className='mt-3 flex flex-wrap gap-3'>
                    {colors.map((item) => {
                      const hex = colorHex(item);
                      const active = selectedColor === item;
                      return (
                        <button
                          key={item}
                          type='button'
                          aria-label={colorLabel(item)}
                          aria-pressed={active}
                          title={colorLabel(item)}
                          onClick={() => onSelectColor(item)}
                          className={`h-9 w-9 rounded-full border-2 transition ${
                            active
                              ? "border-ink ring-2 ring-ink/15 ring-offset-2 ring-offset-canvas"
                              : "border-transparent shadow-[inset_0_0_0_1px_rgba(26,26,26,0.18)]"
                          } ${isLightSwatch(hex) ? "shadow-[inset_0_0_0_1px_rgba(26,26,26,0.16)]" : ""}`}
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div>
                <p className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
                  {copy.product.fabricWeight}
                </p>
                <div className='mt-2 flex flex-wrap gap-2'>
                  {grammageOptions.map((option) => {
                    const active = grammage === option;
                    const status = weightStatus(option);
                    const disabled = status !== "ok";
                    return (
                      <button
                        key={option}
                        type='button'
                        disabled={disabled}
                        onClick={() => setGrammage(option)}
                        className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                          active
                            ? "bg-sage-dark text-white"
                            : "border border-line bg-canvas text-ink hover:border-ink/40"
                        } ${disabled ? "cursor-not-allowed opacity-35 line-through" : ""}`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>

              {dimensionChoices.length > 0 ? (
                <div>
                  <p className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
                    {copy.product.dimensions}
                  </p>
                  <div className='mt-2 flex flex-wrap gap-2'>
                    {dimensionChoices.map((item) => {
                      const status = sizeStatus(item.size);
                      const unavailable = status === "missing";
                      return (
                        <button
                          key={`${item.size}-${item.label}`}
                          type='button'
                          disabled={unavailable}
                          aria-pressed={size === item.size}
                          title={
                            status === "oos"
                              ? copy.product.outOfStockShort
                              : status === "missing"
                                ? copy.product.unavailableSize
                                : item.label
                          }
                          onClick={() => onSelectSize(item.size)}
                          className={`h-10 min-w-[5.5rem] rounded-full border px-3 text-sm ${
                            size === item.size
                              ? "border-ink bg-ink text-canvas"
                              : "border-line hover:border-ink/40"
                          } ${
                            status === "oos"
                              ? "opacity-50"
                              : unavailable
                                ? "cursor-not-allowed opacity-35 line-through"
                                : ""
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className='mt-8'>
              <p className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
                {copy.product.fabricWeight}
              </p>
              <div className='mt-2 flex flex-wrap gap-2'>
                {grammageOptions.map((option) => {
                  const active = grammage === option;
                  return (
                    <button
                      key={option}
                      type='button'
                      onClick={() => setGrammage(option)}
                      className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                        active
                          ? "bg-sage-dark text-white"
                          : "border border-line bg-canvas text-ink hover:border-ink/40"
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {canCustomize ? (
            <div className='mt-10'>
              <p className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
                {copy.product.customization}
              </p>
              <div className='relative mt-2 grid grid-cols-2 overflow-hidden rounded-full border border-line bg-sand/80 p-1'>
                <motion.span
                  aria-hidden
                  className='absolute inset-y-1 w-[calc(50%-4px)] rounded-full bg-ink shadow-sm'
                  animate={{ left: customized ? "50%" : "4px" }}
                  initial={false}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
                <button
                  type='button'
                  aria-pressed={!customized}
                  onClick={() => {
                    setCustomized(false);
                    setSelectedSides([]);
                  }}
                  className={`relative z-10 rounded-full py-3 text-center text-[12px] font-semibold uppercase tracking-[0.12em] transition-colors duration-300 sm:text-sm ${
                    !customized
                      ? "text-canvas"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {copy.product.noCustomization}
                </button>
                <button
                  type='button'
                  aria-pressed={customized}
                  onClick={() => {
                    setCustomized(true);
                    setQuantity((value) => Math.max(value, brandedMoq || 50));
                  }}
                  className={`relative z-10 rounded-full py-3 text-center text-[12px] font-semibold uppercase tracking-[0.12em] transition-colors duration-300 sm:text-sm ${
                    customized ? "text-canvas" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {copy.product.withCustomizations}
                </button>
              </div>
              <AnimatePresence initial={false}>
                {customized ? (
                  <motion.div
                    key='custom-options'
                    initial={{ height: 0, opacity: 0, y: -8 }}
                    animate={{ height: "auto", opacity: 1, y: 0 }}
                    exit={{ height: 0, opacity: 0, y: -8 }}
                    transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    className='overflow-hidden'
                  >
                    <div className='mt-4 space-y-6'>
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.06, duration: 0.28 }}
                        className='space-y-3 rounded-2xl border border-line p-4'
                      >
                        <p className='text-xs text-ink-muted'>
                          {copy.product.moqNotice.replace(
                            "{n}",
                            String(brandedMoq || 50),
                          )}
                        </p>
                        {showSides && customizationSides.length > 0 ? (
                          <div>
                            <p className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
                              {copy.product.customizationSides}
                            </p>
                            <div className='mt-2 space-y-2'>
                              {customizationSides.map((side, index) => {
                                const checked = selectedSides.includes(
                                  side.key,
                                );
                                const label = pickLocalized(
                                  side.label,
                                  language,
                                );
                                return (
                                  <motion.label
                                    key={side.key}
                                    initial={{ opacity: 0, x: -8 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{
                                      delay: 0.08 + index * 0.04,
                                      duration: 0.24,
                                    }}
                                    className='flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-sm'
                                  >
                                    <span className='flex items-center gap-2'>
                                      <input
                                        type='checkbox'
                                        checked={checked}
                                        onChange={() => toggleSide(side.key)}
                                        className='h-4 w-4'
                                      />
                                      {label || side.key}
                                    </span>
                                    {priced ? (
                                      <span className='text-ink-muted'>
                                        {copy.product.extraPerUnit.replace(
                                          "{price}",
                                          format(side.extraPrice),
                                        )}
                                      </span>
                                    ) : null}
                                  </motion.label>
                                );
                              })}
                            </div>
                          </div>
                        ) : null}
                      </motion.div>
                      {usesModules ? (
                        <CustomizationPanel
                          product={product}
                          language={language}
                          modules={modules}
                          printOptions={printOptions}
                          spec={specDraft}
                          onChange={setSpecDraft}
                          priced={priced}
                          format={format}
                          templateChosen={Boolean(selectedTemplateId)}
                          problem={specTried ? specIssue : null}
                        />
                      ) : null}
                      {priced ? (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.12, duration: 0.28 }}
                      >
                        <p className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
                          {copy.product.volumePricing}
                        </p>
                        <div className='mt-3 overflow-hidden rounded-2xl border border-line'>
                          {volumeTiers.map((tier) => {
                            const active = tier.min === activeTier.min;
                            const tierPrice = unitPriceForQuantity(
                              baseUnit,
                              tier.min,
                              false,
                              {
                                tiers: volumeTiers,
                                surcharge,
                              },
                            );
                            return (
                              <button
                                key={tier.min}
                                type='button'
                                onClick={() =>
                                  setQuantity(
                                    clampQuantity(
                                      Math.max(tier.min, brandedMoq || 50),
                                    ),
                                  )
                                }
                                className={`grid w-full grid-cols-[1fr_auto_4.5rem] items-center gap-3 px-4 py-3 text-left text-sm transition ${
                                  active
                                    ? "bg-sage/20"
                                    : "bg-canvas hover:bg-sand/60"
                                }`}
                              >
                                <span
                                  className={
                                    active
                                      ? "font-semibold text-ink"
                                      : "text-ink-muted"
                                  }
                                >
                                  {formatTierRange(
                                    tier,
                                    locale,
                                    copy.product.units,
                                  )}
                                </span>
                                <span className='font-medium'>
                                  {format(tierPrice)}
                                  <span className='ml-1 text-ink-muted'>
                                    {copy.product.perUnit}
                                  </span>
                                </span>
                                <span className='justify-self-end'>
                                  {tier.unitPrice != null &&
                                  tier.unitPrice > 0 ? (
                                    <span className='text-[11px] font-semibold text-sage-dark'>
                                      {format(tier.unitPrice)}
                                    </span>
                                  ) : tier.discountPct > 0 ? (
                                    <span className='inline-flex min-w-[3.25rem] justify-center rounded-full bg-sage-dark px-2 py-0.5 text-[11px] font-semibold text-white'>
                                      −{tier.discountPct}%
                                    </span>
                                  ) : (
                                    <span className='text-[11px] text-ink-muted'>
                                      —
                                    </span>
                                  )}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                      ) : null}
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          ) : priced ? (
            <div className='mt-10'>
              <p className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
                {copy.product.volumePricing}
              </p>
              <div className='mt-3 overflow-hidden rounded-2xl border border-line'>
                {volumeTiers.map((tier) => {
                  const active = tier.min === activeTier.min;
                  const tierPrice = unitPriceForQuantity(
                    baseUnit,
                    tier.min,
                    false,
                    {
                      tiers: volumeTiers,
                      surcharge,
                    },
                  );
                  return (
                    <button
                      key={tier.min}
                      type='button'
                      onClick={() => setQuantity(clampQuantity(tier.min))}
                      className={`grid w-full grid-cols-[1fr_auto_4.5rem] items-center gap-3 px-4 py-3 text-left text-sm transition ${
                        active ? "bg-sage/20" : "bg-canvas hover:bg-sand/60"
                      }`}
                    >
                      <span
                        className={
                          active ? "font-semibold text-ink" : "text-ink-muted"
                        }
                      >
                        {formatTierRange(tier, locale, copy.product.units)}
                      </span>
                      <span className='font-medium'>
                        {format(tierPrice)}
                        <span className='ml-1 text-ink-muted'>
                          {copy.product.perUnit}
                        </span>
                      </span>
                      <span className='justify-self-end'>
                        {tier.unitPrice != null && tier.unitPrice > 0 ? (
                          <span className='text-[11px] font-semibold text-sage-dark'>
                            {format(tier.unitPrice)}
                          </span>
                        ) : tier.discountPct > 0 ? (
                          <span className='inline-flex min-w-[3.25rem] justify-center rounded-full bg-sage-dark px-2 py-0.5 text-[11px] font-semibold text-white'>
                            −{tier.discountPct}%
                          </span>
                        ) : (
                          <span className='text-[11px] text-ink-muted'>—</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {!priced ? (
            <PriceNotice state={priceState} variant='block' className='mt-6' />
          ) : (
          <div className='mt-6 border-y border-line py-5'>
            <div className='flex flex-wrap items-end gap-x-3 gap-y-1'>
              {showCompare ? (
                <span className='text-base text-ink-muted line-through'>
                  {format(listPrice > unitPrice ? listPrice : baseUnit)}
                </span>
              ) : null}
              <span className='font-display text-3xl font-bold'>
                {format(unitPrice)}
              </span>
              <span className='pb-1 text-sm text-ink-muted'>
                {copy.product.perUnit} {vatLabel(language, false)}
              </span>
            </div>
            <p className='mt-2 text-sm text-ink-muted'>
              {activeTier.discountPct >= 35
                ? copy.product.bestBulkRate
                : copy.product.bulkDropsTo.replace("{price}", format(bestBulk))}
            </p>
            <p className='mt-1 text-sm font-medium'>
              {copy.product.total}: {format(lineTotal)}
            </p>
          </div>
          )}

          {canQuote ? (
            <CartonPicker
              cartons={productCartons(product)}
              value={cartonKey}
              onChange={setCartonKey}
              language={language}
            />
          ) : null}

          <div className='mt-6'>
            <p className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
              {copy.product.quantity}
            </p>
            <div className='mt-2 inline-flex items-stretch overflow-hidden rounded-full border border-line'>
              <button
                type='button'
                aria-label='−'
                disabled={quantity <= minQty}
                onClick={() => setQuantity((value) => clampQuantity(value - 1))}
                className='flex h-12 w-12 items-center justify-center text-lg text-ink disabled:opacity-30'
              >
                −
              </button>
              <input
                type='number'
                min={1}
                max={Math.max(1, stock)}
                value={quantity}
                onChange={(event) =>
                  setQuantity(clampQuantity(Number(event.target.value)))
                }
                className='h-12 w-20 border-x border-line bg-transparent text-center text-sm font-semibold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'
              />
              <button
                type='button'
                aria-label='+'
                disabled={quantity >= stock && stock > 0}
                onClick={() => setQuantity((value) => clampQuantity(value + 1))}
                className='flex h-12 w-12 items-center justify-center text-lg text-ink disabled:opacity-30'
              >
                +
              </button>
            </div>
          </div>

          {canBuy ? (
            <button
              type='button'
              disabled={adding || unavailable || outOfStock}
              onClick={onAdd}
              className='mt-6 w-full rounded-full bg-sage-dark py-4 text-sm font-bold uppercase tracking-[0.18em] text-white transition duration-200 hover:bg-sage hover:shadow-[0_8px_24px_rgba(109,124,97,0.28)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40'
            >
              {outOfStock ? (
                copy.product.outOfStock
              ) : (
                <LocaleText
                  language={language}
                  texts={dictTexts((item) => item.product.addToCartWide)}
                />
              )}
            </button>
          ) : null}
          {canQuote ? (
            <button
              type='button'
              onClick={() => {
                if (specIssue) {
                  setSpecTried(true);
                  return;
                }
                const hasSpec = Boolean(customSpec && specModules.length);
                dispatch(
                  addQuoteItem(
                    quoteDraftFromProduct(product, language, {
                      variant: quoteVariant,
                      customSpec: hasSpec ? customSpec : undefined,
                      customizedModules: hasSpec ? specModules : undefined,
                      priceOnRequest: hasSpec ? priceOnRequest : undefined,
                      quantity: Math.max(
                        quantity,
                        product.minimumOrderQty ?? 1,
                      ),
                      unitPrice: priced ? unitPrice : undefined,
                      boxSize:
                        product.boxSize ?? resolveVariantBoxSize(selected),
                      cartonKey,
                    }),
                  ),
                );
                router.push("/wholesale");
              }}
              className='mt-3 w-full rounded-full border border-ink py-4 text-sm font-bold uppercase tracking-[0.18em]'
            >
              {copy.quote.add}
            </button>
          ) : null}
          {unavailable ? (
            <p className='mt-3 text-xs text-ink-muted'>
              {copy.product.comboUnavailable}
            </p>
          ) : null}
          {priced ? (
          <p className='mt-3 text-[12px] leading-5 text-ink-muted'>
            {copy.product.boxDiscountNotice
              .replace(
                "{pct}",
                String(product.boxPricing?.extraDiscountPct ?? 2),
              )
              .replace("{n}", String(boxUnits))}
          </p>
          ) : null}
          <p className='text-[12px] leading-5 text-ink-muted'>
            {copy.product.stockReady.replace(
              "{n}",
              stock.toLocaleString(locale),
            )}
          </p>

          <div className='mt-10 divide-y divide-line border-y border-line'>
            <Accordion
              open={Boolean(openSections.specs)}
              onToggle={() => toggleSection("specs")}
              title={copy.product.specs}
            >
              {specCopy ? (
                <p className='whitespace-pre-line text-sm leading-7 text-ink-muted'>
                  {specCopy}
                </p>
              ) : null}
              <dl className='mt-3 grid gap-2 text-sm text-ink-muted'>
                <div className='flex justify-between gap-4'>
                  <dt>{copy.product.titleLabel}</dt>
                  <dd className='text-ink'>{displayTitle}</dd>
                </div>
                {materialsCopy ? (
                  <div className='flex justify-between gap-4'>
                    <dt>{copy.product.materials}</dt>
                    <dd className='text-ink'>{materialsCopy}</dd>
                  </div>
                ) : null}
                {displayColor ? (
                  <div className='flex justify-between gap-4'>
                    <dt>{copy.product.color}</dt>
                    <dd className='text-ink'>{displayColor}</dd>
                  </div>
                ) : null}
                {dimensions ? (
                  <div className='flex justify-between gap-4'>
                    <dt>{copy.product.dimensions}</dt>
                    <dd className='text-ink'>
                      {variantDisplaySize(selected, language) || dimensions}
                    </dd>
                  </div>
                ) : null}
                {setCount > 0 && product.setContents ? (
                  <div className='border-y border-line py-2'>
                    <dt>{copy.product.setContents}</dt>
                    <dd className='mt-1 text-ink'>
                      {/* One row per piece, the same columns as the catalogue PDF. */}
                      <table className='w-full border-collapse text-left text-sm'>
                        <thead>
                          <tr className='border-b border-line text-xs text-ink-muted'>
                            <th scope='col' className='py-1 pr-3 font-normal'>{copy.product.size}</th>
                            <th scope='col' className='py-1 pr-3 font-normal'>{copy.product.dimensions}</th>
                            {setHasWeight ? (
                              <th scope='col' className='py-1 text-right font-normal'>{copy.product.weightLabel}</th>
                            ) : null}
                          </tr>
                        </thead>
                        <tbody>
                          {product.setContents.pieces.map((piece, index) => {
                            const sizes = setPieceDetails({ ...piece, weightKg: undefined }, language);
                            const weight = setPieceDetails(
                              { ...piece, widthCm: undefined, heightCm: undefined, depthCm: undefined },
                              language,
                            );
                            return (
                              <tr key={index} className='border-b border-line/60 last:border-0'>
                                <td className='py-1 pr-3'>
                                  {setPieceName(piece, language)}
                                  {piece.quantity > 1 ? ` × ${piece.quantity}` : ""}
                                </td>
                                <td className='py-1 pr-3 tabular-nums'>{sizes || "—"}</td>
                                {setHasWeight ? (
                                  <td className='py-1 text-right tabular-nums'>{weight || "—"}</td>
                                ) : null}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      {product.setContents.nested ? (
                        <p className='mt-1 text-xs text-ink-muted'>
                          {copy.product.setNested}
                        </p>
                      ) : null}
                    </dd>
                  </div>
                ) : null}
                {selected?.weight || product.weight ? (
                  <div className='flex justify-between gap-4'>
                    <dt>{copy.product.weightLabel}</dt>
                    <dd className='text-ink'>
                      {selected?.weight ?? product.weight} g
                    </dd>
                  </div>
                ) : null}
                <div className='flex justify-between gap-4'>
                  <dt>{copy.product.skuLabel}</dt>
                  <dd className='text-ink'>{sku}</dd>
                </div>
                {productItemCode(product) ? (
                  <div className='flex justify-between gap-4'>
                    <dt>{copy.quote.itemCode}</dt>
                    <dd className='text-ink'>{productItemCode(product)}</dd>
                  </div>
                ) : null}
                {product.cbmPerUnit ? (
                  <div className='flex justify-between gap-4'>
                    <dt>{copy.quote.cbm}</dt>
                    <dd className='text-ink'>
                      {product.cbmPerUnit.toFixed(4)}
                    </dd>
                  </div>
                ) : null}
                {manufacturerCopy ? (
                  <div className='flex justify-between gap-4'>
                    <dt>{copy.product.manufacturer}</dt>
                    <dd className='text-right text-ink'>{manufacturerCopy}</dd>
                  </div>
                ) : null}
              </dl>
            </Accordion>
            <Accordion
              open={Boolean(openSections.applications)}
              onToggle={() => toggleSection("applications")}
              title={copy.product.applications}
            >
              <ul className='list-disc space-y-1.5 pl-5 text-sm leading-6 text-ink-muted'>
                {copy.product.applicationsItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Accordion>
            <Accordion
              open={Boolean(openSections.material)}
              onToggle={() => toggleSection("material")}
              title={copy.product.materialCare}
            >
              {materialsCopy ? (
                <div>
                  <p className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
                    {copy.product.materials}
                  </p>
                  <p className='mt-2 whitespace-pre-line text-sm leading-7 text-ink-muted'>
                    {materialsCopy}
                  </p>
                </div>
              ) : null}
              <p
                className={`${materialsCopy ? "mt-3 " : ""}text-sm leading-7 text-ink-muted`}
              >
                {copy.product.materialCareBody}
              </p>
            </Accordion>
            <Accordion
              open={Boolean(openSections.sustainability)}
              onToggle={() => toggleSection("sustainability")}
              title={copy.product.sustainability}
            >
              <p className='text-sm leading-7 text-ink-muted'>
                {copy.product.sustainabilityBody}
              </p>
            </Accordion>
          </div>
        </div>
      </div>

      <ProductReviews
        productId={product._id}
        productSlug={product.slug}
        averageRating={product.averageRating}
        totalReviews={product.totalReviews}
      />
      <RelatedProducts products={related} />
    </section>
  );
}

function Accordion({
  open,
  onToggle,
  title,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <button
        type='button'
        onClick={onToggle}
        aria-expanded={open}
        className='flex w-full items-center justify-between py-4 text-left text-xs font-semibold uppercase tracking-[0.16em]'
      >
        {title}
        <span className='text-base font-normal text-ink-muted'>
          {open ? "–" : "+"}
        </span>
      </button>
      {open ? <div className='pb-5'>{children}</div> : null}
    </div>
  );
}
