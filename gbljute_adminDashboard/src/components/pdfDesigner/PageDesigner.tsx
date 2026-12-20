import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ChangeEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { toast } from 'react-toastify';
import { API_BASE_URL, getAccessToken } from '@/utils';
import { convertImageToWebp } from '@/components/media/convertImageToWebp';
import { ImageGuideNote } from '@/components/media/ImageGuideNote';
import { HeadlessSelect } from '@/components/ui/HeadlessSelect';
import type {
  CanvasElement,
  CanvasField,
  CatalogueDesign,
  DesignFont,
  DesignFullPage,
  DesignLanguage,
  FontWeight,
  QrTarget,
  TextStyle,
} from '@/types/catalogueDesign.types';
import {
  FIELD_LABEL,
  FONT_STACK,
  PAGE_H,
  PAGE_W,
  PX_PER_MM,
  SAFE_MARGIN,
  STARTERS,
  createElement,
  newId,
  starterElements,
  type StarterKey,
} from './elements';

/* ---------------- data shown inside live fields ---------------- */
export type DesignerData = {
  collections: { name: string; count: number }[];
  phones: { label: string; number: string }[];
  emails: { label: string; address: string }[];
  addresses: { title: string; lines: string }[];
  /** Product photo used by starter layouts when the page has no photo of its own. */
  sampleImage: string;
};

type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
type Drag =
  | { kind: 'move'; id: string; startX: number; startY: number; orig: CanvasElement }
  | { kind: 'resize'; id: string; handle: Handle; startX: number; startY: number; orig: CanvasElement; keepRatio: boolean }
  | { kind: 'rotate'; id: string; cx: number; cy: number; orig: CanvasElement };
type Guide = { axis: 'x' | 'y'; at: number };

const FONT_LABEL: Record<DesignFont, string> = { jakarta: 'Plus Jakarta Sans', inter: 'Inter', serif: 'Serif (Georgia)', sans: 'Sans (Helvetica)' };
const QR_LABEL: Record<QrTarget, string> = { catalogue: 'Online catalogue', quote: 'Request a quotation', contact: 'Contact page', register: 'Buyer registration' };
const TYPE_LABEL: Record<CanvasElement['type'], string> = { text: 'Text', field: 'Live field', image: 'Image', shape: 'Shape', qr: 'QR code', logo: 'Logo' };
const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const HANDLE_POS: Record<Handle, CSSProperties> = {
  nw: { left: 0, top: 0, cursor: 'nwse-resize' }, n: { left: '50%', top: 0, cursor: 'ns-resize' }, ne: { left: '100%', top: 0, cursor: 'nesw-resize' },
  e: { left: '100%', top: '50%', cursor: 'ew-resize' }, se: { left: '100%', top: '100%', cursor: 'nwse-resize' }, s: { left: '50%', top: '100%', cursor: 'ns-resize' },
  sw: { left: 0, top: '100%', cursor: 'nesw-resize' }, w: { left: 0, top: '50%', cursor: 'ew-resize' },
};
const round = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable);

/* ---------------- element rendering (mirrors the PDF HTML) ---------------- */
function textStyle(el: TextStyle): CSSProperties {
  return {
    fontFamily: FONT_STACK[el.font], fontSize: `${el.size}pt`, fontWeight: el.weight, color: el.color, textAlign: el.align,
    justifyContent: { top: 'flex-start', middle: 'center', bottom: 'flex-end' }[el.valign], lineHeight: el.lineHeight,
    letterSpacing: `${el.letterSpacing}em`, textTransform: el.uppercase ? 'uppercase' : 'none', fontStyle: el.italic ? 'italic' : 'normal',
    display: 'flex', flexDirection: 'column', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
  };
}

function FakeQr({ dark, light }: { dark: string; light: string }) {
  const cells = useMemo(() => {
    const out: [number, number][] = [];
    let seed = 7;
    for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
      const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
      seed = (seed * 9301 + 49297) % 233280;
      if (!finder && seed / 233280 > 0.55) out.push([x, y]);
    }
    return out;
  }, []);
  const finder = (x: number, y: number) => <g key={`${x}-${y}`}><rect x={x} y={y} width={7} height={7} fill={dark} /><rect x={x + 1} y={y + 1} width={5} height={5} fill={light} /><rect x={x + 2} y={y + 2} width={3} height={3} fill={dark} /></g>;
  return <svg viewBox="-1 -1 23 23" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{ background: light }}>
    {cells.map(([x, y]) => <rect key={`${x}.${y}`} x={x} y={y} width={1} height={1} fill={dark} />)}
    {finder(0, 0)}{finder(14, 0)}{finder(0, 14)}
  </svg>;
}

