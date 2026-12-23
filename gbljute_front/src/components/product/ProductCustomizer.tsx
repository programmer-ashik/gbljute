"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { toast } from "react-toastify";
import { productImageAlt, productImageSrc } from "@/utils/product";
import type { DesignTemplate, Language, ProductImage } from "@/types";
import { TemplateModal, templatePreview } from "@/components/product/TemplateModal";
import { useGetTemplatesQuery } from "@/services/api";

type GalleryImage = string | ProductImage;
type FabricModule = typeof import("fabric");
type FabricCanvas = InstanceType<FabricModule["Canvas"]>;
type FabricObj = InstanceType<FabricModule["FabricObject"]>;
type TextAlign = "left" | "center" | "right";

type PrintBox = { left: number; top: number; width: number; height: number };

type CustomizerCopy = {
  customizerTitle: string;
  printAreaLabel: string;
  customizerHint: string;
  uploadLogo: string;
  uploadHint: string;
  addText: string;
  templates: string;
  templatesTitle: string;
  templatesAll: string;
  closeTemplates: string;
  textPlaceholder: string;
  fontFamily: string;
  fontSize: string;
  fontColor: string;
  textAlign: string;
  alignLeft: string;
  alignCenter: string;
  alignRight: string;
  downloadPreview: string;
  saveDesign: string;
  removeSelected: string;
  invalidLogo: string;
  downloadFailed: string;
  prevImage: string;
  nextImage: string;
};

const LOGO_LAYER = "logo";
const TEXT_LAYER = "custom-text";

type LayerKind = typeof LOGO_LAYER | typeof TEXT_LAYER;

type LayeredObject = FabricObj & { layer?: LayerKind };

function layerOf(object: FabricObj | undefined | null): LayerKind | undefined {
  return object ? (object as LayeredObject).layer : undefined;
}

function withLayer<T extends FabricObj>(object: T, layer: LayerKind): T {
  (object as LayeredObject).layer = layer;
  return object;
}

function isDesignLayer(object: FabricObj) {
  const layer = layerOf(object);
  return layer === LOGO_LAYER || layer === TEXT_LAYER;
}

const PRINT_AREA = { x: 0.33, y: 0.27, w: 0.34, h: 0.51 };
const PRINT_BLEND = "multiply" as const;

const FONT_FAMILIES = [
  { value: "Inter Variable, Inter, sans-serif", label: "Inter" },
  {
    value: "Plus Jakarta Sans Variable, Plus Jakarta Sans, sans-serif",
    label: "Jakarta",
  },
  { value: "Georgia, serif", label: "Georgia" },
  { value: '"Times New Roman", Times, serif', label: "Times" },
  { value: "Arial, Helvetica, sans-serif", label: "Arial" },
  { value: '"Courier New", Courier, monospace', label: "Courier" },
  { value: "Impact, Haettenschweiler, sans-serif", label: "Impact" },
] as const;

const CONTROL_STYLE = {
  cornerColor: "#6d7c61",
  cornerStrokeColor: "#fbf9f5",
  borderColor: "#6d7c61",
  transparentCorners: false,
  cornerSize: 10,
  rotatingPointOffset: 26,
  lockScalingFlip: true,
};

function printBoxFor(width: number, height: number): PrintBox {
  return {
    left: width * PRINT_AREA.x,
    top: height * PRINT_AREA.y,
    width: width * PRINT_AREA.w,
    height: height * PRINT_AREA.h,
  };
}

function toHex(value: unknown): string {
  if (typeof value !== "string") return "#1a1a1a";
  if (value.startsWith("#")) {
    if (value.length === 4) {
      return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
    }
    return value.slice(0, 7);
  }
  const rgb = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!rgb?.[1] || !rgb[2] || !rgb[3]) return "#1a1a1a";
  const hex = (part: string) => Number(part).toString(16).padStart(2, "0");
  return `#${hex(rgb[1])}${hex(rgb[2])}${hex(rgb[3])}`;
}

function coverDraw(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
) {
  const sourceW = image.naturalWidth || 1;
  const sourceH = image.naturalHeight || 1;
  const scale = Math.max(width / sourceW, height / sourceH);
  const drawW = sourceW * scale;
  const drawH = sourceH * scale;
  ctx.drawImage(image, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
}

function loadCorsImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image"));
    image.src = url;
  });
}