function FieldContent({ field, design, data, language }: { field: CanvasField; design: CatalogueDesign; data: DesignerData; language: DesignLanguage }) {
  const row: CSSProperties = { display: 'flex', justifyContent: 'space-between', gap: '4mm', borderBottom: '1px solid color-mix(in srgb, currentColor 22%, transparent)', paddingBottom: '.35em' };
  const date = new Date().toLocaleDateString(language, { month: 'long', year: 'numeric' });
  switch (field) {
    case 'brandName': return <>{design.brand.name}</>;
    case 'catalogueTitle': return <>{design.brand.catalogueTitle[language] || design.brand.catalogueTitle.en}</>;
    case 'website': return <>{design.brand.website}</>;
    case 'date': return <>{date}</>;
    case 'collections': return <span style={{ display: 'flex', flexDirection: 'column', gap: '.35em' }}>
      {(data.collections.length ? data.collections : [{ name: 'Collection', count: 0 }]).map((c, i) => <span key={c.name} style={{ ...row, ...(i === 0 ? { borderTop: row.borderBottom, paddingTop: '.35em' } : {}) }}><span>{c.name}</span><em style={{ fontStyle: 'normal', opacity: 0.75 }}>{c.count} products</em></span>)}
    </span>;
    case 'contacts': return <span style={{ display: 'flex', flexDirection: 'column', gap: '.35em' }}>
      {data.phones.map(p => <span key={p.number}><span style={{ display: 'inline-block', minWidth: '22mm', opacity: 0.7 }}>{p.label}</span><b>{p.number}</b></span>)}
      {data.emails.map(e => <span key={e.address}><span style={{ display: 'inline-block', minWidth: '22mm', opacity: 0.7 }}>{e.label}</span><b>{e.address}</b></span>)}
      {!data.phones.length && !data.emails.length && <span>Phones and email from Website › Settings</span>}
    </span>;
    case 'addresses': return <span style={{ display: 'flex', flexDirection: 'column' }}>
      {data.addresses.map(a => <span key={a.title} style={{ display: 'flex', flexDirection: 'column', marginBottom: '.6em' }}><b>{a.title}</b><span>{a.lines}</span></span>)}
      {!data.addresses.length && <span>Addresses from Website › Settings</span>}
    </span>;
    default: return null;
  }
}

function ElementView({ el, design, data, language }: { el: CanvasElement; design: CatalogueDesign; data: DesignerData; language: DesignLanguage }) {
  switch (el.type) {
    case 'text': return <div style={{ ...textStyle(el), width: '100%', height: '100%' }} dir="auto"><span>{el.text[language] || el.text.en}</span></div>;
    case 'field': return <div style={{ ...textStyle(el), width: '100%', height: '100%' }}><span><FieldContent field={el.field} design={design} data={data} language={language} /></span></div>;
    case 'image': return el.src
      ? <img src={el.src} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: el.fit, borderRadius: `${el.radius}mm`, display: 'block' }} />
      : <div style={{ width: '100%', height: '100%', borderRadius: `${el.radius}mm`, background: 'repeating-linear-gradient(45deg,#d9d3c7,#d9d3c7 3mm,#e8e2d6 3mm,#e8e2d6 6mm)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5c574e', fontSize: '9pt', fontFamily: FONT_STACK.inter }}>Choose an image</div>;
    case 'shape': return <div style={{ width: '100%', height: '100%', background: el.noFill ? 'transparent' : el.fill, border: `${el.strokeWidth}mm solid ${el.strokeWidth ? el.stroke : 'transparent'}`, borderRadius: el.shape === 'ellipse' ? '50%' : `${el.radius}mm`, boxSizing: 'border-box' }} />;
    case 'qr': return <FakeQr dark={el.dark} light={el.light} />;
    case 'logo': {
      const src = el.variant === 'dark' ? design.brand.logoOnDark || design.brand.logo : design.brand.logo;
      return src ? <img src={src} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'left center', display: 'block' }} />
        : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', fontFamily: FONT_STACK[design.theme.fonts.heading], fontWeight: 800, letterSpacing: '.18em', fontSize: `${clamp(el.h * 1.6, 6, 40)}pt`, color: el.variant === 'dark' ? '#fbf9f5' : design.theme.colors.primary }}>{design.brand.name}</div>;
    }
    default: return null;
  }
}

/* ---------------- property inputs ---------------- */
const input = 'w-full rounded border border-slate-300 px-2 py-1 text-sm';
function Num({ label, value, onChange, step = 0.5, min, max, unit }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; unit?: string }) {
  return <label className="block text-xs text-slate-600">{label}{unit ? ` (${unit})` : ''}
    <input type="number" className={input} value={round(value)} step={step} min={min} max={max} onChange={e => { const v = Number(e.target.value); if (Number.isFinite(v)) onChange(min !== undefined || max !== undefined ? clamp(v, min ?? -Infinity, max ?? Infinity) : v); }} />
  </label>;
}
function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <label className="block text-xs text-slate-600">{label}
    <span className="mt-0.5 flex items-center gap-1">
      <input type="color" className="h-8 w-10 rounded border border-slate-300" value={value} onChange={e => onChange(e.target.value)} />
      <input className={`${input} font-mono`} value={value} maxLength={7} onChange={e => { if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) onChange(e.target.value.toLowerCase()); }} />
    </span>
  </label>;
}
function Pick<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div className="block text-xs text-slate-600"><span aria-hidden="true">{label}</span>
    <div className="mt-0.5"><HeadlessSelect aria-label={label} size="sm" value={String(value)} onChange={v => onChange(options.find(([k]) => String(k) === v)![0])}
      options={options.map(([k, text]) => ({ value: String(k), label: text }))} /></div>
  </div>;
}
function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />{label}</label>;
}
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <div className="space-y-2 border-b border-slate-200 p-3"><h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>{children}</div>;
}