export function ProductCustomizer({
  images,
  language,
  productName,
  imageAlt,
  activeIndex,
  onChange,
  copy,
  templates: templatesProp,
  selectedTemplateId,
  onSelectTemplate,
  onAttachMockup,
  attachLabel,
  attachedLabel,
  mockupAttached = false,
}: {
  images?: GalleryImage[];
  language: Language;
  productName: string;
  imageAlt?: string;
  activeIndex: number;
  onChange: (index: number) => void;
  copy: CustomizerCopy;
  templates?: DesignTemplate[];
  selectedTemplateId?: string;
  onSelectTemplate?: (template: DesignTemplate | null) => void;
  /** Saves the current preview with the quote line (PNG data URL). */
  onAttachMockup?: (dataUrl: string) => Promise<void>;
  attachLabel?: string;
  attachedLabel?: string;
  mockupAttached?: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const bagImgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<FabricCanvas | null>(null);
  const fabricRef = useRef<FabricModule | null>(null);
  const printBoxRef = useRef<PrintBox>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  });
  const sizeRef = useRef({ width: 0, height: 0 });
  const fileRef = useRef<HTMLInputElement>(null);

  const slides = images && images.length > 0 ? images : [""];
  const index = Math.min(activeIndex, slides.length - 1);
  const current = slides[index];
  const imageSrc = productImageSrc(current);
  const canPage = slides.length > 1;

  const [downloading, setDownloading] = useState(false);
  const [printOverlay, setPrintOverlay] = useState<PrintBox | null>(null);
  const [activeKind, setActiveKind] = useState<"none" | "logo" | "text">(
    "none",
  );
  const [textValue, setTextValue] = useState(copy.textPlaceholder);
  const [fontFamily, setFontFamily] = useState<string>(FONT_FAMILIES[0].value);
  const [fontSize, setFontSize] = useState(32);
  const [fontColor, setFontColor] = useState("#1a1a1a");
  const [textAlign, setTextAlign] = useState<TextAlign>("center");
  const [templateOpen, setTemplateOpen] = useState(false);
  const { data: templatesData } = useGetTemplatesQuery(undefined, {
    skip: Boolean(templatesProp),
  });
  const templates = templatesProp ?? templatesData?.data ?? [];

  const applyClip = useCallback((object: FabricObj) => {
    const fabric = fabricRef.current;
    const box = printBoxRef.current;
    if (!fabric) return;
    object.clipPath = new fabric.Rect({
      left: box.left,
      top: box.top,
      width: box.width,
      height: box.height,
      originX: "left",
      originY: "top",
      absolutePositioned: true,
    });
  }, []);

  const constrain = useCallback((object: FabricObj) => {
    const box = printBoxRef.current;
    object.setCoords();
    const bound = object.getBoundingRect();
    const maxW = box.width * 0.98;
    const maxH = box.height * 0.98;
    if (bound.width > maxW || bound.height > maxH) {
      const factor = Math.min(maxW / bound.width, maxH / bound.height, 1);
      object.scaleX = (object.scaleX ?? 1) * factor;
      object.scaleY = (object.scaleY ?? 1) * factor;
      object.setCoords();
    }
    const next = object.getBoundingRect();
    let left = object.left ?? 0;
    let top = object.top ?? 0;
    if (next.left < box.left) left += box.left - next.left;
    if (next.top < box.top) top += box.top - next.top;
    if (next.left + next.width > box.left + box.width) {
      left -= next.left + next.width - (box.left + box.width);
    }
    if (next.top + next.height > box.top + box.height) {
      top -= next.top + next.height - (box.top + box.height);
    }
    object.set({ left, top });
    object.setCoords();
  }, []);

  const syncSelection = useCallback((canvas: FabricCanvas) => {
    const selected = canvas.getActiveObject();
    if (!selected || !isDesignLayer(selected)) {
      setActiveKind("none");
      return;
    }
    if (layerOf(selected) === LOGO_LAYER) {
      setActiveKind("logo");
      return;
    }
    const textObject = selected as InstanceType<FabricModule["IText"]>;
    setActiveKind("text");
    setTextValue(textObject.text || "");
    setFontFamily(textObject.fontFamily || FONT_FAMILIES[0].value);
    setFontSize(
      Math.round((textObject.fontSize || 32) * (textObject.scaleY || 1)),
    );
    setFontColor(toHex(textObject.fill));
    setTextAlign((textObject.textAlign as TextAlign) || "center");
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    const canvasEl = canvasElRef.current;
    if (!stage || !canvasEl) return;

    let disposed = false;
    let canvas: FabricCanvas | null = null;
    let observer: ResizeObserver | null = null;

    const boot = async () => {
      const fabric = await import("fabric");
      if (disposed || !stageRef.current || !canvasElRef.current) return;
      fabricRef.current = fabric;
      canvas = new fabric.Canvas(canvasElRef.current, {
        preserveObjectStacking: true,
        selection: true,
        uniformScaling: true,
        controlsAboveOverlay: true,
        selectionColor: "rgba(109,124,97,0.16)",
        selectionBorderColor: "#6d7c61",
      });
      canvasRef.current = canvas;

      const onMutate = (event: { target?: FabricObj }) => {
        if (!event.target || !isDesignLayer(event.target)) return;
        constrain(event.target);
        applyClip(event.target);
      };

      canvas.on("object:moving", onMutate);
      canvas.on("object:scaling", onMutate);
      canvas.on("object:rotating", onMutate);
      canvas.on("object:modified", (event) => {
        onMutate(event);
        if (canvas) syncSelection(canvas);
      });
      canvas.on("selection:created", () => canvas && syncSelection(canvas));
      canvas.on("selection:updated", () => canvas && syncSelection(canvas));
      canvas.on("selection:cleared", () => setActiveKind("none"));
      canvas.on("text:changed", () => canvas && syncSelection(canvas));

      const resize = () => {
        const host = stageRef.current;
        const live = canvasRef.current;
        if (!host || !live) return;
        const width = Math.max(1, Math.round(host.clientWidth));
        const height = Math.max(1, Math.round(host.clientHeight));
        const prev = sizeRef.current;
        live.setDimensions({ width, height });
        const sx = prev.width ? width / prev.width : 1;
        const sy = prev.height ? height / prev.height : 1;
        if (
          prev.width &&
          (Math.abs(sx - 1) > 0.002 || Math.abs(sy - 1) > 0.002)
        ) {
          live.getObjects().forEach((object) => {
            object.set({
              left: (object.left ?? 0) * sx,
              top: (object.top ?? 0) * sy,
              scaleX: (object.scaleX ?? 1) * sx,
              scaleY: (object.scaleY ?? 1) * sy,
            });
            object.setCoords();
          });
        }
        sizeRef.current = { width, height };
        printBoxRef.current = printBoxFor(width, height);
        setPrintOverlay((current) => {
          const next = printBoxRef.current;
          if (
            current &&
            current.left === next.left &&
            current.top === next.top &&
            current.width === next.width &&
            current.height === next.height
          ) {
            return current;
          }
          return next;
        });
        live.getObjects().forEach((object) => {
          if (isDesignLayer(object)) {
            applyClip(object);
            constrain(object);
          }
        });
        live.requestRenderAll();
      };

      observer = new ResizeObserver(() => {
        requestAnimationFrame(resize);
      });
      observer.observe(stageRef.current);
      resize();
    };

    void boot();

    return () => {
      disposed = true;
      observer?.disconnect();
      canvas?.dispose();
      canvasRef.current = null;
      fabricRef.current = null;
    };
  }, [applyClip, constrain, syncSelection]);

  const selectedText = () => {
    const selected = canvasRef.current?.getActiveObject();
    if (layerOf(selected) !== TEXT_LAYER) return null;
    return selected as InstanceType<FabricModule["IText"]>;
  };

  const addText = () => {
    const canvas = canvasRef.current;
    const fabric = fabricRef.current;
    if (!canvas || !fabric) return;
    const box = printBoxRef.current;
    const content = textValue.trim() || copy.textPlaceholder;
    const text = new fabric.IText(content, {
      left: box.left + box.width / 2,
      top: box.top + box.height * 0.62,
      originX: "center",
      originY: "center",
      fontSize,
      fontFamily,
      fill: fontColor,
      textAlign,
      ...CONTROL_STYLE,
    });
    withLayer(text, TEXT_LAYER);
    applyClip(text);
    constrain(text);
    canvas.add(text);
    canvas.setActiveObject(text);
    canvas.requestRenderAll();
    syncSelection(canvas);
  };

  const updateActiveText = (patch: {
    text?: string;
    fontSize?: number;
    fontFamily?: string;
    fill?: string;
    textAlign?: TextAlign;
  }) => {
    const text = selectedText();
    const canvas = canvasRef.current;
    if (!text || !canvas) return;
    if (patch.fontSize != null) {
      text.set({ fontSize: patch.fontSize, scaleX: 1, scaleY: 1 });
    }
    text.set(patch);
    applyClip(text);
    constrain(text);
    canvas.requestRenderAll();
  };

  const addImageFromUrl = async (url: string, revoke = false) => {
    const canvas = canvasRef.current;
    const fabric = fabricRef.current;
    if (!canvas || !fabric) return;
    try {
      const image = await fabric.FabricImage.fromURL(url, {
        crossOrigin: "anonymous",
      });
      const box = printBoxRef.current;
      const maxW = box.width * 0.55;
      const maxH = box.height * 0.4;
      const scale = Math.min(
        maxW / (image.width || 1),
        maxH / (image.height || 1),
      );
      const previous = canvas
        .getObjects()
        .find((item) => layerOf(item) === LOGO_LAYER);
      if (previous) canvas.remove(previous);
      image.set({
        left: box.left + box.width / 2,
        top: box.top + box.height * 0.38,
        originX: "center",
        originY: "center",
        scaleX: scale,
        scaleY: scale,
        ...CONTROL_STYLE,
      });
      withLayer(image, LOGO_LAYER);
      applyClip(image);
      constrain(image);
      canvas.add(image);
      canvas.setActiveObject(image);
      canvas.requestRenderAll();
      setActiveKind("logo");
    } catch {
      toast.error(copy.invalidLogo);
    } finally {
      if (revoke) URL.revokeObjectURL(url);
    }
  };

  const onUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const ok =
      file.type === "image/png" ||
      file.type === "image/svg+xml" ||
      /\.(png|svg)$/i.test(file.name);
    if (!ok) {
      toast.error(copy.invalidLogo);
      return;
    }
    const url = URL.createObjectURL(file);
    await addImageFromUrl(url, true);
  };

  const applyTemplate = async (template: DesignTemplate) => {
    const src = templatePreview(template);
    if (src) await addImageFromUrl(src);
    onSelectTemplate?.(template);
    setTemplateOpen(false);
  };

  const removeSelected = () => {
    const canvas = canvasRef.current;
    const selected = canvas?.getActiveObject();
    if (!canvas || !selected || !isDesignLayer(selected)) return;
    canvas.remove(selected);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    setActiveKind("none");
  };

  /** The bag photo with the design printed on it, as a PNG data URL. */
  const renderPreview = async (): Promise<string | null> => {
    const canvas = canvasRef.current;
    const bag = bagImgRef.current;
    if (!canvas) return null;
    const previous = canvas.getActiveObject();
    try {
      canvas.discardActiveObject();
      canvas.requestRenderAll();
      const multiplier = 2;
      const width = canvas.getWidth() * multiplier;
      const height = canvas.getHeight() * multiplier;
      const output = document.createElement("canvas");
      output.width = width;
      output.height = height;
      const ctx = output.getContext("2d");
      if (!ctx) throw new Error("ctx");
      ctx.fillStyle = "#e8dfd0";
      ctx.fillRect(0, 0, width, height);
      if (imageSrc) {
        try {
          const bagImage = await loadCorsImage(imageSrc);
          coverDraw(ctx, bagImage, width, height);
        } catch {
          if (bag && bag.naturalWidth > 0) {
            coverDraw(ctx, bag, width, height);
          }
        }
      }
      ctx.globalCompositeOperation = PRINT_BLEND;
      ctx.drawImage(canvas.toCanvasElement(multiplier), 0, 0);
      const dataUrl = output.toDataURL("image/png");
      if (dataUrl.length < 32) throw new Error("empty");
      return dataUrl;
    } finally {
      if (previous) canvas.setActiveObject(previous);
      canvas.requestRenderAll();
    }
  };

  const [attaching, setAttaching] = useState(false);
  const attachMockup = async () => {
    if (!onAttachMockup) return;
    setAttaching(true);
    try {
      const dataUrl = await renderPreview();
      if (dataUrl) await onAttachMockup(dataUrl);
    } catch {
      toast.error(copy.downloadFailed);
    } finally {
      setAttaching(false);
    }
  };

  const downloadPreview = async () => {
    setDownloading(true);
    try {
      const dataUrl = await renderPreview();
      if (!dataUrl) return;
      const link = document.createElement("a");
      const slug = productName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      link.download = `${slug || "tote"}-custom-preview.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      toast.error(copy.downloadFailed);
    } finally {
      setDownloading(false);
    }
  };

  const go = (next: number) => {
    if (!canPage) return;
    onChange((next + slides.length) % slides.length);
  };

  const box = printOverlay;

  return (
    <>
    <div className='flex flex-col gap-4 lg:h-full lg:min-h-0'>
      <div className='flex flex-col gap-3 lg:flex-row'>
      <div
        ref={stageRef}
        className='product-customizer-stage relative aspect-[4/5] overflow-hidden bg-sand sm:aspect-[5/6] lg:min-w-0 lg:flex-1'
      >
        {imageSrc ? (
          <img
            ref={bagImgRef}
            src={imageSrc}
            alt={productImageAlt(current, language, imageAlt || productName)}
            className='pointer-events-none absolute inset-0 h-full w-full object-cover opacity-100'
            draggable={false}
          />
        ) : null}
        <canvas ref={canvasElRef} className='block' />
        {box ? (
          <>
            <div
              className='pointer-events-none absolute z-[8] border border-dashed border-canvas/85'
              style={{
                left: box.left,
                top: box.top,
                width: box.width,
                height: box.height,
              }}
            />
            <span
              className='pointer-events-none absolute z-10 rounded-full bg-ink/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-canvas backdrop-blur-sm'
              style={{
                left: box.left,
                top: Math.max(8, box.top - 8),
                transform: "translateY(-100%)",
              }}
            >
              {copy.printAreaLabel}
            </span>
          </>
        ) : null}

        {canPage ? (
          <>
            <button
              type='button'
              aria-label={copy.prevImage}
              onClick={() => go(index - 1)}
              className='absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-canvas/55 text-ink backdrop-blur-sm transition hover:bg-canvas/90'
            >
              <Chevron direction='left' />
            </button>
            <button
              type='button'
              aria-label={copy.nextImage}
              onClick={() => go(index + 1)}
              className='absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-canvas/55 text-ink backdrop-blur-sm transition hover:bg-canvas/90'
            >
              <Chevron direction='right' />
            </button>
          </>
        ) : null}
      </div>

      {canPage ? (
        <div className='no-scrollbar flex shrink-0 gap-2 overflow-x-auto p-1 lg:order-first lg:max-h-[calc(100vh-12rem)] lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden'>
          {slides.map((image, slideIndex) => {
            const thumb = productImageSrc(image);
            const active = slideIndex === index;
            return (
              <button
                key={thumb ?? slideIndex}
                type='button'
                onClick={() => onChange(slideIndex)}
                aria-label={`${productName} ${slideIndex + 1}`}
                className={`h-20 w-20 shrink-0 overflow-hidden transition ${
                  active
                    ? "ring-2 ring-ink ring-offset-2 ring-offset-canvas"
                    : "opacity-70 hover:opacity-100"
                }`}
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt={productImageAlt(
                      image,
                      language,
                      imageAlt || productName,
                    )}
                    className='h-full w-full object-cover'
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
      </div>

      <div className='space-y-4 rounded-2xl border border-line bg-canvas p-4'>
        <div>
          <p className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
            {copy.customizerTitle}
          </p>
          <p className='mt-2 text-sm leading-6 text-ink-muted'>
            {copy.customizerHint}
          </p>
        </div>

        <div className='flex flex-wrap gap-2'>
          <input
            ref={fileRef}
            type='file'
            accept='image/png,image/svg+xml,.png,.svg'
            className='sr-only'
            onChange={onUpload}
          />
          <button
            type='button'
            onClick={() => fileRef.current?.click()}
            className='rounded-full bg-ink px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-canvas transition hover:bg-ink/90'
          >
            {copy.uploadLogo}
          </button>
          <button
            type='button'
            onClick={addText}
            className='rounded-full border border-line px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink transition hover:border-ink/40'
          >
            {copy.addText}
          </button>
          <button
            type='button'
            onClick={() => setTemplateOpen(true)}
            className='rounded-full border border-line px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink transition hover:border-ink/40'
          >
            {copy.templates}
          </button>
          <button
            type='button'
            disabled={activeKind === "none"}
            onClick={removeSelected}
            className='rounded-full border border-line px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink transition hover:border-ink/40 disabled:cursor-not-allowed disabled:opacity-35'
          >
            {copy.removeSelected}
          </button>
        </div>
        <p className='text-[11px] text-ink-muted'>{copy.uploadHint}</p>

        <label className='block'>
          <span className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
            {copy.addText}
          </span>
          <input
            type='text'
            value={textValue}
            onChange={(event) => {
              const next = event.target.value;
              setTextValue(next);
              if (activeKind === "text") updateActiveText({ text: next });
            }}
            placeholder={copy.textPlaceholder}
            className='mt-2 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm outline-none focus:border-ink/40'
          />
        </label>

        <div className='grid gap-3 sm:grid-cols-2'>
          <label className='block'>
            <span className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
              {copy.fontFamily}
            </span>
            <select
              value={fontFamily}
              onChange={(event) => {
                const next = event.target.value;
                setFontFamily(next);
                updateActiveText({ fontFamily: next });
              }}
              className='mt-2 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm outline-none focus:border-ink/40'
            >
              {FONT_FAMILIES.map((font) => (
                <option key={font.label} value={font.value}>
                  {font.label}
                </option>
              ))}
            </select>
          </label>
          <label className='block'>
            <span className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
              {copy.fontSize}
            </span>
            <div className='mt-2 flex items-center gap-3'>
              <input
                type='range'
                min={12}
                max={96}
                value={fontSize}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setFontSize(next);
                  updateActiveText({ fontSize: next });
                }}
                className='w-full accent-sage-dark'
              />
              <span className='w-8 text-right text-sm tabular-nums'>
                {fontSize}
              </span>
            </div>
          </label>
        </div>

        <div className='grid gap-3 sm:grid-cols-2'>
          <label className='block'>
            <span className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
              {copy.fontColor}
            </span>
            <div className='mt-2 flex items-center gap-2'>
              <input
                type='color'
                value={fontColor}
                onChange={(event) => {
                  const next = event.target.value;
                  setFontColor(next);
                  updateActiveText({ fill: next });
                }}
                className='h-10 w-12 cursor-pointer rounded-lg border border-line bg-canvas p-1'
              />
              <input
                type='text'
                value={fontColor}
                onChange={(event) => {
                  const next = event.target.value;
                  setFontColor(next);
                  if (/^#[0-9a-f]{6}$/i.test(next)) {
                    updateActiveText({ fill: next });
                  }
                }}
                className='w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm uppercase outline-none focus:border-ink/40'
              />
            </div>
          </label>
          <div>
            <p className='text-xs uppercase tracking-[0.16em] text-ink-muted'>
              {copy.textAlign}
            </p>
            <div className='mt-2 grid grid-cols-3 gap-2'>
              {(
                [
                  ["left", copy.alignLeft],
                  ["center", copy.alignCenter],
                  ["right", copy.alignRight],
                ] as const
              ).map(([value, label]) => {
                const active = textAlign === value;
                return (
                  <button
                    key={value}
                    type='button'
                    aria-pressed={active}
                    onClick={() => {
                      setTextAlign(value);
                      updateActiveText({ textAlign: value });
                    }}
                    className={`rounded-full px-2 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] transition ${
                      active
                        ? "bg-ink text-canvas"
                        : "border border-line text-ink hover:border-ink/40"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <button
          type='button'
          disabled={downloading}
          onClick={downloadPreview}
          className='w-full rounded-full bg-sage-dark py-3.5 text-sm font-bold uppercase tracking-[0.16em] text-white transition hover:bg-sage disabled:opacity-50'
        >
          {downloading ? copy.saveDesign : copy.downloadPreview}
        </button>
        {onAttachMockup ? (
          <button
            type='button'
            disabled={attaching}
            onClick={() => void attachMockup()}
            aria-live='polite'
            className='w-full rounded-full border border-ink py-3.5 text-sm font-bold uppercase tracking-[0.16em] text-ink transition hover:bg-ink hover:text-canvas disabled:opacity-50'
          >
            {attaching ? copy.saveDesign : mockupAttached && attachedLabel ? attachedLabel : attachLabel}
          </button>
        ) : null}
      </div>
    </div>
    <TemplateModal
      open={templateOpen}
      onClose={() => setTemplateOpen(false)}
      templates={templates}
      selectedId={selectedTemplateId}
      title={copy.templatesTitle}
      allLabel={copy.templatesAll}
      closeLabel={copy.closeTemplates}
      onSelect={(template) => void applyTemplate(template)}
    />
    </>
  );
}

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg width='18' height='18' viewBox='0 0 24 24' fill='none' aria-hidden>
      <path
        d={direction === "left" ? "M14.5 6 8.5 12l6 6" : "M9.5 6l6 6-6 6"}
        stroke='currentColor'
        strokeWidth='1.8'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );
}