async function uploadImage(file: File): Promise<string> {
  const webp = await convertImageToWebp(file);
  const body = new FormData();
  body.append('image', webp, `${file.name.replace(/\.[^.]+$/, '') || 'pdf-image'}.webp`);
  const response = await fetch(`${API_BASE_URL}/catalogue/template-images`, { method: 'POST', headers: { Authorization: `Bearer ${getAccessToken() || ''}` }, body });
  const payload = await response.json().catch(() => ({})) as { data?: { url?: string }; message?: string };
  if (!response.ok || !payload.data?.url) throw new Error(payload.message || 'Image upload failed.');
  return payload.data.url;
}

/* ---------------- designer ---------------- */
export function PageDesigner({ kind, page, design, data, language, onLanguage, onChange, onClose }: {
  kind: 'cover' | 'back';
  page: DesignFullPage;
  design: CatalogueDesign;
  data: DesignerData;
  language: DesignLanguage;
  onLanguage: (language: DesignLanguage) => void;
  onChange: (page: DesignFullPage) => void;
  onClose: () => void;
}) {
  const elements = page.canvas.elements;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.75);
  const [snapGrid, setSnapGrid] = useState(true);
  const [showGuides, setShowGuides] = useState(true);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [uploading, setUploading] = useState(false);
  const pastRef = useRef<CanvasElement[][]>([]);
  const futureRef = useRef<CanvasElement[][]>([]);
  const [, setHistoryVersion] = useState(0);
  const past = pastRef.current;
  const future = futureRef.current;
  const bumpHistory = () => setHistoryVersion(v => v + 1);
  const drag = useRef<Drag | null>(null);
  const dragMoved = useRef(false);
  const lastPush = useRef(0);
  const pageRef = useRef(page);
  pageRef.current = page;
  const fileInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<string | null>(null);

  const selected = elements.find(el => el.id === selectedId) ?? null;
  const scale = PX_PER_MM * zoom;

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const setElements = useCallback((next: CanvasElement[]) => onChangeRef.current({ ...pageRef.current, canvas: { elements: next } }), []);
  const snapshot = useCallback((force = false) => {
    const now = Date.now();
    if (!force && now - lastPush.current < 700) return;
    lastPush.current = now;
    pastRef.current = [...pastRef.current.slice(-49), structuredClone(pageRef.current.canvas.elements)];
    futureRef.current = [];
    bumpHistory();
  }, []);
  const commit = useCallback((next: CanvasElement[], force = true) => { snapshot(force); setElements(next); }, [snapshot, setElements]);
  const patch = useCallback((id: string, changes: Partial<CanvasElement>) => {
    snapshot(false);
    setElements(pageRef.current.canvas.elements.map(el => el.id === id ? { ...el, ...changes } as CanvasElement : el));
  }, [snapshot, setElements]);

  const undo = useCallback(() => {
    const prev = pastRef.current[pastRef.current.length - 1];
    if (!prev) return;
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [structuredClone(pageRef.current.canvas.elements), ...futureRef.current].slice(0, 50);
    setElements(prev);
    bumpHistory();
  }, [setElements]);
  const redo = useCallback(() => {
    const [next, ...rest] = futureRef.current;
    if (!next) return;
    futureRef.current = rest;
    pastRef.current = [...pastRef.current, structuredClone(pageRef.current.canvas.elements)];
    setElements(next);
    bumpHistory();
  }, [setElements]);

  const add = (el: CanvasElement) => { commit([...elements, el]); setSelectedId(el.id); };
  const remove = useCallback((id: string) => { commit(pageRef.current.canvas.elements.filter(el => el.id !== id)); setSelectedId(null); }, [commit]);
  const duplicate = useCallback((id: string) => {
    const el = pageRef.current.canvas.elements.find(e => e.id === id);
    if (!el) return;
    const copy = { ...structuredClone(el), id: newId(), x: el.x + 5, y: el.y + 5, locked: false };
    commit([...pageRef.current.canvas.elements, copy]);
    setSelectedId(copy.id);
  }, [commit]);
  const reorder = (id: string, where: 'front' | 'forward' | 'backward' | 'back') => {
    const list = [...elements];
    const i = list.findIndex(el => el.id === id);
    if (i < 0) return;
    const [el] = list.splice(i, 1);
    const to = where === 'front' ? list.length : where === 'back' ? 0 : where === 'forward' ? Math.min(list.length, i + 1) : Math.max(0, i - 1);
    list.splice(to, 0, el!);
    commit(list);
  };

  /* keyboard */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
      if (mod && event.key.toLowerCase() === 'y') { event.preventDefault(); redo(); return; }
      if (event.key === 'Escape') { setSelectedId(null); return; }
      const el = pageRef.current.canvas.elements.find(e => e.id === selectedId);
      if (!el) return;
      if (mod && event.key.toLowerCase() === 'd') { event.preventDefault(); duplicate(el.id); return; }
      if (el.locked) return;
      if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); remove(el.id); return; }
      const step = event.shiftKey ? 5 : 1;
      const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      const delta = move[event.key];
      if (delta) { event.preventDefault(); patch(el.id, { x: round(el.x + delta[0]), y: round(el.y + delta[1]) }); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, undo, redo, duplicate, remove, patch]);

  /* pointer: move / resize / rotate */
  const moveImpl = useRef<(event: PointerEvent) => void>(() => undefined);
  moveImpl.current = (event: PointerEvent) => {
    const snapMove = (el: CanvasElement, x: number, y: number) => {
      const found: Guide[] = [];
      const targetsX = [0, SAFE_MARGIN, PAGE_W / 2, PAGE_W - SAFE_MARGIN, PAGE_W];
      const targetsY = [0, SAFE_MARGIN, PAGE_H / 2, PAGE_H - SAFE_MARGIN, PAGE_H];
      for (const other of pageRef.current.canvas.elements) {
        if (other.id === el.id) continue;
        targetsX.push(other.x, other.x + other.w / 2, other.x + other.w);
        targetsY.push(other.y, other.y + other.h / 2, other.y + other.h);
      }
      const snapAxis = (pos: number, size: number, targets: number[], axis: 'x' | 'y') => {
        let best: { d: number; value: number; at: number } | null = null;
        for (const offset of [0, size / 2, size]) for (const t of targets) {
          const d = Math.abs(pos + offset - t);
          if (d < 1.5 && (!best || d < best.d)) best = { d, value: t - offset, at: t };
        }
        if (best) { found.push({ axis, at: best.at }); return best.value; }
        return snapGrid ? Math.round(pos) : pos;
      };
      const nx = snapAxis(x, el.w, targetsX, 'x');
      const ny = snapAxis(y, el.h, targetsY, 'y');
      setGuides(found);
      return { x: round(nx), y: round(ny) };
    };
    const d = drag.current;
    if (!d) return;
    dragMoved.current = true;
    const list = pageRef.current.canvas.elements;
    if (d.kind === 'move') {
      const dx = (event.clientX - d.startX) / scale;
      const dy = (event.clientY - d.startY) / scale;
      const pos = snapMove(d.orig, d.orig.x + dx, d.orig.y + dy);
      setElements(list.map(el => el.id === d.id ? { ...el, ...pos } : el));
    } else if (d.kind === 'resize') {
      const rad = (d.orig.rotation * Math.PI) / 180;
      const gx = (event.clientX - d.startX) / scale;
      const gy = (event.clientY - d.startY) / scale;
      let lx = gx * Math.cos(rad) + gy * Math.sin(rad);
      let ly = -gx * Math.sin(rad) + gy * Math.cos(rad);
      const sx = d.handle.includes('e') ? 1 : d.handle.includes('w') ? -1 : 0;
      const sy = d.handle.includes('s') ? 1 : d.handle.includes('n') ? -1 : 0;
      const minH = d.orig.type === 'shape' ? 0.2 : 2;
      let w = sx ? Math.max(2, d.orig.w + sx * lx) : d.orig.w;
      let h = sy ? Math.max(minH, d.orig.h + sy * ly) : d.orig.h;
      if ((d.keepRatio || event.shiftKey || d.orig.type === 'qr') && sx && sy) {
        const ratio = d.orig.w / d.orig.h;
        if (w / h > ratio) h = w / ratio; else w = h * ratio;
      } else if (snapGrid) { w = Math.max(2, Math.round(w)); h = Math.max(minH, sy ? Math.round(h * 10) / 10 : h); }
      lx = sx * (w - d.orig.w);
      ly = sy * (h - d.orig.h);
      const cxLocal = lx / 2;
      const cyLocal = ly / 2;
      const cx = d.orig.x + d.orig.w / 2 + cxLocal * Math.cos(rad) - cyLocal * Math.sin(rad);
      const cy = d.orig.y + d.orig.h / 2 + cxLocal * Math.sin(rad) + cyLocal * Math.cos(rad);
      setElements(list.map(el => el.id === d.id ? { ...el, w: round(w), h: round(h), x: round(cx - w / 2), y: round(cy - h / 2) } : el));
    } else {
      let angle = (Math.atan2(event.clientY - d.cy, event.clientX - d.cx) * 180) / Math.PI + 90;
      if (event.shiftKey) angle = Math.round(angle / 15) * 15;
      else for (const t of [-180, -90, 0, 90, 180, 270]) if (Math.abs(angle - t) < 3) angle = t;
      if (angle > 180) angle -= 360;
      setElements(list.map(el => el.id === d.id ? { ...el, rotation: Math.round(angle) } : el));
    }
  };
  const onPointerMove = useCallback((event: PointerEvent) => moveImpl.current(event), []);

  const onPointerUp = useCallback(() => {
    if (drag.current && !dragMoved.current) { pastRef.current = pastRef.current.slice(0, -1); bumpHistory(); }
    drag.current = null;
    setGuides([]);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
  }, [onPointerMove]);

  const startDrag = (event: ReactPointerEvent, next: Drag) => {
    event.preventDefault();
    event.stopPropagation();
    snapshot(true);
    dragMoved.current = false;
    drag.current = next;
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };
  useEffect(() => () => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
  }, [onPointerMove, onPointerUp]);

  /* images */
  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const src = await uploadImage(file);
      const target = replaceTarget.current;
      if (target === '__background') onChange({ ...pageRef.current, backgroundImage: src });
      else if (target) patch(target, { src } as Partial<CanvasElement>);
      else add({ ...createElement('image', page, design), src } as CanvasElement);
      toast.success('Image uploaded.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setUploading(false);
      replaceTarget.current = null;
    }
  };
  const chooseFile = (target: string | null) => { replaceTarget.current = target; fileInput.current?.click(); };

  const applyStarter = (key: StarterKey) => {
    if (elements.length && !window.confirm('Replace everything on this page with the starter layout? You can undo this.')) return;
    commit(starterElements(kind, key, page, design, data.sampleImage));
    setSelectedId(null);
  };

  /* ---------- properties of the selected element ---------- */
  const props = (() => {
    if (!selected) return null;
    const set = (changes: Partial<CanvasElement>) => patch(selected.id, changes);
    const textControls = (el: TextStyle) => <>
      <div className="grid grid-cols-2 gap-2">
        <Pick label="Font" value={el.font} options={Object.entries(FONT_LABEL) as [DesignFont, string][]} onChange={v => set({ font: v })} />
        <Num label="Size" unit="pt" value={el.size} min={4} max={140} onChange={v => set({ size: v })} />
        <Pick label="Weight" value={el.weight} options={[[300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'Semibold'], [700, 'Bold'], [800, 'Extra bold']] as [FontWeight, string][]} onChange={v => set({ weight: v })} />
        <Color label="Colour" value={el.color} onChange={v => set({ color: v })} />
        <Pick label="Align" value={el.align} options={[['left', 'Left'], ['center', 'Centre'], ['right', 'Right']]} onChange={v => set({ align: v })} />
        <Pick label="Vertical" value={el.valign} options={[['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']]} onChange={v => set({ valign: v })} />
        <Num label="Line height" value={el.lineHeight} step={0.05} min={0.7} max={3} onChange={v => set({ lineHeight: v })} />
        <Num label="Letter spacing" unit="em" value={el.letterSpacing} step={0.01} min={-0.1} max={1} onChange={v => set({ letterSpacing: v })} />
      </div>
      <div className="flex gap-4"><Check label="CAPITALS" checked={el.uppercase} onChange={v => set({ uppercase: v })} /><Check label="Italic" checked={el.italic} onChange={v => set({ italic: v })} /></div>
    </>;
    return <>
      <Panel title={TYPE_LABEL[selected.type]}>
        {selected.type === 'text' && <label className="block text-xs text-slate-600">Text ({language.toUpperCase()}){language !== 'en' && !selected.text[language] && <span className="text-slate-400"> · empty uses English</span>}
          <textarea rows={4} dir="auto" className={input} value={selected.text[language]} maxLength={1000} placeholder={language !== 'en' ? selected.text.en : ''}
            onChange={e => set({ text: { ...selected.text, [language]: e.target.value } })} />
        </label>}
        {selected.type === 'field' && <><Pick label="Shows" value={selected.field} options={Object.entries(FIELD_LABEL) as [CanvasField, string][]} onChange={v => set({ field: v })} />
          <p className="text-xs text-slate-500">Filled automatically when the PDF is made.</p></>}
        {(selected.type === 'text' || selected.type === 'field') && textControls(selected)}
        {selected.type === 'image' && <>
          <button type="button" className="btn-secondary w-full" disabled={uploading} onClick={() => chooseFile(selected.id)}>{uploading ? 'Uploading…' : selected.src ? 'Replace image' : 'Upload image'}</button>
          <ImageGuideNote guide="pdfPhoto" />
          <div className="grid grid-cols-2 gap-2">
            <Pick label="Fit" value={selected.fit} options={[['cover', 'Fill the box (crop)'], ['contain', 'Show whole image']]} onChange={v => set({ fit: v })} />
            <Num label="Corner radius" unit="mm" value={selected.radius} min={0} max={200} onChange={v => set({ radius: v })} />
          </div>
        </>}
        {selected.type === 'shape' && <div className="grid grid-cols-2 gap-2">
          <Pick label="Shape" value={selected.shape} options={[['rect', 'Rectangle / line'], ['ellipse', 'Circle / oval']]} onChange={v => set({ shape: v })} />
          <Num label="Corner radius" unit="mm" value={selected.radius} min={0} max={200} onChange={v => set({ radius: v })} />
          <Color label="Fill" value={selected.fill} onChange={v => set({ fill: v })} />
          <div className="pt-5"><Check label="No fill" checked={selected.noFill} onChange={v => set({ noFill: v })} /></div>
          <Color label="Border" value={selected.stroke} onChange={v => set({ stroke: v })} />
          <Num label="Border width" unit="mm" value={selected.strokeWidth} step={0.1} min={0} max={20} onChange={v => set({ strokeWidth: v })} />
        </div>}
        {selected.type === 'qr' && <>
          <Pick label="Opens" value={selected.target} options={Object.entries(QR_LABEL) as [QrTarget, string][]} onChange={v => set({ target: v })} />
          <div className="grid grid-cols-2 gap-2"><Color label="Dots" value={selected.dark} onChange={v => set({ dark: v })} /><Color label="Background" value={selected.light} onChange={v => set({ light: v })} /></div>
          <p className="text-xs text-slate-500">The editor shows a sample pattern; the PDF and live preview show the real code. Keep strong contrast so phones can scan it.</p>
        </>}
        {selected.type === 'logo' && <>
          <Pick label="Version" value={selected.variant} options={[['light', 'Logo for light pages'], ['dark', 'Logo for dark pages']]} onChange={v => set({ variant: v })} />
          <p className="text-xs text-slate-500">Upload the logos in the Brand tab. Without a logo the brand name is shown.</p>
        </>}
      </Panel>
      <Panel title="Position and size">
        <div className="grid grid-cols-2 gap-2">
          <Num label="Left" unit="mm" value={selected.x} onChange={v => set({ x: v })} />
          <Num label="Top" unit="mm" value={selected.y} onChange={v => set({ y: v })} />
          <Num label="Width" unit="mm" value={selected.w} min={0.2} max={420} onChange={v => set({ w: v })} />
          <Num label="Height" unit="mm" value={selected.h} min={0.2} max={500} onChange={v => set({ h: v })} />
          <Num label="Rotation" unit="°" step={1} value={selected.rotation} min={-360} max={360} onChange={v => set({ rotation: v })} />
          <Num label="Opacity" unit="%" step={5} value={Math.round(selected.opacity * 100)} min={0} max={100} onChange={v => set({ opacity: v / 100 })} />
        </div>
        <div className="flex flex-wrap gap-1 text-xs">
          <button type="button" className="rounded border px-2 py-1" onClick={() => set({ x: round((PAGE_W - selected.w) / 2) })}>Centre horizontally</button>
          <button type="button" className="rounded border px-2 py-1" onClick={() => set({ y: round((PAGE_H - selected.h) / 2) })}>Centre vertically</button>
        </div>
      </Panel>
      <Panel title="Arrange">
        <div className="grid grid-cols-2 gap-1 text-xs">
          <button type="button" className="rounded border px-2 py-1" onClick={() => reorder(selected.id, 'front')}>Bring to front</button>
          <button type="button" className="rounded border px-2 py-1" onClick={() => reorder(selected.id, 'forward')}>Forward</button>
          <button type="button" className="rounded border px-2 py-1" onClick={() => reorder(selected.id, 'back')}>Send to back</button>
          <button type="button" className="rounded border px-2 py-1" onClick={() => reorder(selected.id, 'backward')}>Backward</button>
          <button type="button" className="rounded border px-2 py-1" onClick={() => duplicate(selected.id)}>Duplicate (Ctrl+D)</button>
          <button type="button" className="rounded border px-2 py-1" onClick={() => set({ locked: !selected.locked })}>{selected.locked ? 'Unlock' : 'Lock'}</button>
          <button type="button" className="col-span-2 rounded border border-red-300 px-2 py-1 text-red-700" onClick={() => remove(selected.id)}>Delete (Del)</button>
        </div>
      </Panel>
    </>;
  })();

  const addButton = (label: string, onClick: () => void) =>
    <button type="button" className="rounded border border-slate-300 bg-white px-2 py-2 text-left text-xs hover:border-slate-500" onClick={onClick}>{label}</button>;

  return <div className="fixed inset-0 z-50 flex flex-col bg-slate-100" role="dialog" aria-modal="true" aria-label={kind === 'cover' ? 'Cover designer' : 'Thank-you page designer'}>
    <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="hidden" onChange={onFile} />
    {/* top bar */}
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-2">
      <h2 className="mr-2 font-semibold">{kind === 'cover' ? 'Cover designer' : 'Thank-you page designer'}</h2>
      <button type="button" className="rounded border px-2 py-1 text-sm disabled:opacity-40" disabled={!past.length} onClick={undo} title="Undo (Ctrl+Z)">↶ Undo</button>
      <button type="button" className="rounded border px-2 py-1 text-sm disabled:opacity-40" disabled={!future.length} onClick={redo} title="Redo (Ctrl+Shift+Z)">↷ Redo</button>
      <label className="ml-2 flex items-center gap-1 text-sm"><input type="checkbox" checked={snapGrid} onChange={e => setSnapGrid(e.target.checked)} />Snap</label>
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={showGuides} onChange={e => setShowGuides(e.target.checked)} />Safe-print margin</label>
      <div className="flex items-center gap-1 text-sm"><span aria-hidden="true">Zoom</span><HeadlessSelect aria-label="Zoom" size="sm" className="w-24" value={String(zoom)} onChange={v => setZoom(Number(v))} options={[0.5, 0.6, 0.75, 0.9, 1, 1.25].map(z => ({ value: String(z), label: `${Math.round(z * 100)}%` }))} /></div>
      <div className="flex items-center gap-1 text-sm"><span aria-hidden="true">Language</span><HeadlessSelect aria-label="Language" size="sm" className="w-20" value={language} onChange={v => onLanguage(v as DesignLanguage)} options={(['en', 'es', 'nl', 'de', 'ar'] as const).map(l => ({ value: l, label: l.toUpperCase() }))} /></div>
      <div className="flex items-center gap-1 text-sm"><span aria-hidden="true">Starter layout</span><HeadlessSelect aria-label="Starter layout" size="sm" className="w-44" placeholder="Choose…" value="" onChange={v => { if (v) applyStarter(v as StarterKey); }} options={STARTERS[kind].map(s => ({ value: s.key, label: s.label }))} /></div>
      <span className="ml-auto text-xs text-slate-500">Changes go into the template; press Save template after closing.</span>
      <button type="button" className="btn-primary" onClick={onClose}>Done</button>
    </div>

    <div className="flex min-h-0 flex-1">
      {/* add panel */}
      <aside className="w-56 shrink-0 overflow-y-auto border-r border-slate-200 bg-slate-50">
        <Panel title="Add">
          <div className="grid grid-cols-2 gap-1">
            {addButton('Heading', () => add(createElement('heading', page, design)))}
            {addButton('Text', () => add(createElement('text', page, design)))}
            {addButton(uploading ? 'Uploading…' : 'Image', () => chooseFile(null))}
            {addButton('Logo', () => add(createElement('logo', page, design)))}
            {addButton('Rectangle', () => add(createElement('rect', page, design)))}
            {addButton('Circle', () => add(createElement('ellipse', page, design)))}
            {addButton('Line', () => add(createElement('line', page, design)))}
            {addButton('QR code', () => add(createElement('qr', page, design)))}
          </div>
        </Panel>
        <Panel title="Live fields">
          <p className="text-xs text-slate-500">Filled automatically from your products and website settings.</p>
          <div className="grid gap-1">{(Object.keys(FIELD_LABEL) as CanvasField[]).map(f => <button key={f} type="button" className="rounded border border-slate-300 bg-white px-2 py-1.5 text-left text-xs hover:border-slate-500" onClick={() => add(createElement(f, page, design))}>{FIELD_LABEL[f]}</button>)}</div>
        </Panel>
        <Panel title="Page background">
          <Color label="Colour" value={page.background} onChange={v => onChange({ ...page, background: v })} />
          <button type="button" className="btn-secondary w-full" disabled={uploading} onClick={() => chooseFile('__background')}>{page.backgroundImage ? 'Replace background image' : 'Background image'}</button>
          {page.backgroundImage && <>
            <label className="block text-xs text-slate-600">Colour layer over the image ({page.overlayOpacity}%)
              <input type="range" className="w-full" min={0} max={95} value={page.overlayOpacity} onChange={e => onChange({ ...page, overlayOpacity: Number(e.target.value) })} />
            </label>
            <button type="button" className="text-xs text-red-700 underline" onClick={() => onChange({ ...page, backgroundImage: '' })}>Remove background image</button>
          </>}
          <ImageGuideNote guide="pdfBackground" />
        </Panel>
      </aside>

      {/* stage */}
      <main className="min-w-0 flex-1 overflow-auto p-8" onPointerDown={() => setSelectedId(null)}>
        <div style={{ width: PAGE_W * scale, height: PAGE_H * scale }} className="mx-auto shadow-xl">
          <div style={{ width: `${PAGE_W}mm`, height: `${PAGE_H}mm`, transform: `scale(${zoom})`, transformOrigin: 'top left', position: 'relative', overflow: 'hidden', background: page.background }}>
            {page.backgroundImage && <>
              <img src={page.backgroundImage} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
              <div style={{ position: 'absolute', inset: 0, background: page.background, opacity: page.overlayOpacity / 100 }} />
            </>}
            {elements.map((el, index) => {
              return <div key={el.id}
                onPointerDown={event => { event.stopPropagation(); setSelectedId(el.id); if (!el.locked) startDrag(event, { kind: 'move', id: el.id, startX: event.clientX, startY: event.clientY, orig: el }); }}
                style={{ position: 'absolute', left: `${el.x}mm`, top: `${el.y}mm`, width: `${el.w}mm`, height: `${el.h}mm`, transform: `rotate(${el.rotation}deg)`, opacity: el.opacity, zIndex: index + 3, cursor: el.locked ? 'default' : 'move', userSelect: 'none', touchAction: 'none' }}>
                <div style={{ width: '100%', height: '100%', overflow: 'hidden', borderRadius: el.type === 'image' ? `${el.radius}mm` : undefined }}>
                  <ElementView el={el} design={design} data={data} language={language} />
                </div>
              </div>;
            })}
            {selected && (() => { const el = selected; return <div style={{ position: 'absolute', left: `${el.x}mm`, top: `${el.y}mm`, width: `${el.w}mm`, height: `${el.h}mm`, transform: `rotate(${el.rotation}deg)`, zIndex: 950, outline: `${2 / zoom}px solid #2563eb`, pointerEvents: 'none' }}>
                  {!el.locked && <>
                    {HANDLES.map(h => <span key={h} onPointerDown={event => startDrag(event, { kind: 'resize', id: el.id, handle: h, startX: event.clientX, startY: event.clientY, orig: el, keepRatio: el.type === 'image' && h.length === 2 })}
                      style={{ ...HANDLE_POS[h], position: 'absolute', width: 10 / zoom, height: 10 / zoom, marginLeft: -5 / zoom, marginTop: -5 / zoom, background: '#fff', border: `${1.5 / zoom}px solid #2563eb`, borderRadius: 2 / zoom, pointerEvents: 'auto' }} />)}
                    <span onPointerDown={event => {
                      const box = (event.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
                      startDrag(event, { kind: 'rotate', id: el.id, cx: box.left + box.width / 2, cy: box.top + box.height / 2, orig: el });
                    }} title="Rotate (Shift = 15° steps)"
                      style={{ position: 'absolute', left: '50%', top: -24 / zoom, width: 12 / zoom, height: 12 / zoom, marginLeft: -6 / zoom, background: '#2563eb', borderRadius: '50%', cursor: 'grab', pointerEvents: 'auto' }} />
                  </>}
                  {el.locked && <span style={{ position: 'absolute', right: 0, top: -16 / zoom, fontSize: 10 / zoom, background: '#2563eb', color: '#fff', padding: `0 ${4 / zoom}px` }}>locked</span>}
                </div>; })()}
            {showGuides && <div style={{ position: 'absolute', left: `${SAFE_MARGIN}mm`, top: `${SAFE_MARGIN}mm`, right: `${SAFE_MARGIN}mm`, bottom: `${SAFE_MARGIN}mm`, border: `${1 / zoom}px dashed rgba(220,38,38,.55)`, pointerEvents: 'none', zIndex: 999 }} />}
            {guides.map((g, i) => <div key={i} style={{ position: 'absolute', pointerEvents: 'none', zIndex: 1000, background: '#db2777', ...(g.axis === 'x' ? { left: `${g.at}mm`, top: 0, bottom: 0, width: 1 / zoom } : { top: `${g.at}mm`, left: 0, right: 0, height: 1 / zoom }) }} />)}
          </div>
        </div>
        <p className="mt-3 text-center text-xs text-slate-500">Drag to move · handles to resize (Shift keeps proportions) · blue dot to rotate · arrows nudge 1 mm (Shift 5 mm) · Ctrl+Z undo · Del removes. The dashed line is the safe-print margin.</p>
      </main>

      {/* properties + layers */}
      <aside className="w-72 shrink-0 overflow-y-auto border-l border-slate-200 bg-white">
        {props ?? <Panel title="Nothing selected"><p className="text-xs text-slate-500">Click an element on the page to edit it, or add one from the left.</p></Panel>}
        <Panel title={`Layers (${elements.length})`}>
          {!elements.length && <p className="text-xs text-slate-500">The page is empty. Pick a starter layout at the top.</p>}
          <ul className="space-y-0.5">
            {[...elements].reverse().map(el => <li key={el.id}>
              <button type="button" onClick={() => setSelectedId(el.id)}
                className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs ${el.id === selectedId ? 'bg-blue-50 text-blue-800' : 'hover:bg-slate-50'}`}>
                <span className="truncate">{TYPE_LABEL[el.type]}: {el.type === 'text' ? (el.text[language] || el.text.en || '…').slice(0, 28) : el.type === 'field' ? FIELD_LABEL[el.field] : el.type === 'qr' ? QR_LABEL[el.target] : el.type === 'shape' ? el.shape : el.type === 'logo' ? el.variant : 'photo'}</span>
                {el.locked && <span aria-label="locked">🔒</span>}
              </button>
            </li>)}
          </ul>
        </Panel>
      </aside>
    </div>
  </div>;
}
