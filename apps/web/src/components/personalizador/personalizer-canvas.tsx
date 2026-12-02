import { useCallback, useEffect, useRef, useState } from 'react';
import { AlignCenterHorizontal, FlipHorizontal, Trash2, Copy, Download, Upload } from 'lucide-react';
import type { ProductListItem } from '@/api/ecommerce-api';
import { OrderPanel, UserError, type CollectedDesign } from './order-panel';

/**
 * Canvas-based 2D garment personalizer, ported from the reference HTML editor.
 * Draws garment silhouettes (tee, long sleeve, hoodie, cap) on a <canvas>, lets
 * the visitor upload a design (PNG/JPG/SVG) and position, scale, rotate, set
 * opacity, mirror, center, remove and copy it across views. Pure client-side.
 */

/** Archivo original de cada imagen subida: es el que viaja con el pedido. */
const fileOf = new WeakMap<HTMLImageElement, File>();
const MAX_ARTWORK = 10 * 1024 * 1024;

const W = 600;
const H = 700;
const TAU = Math.PI * 2;
// DOMMatrix is a browser-only API; build it lazily so SSR import does not crash.
let mirCache: DOMMatrix | null = null;
const MIR = () => (mirCache ??= new DOMMatrix([-1, 0, 0, 1, W, 0]));

const SEAM = 'rgba(0,0,0,.18)';
const DARK = 'rgba(0,0,0,.28)';

type Opts = { back?: number; long?: number; hood?: number };

const line = (c: CanvasRenderingContext2D, w: number, s: string, fn: (c: CanvasRenderingContext2D) => void) => {
	c.save();
	c.lineWidth = w;
	c.strokeStyle = s;
	c.beginPath();
	fn(c);
	c.stroke();
	c.restore();
};

function bodyPath(o: Opts): Path2D {
	const p = new Path2D();
	const nk = o.back ? 100 : 135;
	if (o.hood) {
		p.moveTo(222, 88);
		p.bezierCurveTo(205, -5, 395, -5, 378, 88);
	} else {
		p.moveTo(225, 70);
		p.quadraticCurveTo(300, nk + (o.back ? 0 : 10), 375, 70);
	}
	if (o.long) {
		p.lineTo(470, 100); p.lineTo(580, 520); p.lineTo(515, 538); p.lineTo(465, 300); p.lineTo(465, 640);
		p.lineTo(135, 640); p.lineTo(135, 300); p.lineTo(85, 538); p.lineTo(20, 520); p.lineTo(130, 100);
	} else {
		p.lineTo(470, 95); p.lineTo(570, 230); p.lineTo(500, 278); p.lineTo(465, 250); p.lineTo(465, 640);
		p.lineTo(135, 640); p.lineTo(135, 250); p.lineTo(100, 278); p.lineTo(30, 230); p.lineTo(130, 95);
	}
	p.closePath();
	return p;
}

const bodyDet = (o: Opts) => (c: CanvasRenderingContext2D) => {
	const top = o.long ? 300 : 250;
	if (!o.hood) {
		const nk = o.back ? 100 : 135;
		line(c, 12, 'rgba(0,0,0,.16)', k => { k.moveTo(225, 70); k.quadraticCurveTo(300, nk + (o.back ? 0 : 10), 375, 70); });
	} else if (!o.back) {
		c.save(); c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(300, 92, 78, 34, 0, 0, TAU); c.fill(); c.restore();
		line(c, 3, DARK, k => { k.moveTo(268, 120); k.lineTo(266, 235); k.moveTo(332, 120); k.lineTo(334, 235); });
		line(c, 1.5, DARK, k => { k.moveTo(185, 480); k.lineTo(415, 480); k.lineTo(442, 585); k.lineTo(158, 585); k.closePath(); });
	} else {
		line(c, 1.5, SEAM, k => { k.moveTo(300, 60); k.lineTo(300, 140); k.moveTo(222, 88); k.quadraticCurveTo(300, 150, 378, 88); });
	}
	line(c, 1.5, SEAM, k => { k.moveTo(135, top); k.lineTo(135, 640); k.moveTo(465, top); k.lineTo(465, 640); k.moveTo(135, 618); k.lineTo(465, 618); });
	if (o.long) line(c, 1.5, SEAM, k => { k.moveTo(24, 500); k.lineTo(84, 517); k.moveTo(576, 500); k.lineTo(516, 517); });
};

function sleeveShort(): Path2D {
	const p = new Path2D();
	p.moveTo(130, 110); p.lineTo(470, 150); p.lineTo(455, 540); p.quadraticCurveTo(300, 585, 145, 555); p.closePath();
	return p;
}

function sleeveLong(wide: number): Path2D {
	const p = new Path2D();
	const w = wide ? 30 : 0;
	p.moveTo(140 - w, 60); p.lineTo(460 + w, 90); p.lineTo(430, 640); p.lineTo(170, 640); p.closePath();
	return p;
}

const sleeveShortDet = (c: CanvasRenderingContext2D) => line(c, 1.5, SEAM, k => { k.moveTo(143, 510); k.quadraticCurveTo(300, 540, 457, 500); });
const sleeveLongDet = (c: CanvasRenderingContext2D) => line(c, 1.5, SEAM, k => { k.moveTo(172, 595); k.lineTo(428, 595); });

function capFront(): Path2D {
	const p = new Path2D();
	p.moveTo(115, 440); p.bezierCurveTo(115, 140, 485, 140, 485, 440); p.closePath();
	p.ellipse(300, 458, 205, 55, 0, 0, TAU);
	return p;
}
function capBack(): Path2D {
	const p = new Path2D();
	p.moveTo(115, 470); p.bezierCurveTo(115, 140, 485, 140, 485, 470); p.quadraticCurveTo(300, 510, 115, 470); p.closePath();
	return p;
}
function capSide(): Path2D {
	const p = new Path2D();
	p.moveTo(190, 450); p.bezierCurveTo(190, 160, 500, 160, 520, 450); p.quadraticCurveTo(360, 485, 190, 450); p.closePath();
	p.moveTo(200, 432); p.lineTo(40, 455); p.quadraticCurveTo(22, 478, 52, 482); p.lineTo(210, 468); p.closePath();
	return p;
}
const capFrontDet = (c: CanvasRenderingContext2D) => {
	line(c, 1.5, SEAM, k => { k.moveTo(300, 150); k.lineTo(300, 440); });
	c.save(); c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.arc(300, 147, 9, 0, TAU); c.fill(); c.restore();
	line(c, 1.5, SEAM, k => { k.ellipse(300, 458, 205, 55, 0, 0, Math.PI); });
};
const capBackDet = (c: CanvasRenderingContext2D) => {
	line(c, 1.5, SEAM, k => { k.moveTo(300, 150); k.lineTo(300, 440); k.moveTo(150, 420); k.quadraticCurveTo(300, 455, 450, 420); });
};
const capSideDet = (c: CanvasRenderingContext2D) => {
	line(c, 1.5, SEAM, k => { k.moveTo(340, 168); k.quadraticCurveTo(290, 300, 205, 440); k.moveTo(200, 432); k.lineTo(210, 468); });
};

const TEE_ZONES = {
	front: { x: 185, y: 170, w: 230, h: 300 },
	back: { x: 185, y: 150, w: 230, h: 330 },
};
const COLORS_ALL = ['#ffffff', '#111111', '#1d2f5c', '#c8282d', '#2e7d4f', '#8a8f98', '#f2c230', '#e98cae', '#6b4a8f'];

type Zone = { x: number; y: number; w: number; h: number };
type ViewDef = {
	label: string;
	zone: Zone;
	path: () => Path2D;
	det: (c: CanvasRenderingContext2D) => void;
	mir: boolean;
};
type GarmentDef = { name: string; colors: string[]; views: Record<string, ViewDef> };

const V = (label: string, zone: Zone, path: () => Path2D, det: (c: CanvasRenderingContext2D) => void, mir = false): ViewDef => ({ label, zone, path, det, mir });

export const GARMENTS: Record<string, GarmentDef> = {
	tee: {
		name: 'Remera manga corta', colors: COLORS_ALL, views: {
			front: V('Frente', TEE_ZONES.front, () => bodyPath({}), bodyDet({})),
			back: V('Espalda', TEE_ZONES.back, () => bodyPath({ back: 1 }), bodyDet({ back: 1 })),
			sleeveL: V('Manga izquierda', { x: 170, y: 200, w: 260, h: 260 }, sleeveShort, sleeveShortDet),
			sleeveR: V('Manga derecha', { x: 170, y: 200, w: 260, h: 260 }, sleeveShort, sleeveShortDet, true),
		},
	},
	long: {
		name: 'Remera manga larga', colors: COLORS_ALL, views: {
			front: V('Frente', TEE_ZONES.front, () => bodyPath({ long: 1 }), bodyDet({ long: 1 })),
			back: V('Espalda', TEE_ZONES.back, () => bodyPath({ long: 1, back: 1 }), bodyDet({ long: 1, back: 1 })),
			sleeveL: V('Manga izquierda', { x: 195, y: 180, w: 210, h: 380 }, () => sleeveLong(0), sleeveLongDet),
			sleeveR: V('Manga derecha', { x: 195, y: 180, w: 210, h: 380 }, () => sleeveLong(0), sleeveLongDet, true),
		},
	},
	hoodie: {
		name: 'Buzo canguro', colors: ['#111111', '#1d2f5c', '#8a8f98', '#c8282d', '#2e7d4f', '#ffffff'], views: {
			front: V('Frente', { x: 185, y: 190, w: 230, h: 250 }, () => bodyPath({ long: 1, hood: 1 }), bodyDet({ long: 1, hood: 1 })),
			back: V('Espalda', { x: 180, y: 170, w: 240, h: 330 }, () => bodyPath({ long: 1, hood: 1, back: 1 }), bodyDet({ long: 1, hood: 1, back: 1 })),
			sleeveL: V('Manga izquierda', { x: 190, y: 180, w: 220, h: 380 }, () => sleeveLong(1), sleeveLongDet),
			sleeveR: V('Manga derecha', { x: 190, y: 180, w: 220, h: 380 }, () => sleeveLong(1), sleeveLongDet, true),
		},
	},
	cap: {
		name: 'Gorra', colors: ['#111111', '#1d2f5c', '#ffffff', '#c8282d', '#8a8f98'], views: {
			front: V('Frente', { x: 225, y: 215, w: 150, h: 150 }, capFront, capFrontDet),
			sideL: V('Lado izquierdo', { x: 270, y: 260, w: 170, h: 130 }, capSide, capSideDet),
			sideR: V('Lado derecho', { x: 270, y: 260, w: 170, h: 130 }, capSide, capSideDet, true),
			back: V('Atrás', { x: 225, y: 230, w: 150, h: 130 }, capBack, capBackDet),
		},
	},
};

export const GARMENT_ORDER = ['tee', 'long', 'hoodie', 'cap'];

type Design = {
	img: HTMLImageElement;
	x: number; y: number; s: number; r: number; o: number; flip: boolean;
	base: number;
};

type Designs = Record<string, Record<string, Design | undefined>>;

const zoneOf = (v: ViewDef): Zone => {
	const z = v.zone;
	return v.mir ? { x: W - z.x - z.w, y: z.y, w: z.w, h: z.h } : z;
};

const pathCache: Record<string, Path2D> = {};
const pathOf = (g: string, k: string): Path2D => {
	const id = g + '.' + k;
	if (pathCache[id]) return pathCache[id];
	const v = GARMENTS[g].views[k];
	const p = v.path();
	if (!v.mir) return (pathCache[id] = p);
	const m = new Path2D();
	m.addPath(p, MIR());
	return (pathCache[id] = m);
};

const place = (img: HTMLImageElement, v: ViewDef, from?: Design): Design => {
	const z = zoneOf(v);
	return {
		img,
		x: z.x + z.w / 2,
		y: z.y + z.h / 2,
		s: from ? from.s : 1,
		r: from ? from.r : 0,
		o: from ? from.o : 1,
		flip: from ? from.flip : false,
		base: Math.min(z.w / img.width, z.h / img.height),
	};
};

const isDark = (hex: string): boolean => {
	const n = parseInt(hex.slice(1), 16);
	return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 110;
};

const rgb2hex = (s: string): string => {
	const m = s.match(/\d+/g);
	return m ? '#' + m.slice(0, 3).map(x => (+x).toString(16).padStart(2, '0')).join('') : s;
};

type Props = {
	initialGarment?: string;
	onDesignChange?: (hasDesign: boolean) => void;
	/** Catálogo de la tienda, para poder comprar la prenda desde el personalizador. */
	products?: ProductListItem[];
};

export function PersonalizerCanvas({ initialGarment = 'tee', onDesignChange, products = [] }: Props) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const fileRef = useRef<HTMLInputElement>(null);
	const stateRef = useRef({
		garment: initialGarment,
		view: 'front',
		color: '#ffffff',
		custom: false,
		designs: {} as Designs,
	});
	const pathCacheRef = useRef(pathCache);
	const dragRef = useRef<{ dx: number; dy: number } | null>(null);
	const pinchRef = useRef(0);
	const ptsRef = useRef<Map<number, { x: number; y: number }>>(new Map());
	const [, setTick] = useState(0);
	const [overDrop, setOverDrop] = useState(false);

	const force = useCallback(() => setTick(t => t + 1), []);

	const curG = () => GARMENTS[stateRef.current.garment];
	const curV = () => curG().views[stateRef.current.view];
	const curD = () => stateRef.current.designs[stateRef.current.garment]?.[stateRef.current.view];

	const render = useCallback((guides: boolean) => {
		const cv = canvasRef.current;
		if (!cv) return;
		const ctx = cv.getContext('2d');
		if (!ctx) return;
		const st = stateRef.current;
		const v = curV();
		const d = curD();
		const path = pathOf(st.garment, st.view);

		ctx.clearRect(0, 0, W, H);
		ctx.save();
		ctx.shadowColor = 'rgba(20,30,45,.28)';
		ctx.shadowBlur = 26;
		ctx.shadowOffsetY = 14;
		ctx.fillStyle = st.color;
		ctx.fill(path);
		ctx.restore();

		ctx.save();
		ctx.clip(path);
		ctx.fillStyle = st.color;
		ctx.fillRect(0, 0, W, H);
		if (d) {
			ctx.save();
			ctx.globalAlpha = d.o;
			ctx.translate(d.x, d.y);
			ctx.rotate(d.r * Math.PI / 180);
			ctx.scale(d.flip ? -1 : 1, 1);
			const w = d.img.width * d.base * d.s;
			const h = d.img.height * d.base * d.s;
			ctx.drawImage(d.img, -w / 2, -h / 2, w, h);
			ctx.restore();
		}
		const g = ctx.createLinearGradient(0, 0, W, H);
		g.addColorStop(0, 'rgba(255,255,255,.16)');
		g.addColorStop(0.5, 'rgba(0,0,0,0)');
		g.addColorStop(1, 'rgba(0,0,0,.2)');
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, W, H);
		const r = ctx.createRadialGradient(300, 320, 120, 300, 320, 420);
		r.addColorStop(0, 'rgba(0,0,0,0)');
		r.addColorStop(1, 'rgba(0,0,0,.12)');
		ctx.fillStyle = r;
		ctx.fillRect(0, 0, W, H);
		ctx.save();
		if (v.mir) { ctx.translate(W, 0); ctx.scale(-1, 1); }
		v.det(ctx);
		ctx.restore();
		ctx.restore();

		ctx.save();
		ctx.lineWidth = 1.5;
		ctx.strokeStyle = 'rgba(0,0,0,.28)';
		ctx.stroke(path);
		ctx.restore();

		if (guides) {
			const z = zoneOf(v);
			ctx.save();
			ctx.setLineDash([7, 6]);
			ctx.lineWidth = 1.5;
			ctx.strokeStyle = isDark(st.color) ? 'rgba(255,255,255,.7)' : 'rgba(22,32,43,.55)';
			ctx.strokeRect(z.x, z.y, z.w, z.h);
			if (d) {
				ctx.translate(d.x, d.y);
				ctx.rotate(d.r * Math.PI / 180);
				const w = d.img.width * d.base * d.s;
				const h = d.img.height * d.base * d.s;
				ctx.strokeStyle = '#2f4bff';
				ctx.setLineDash([]);
				ctx.strokeRect(-w / 2, -h / 2, w, h);
			}
			ctx.restore();
		}
	}, []);

	const sync = useCallback(() => {
		const st = stateRef.current;
		const d = curD();
		const ds = st.designs[st.garment] ?? {};
		onDesignChange?.(Object.values(ds).some(Boolean));
		force();
		void d;
		void ds;
		render(true);
	}, [force, render, onDesignChange]);

	const switchGarment = useCallback((k: string) => {
		const st = stateRef.current;
		const prevG = st.garment;
		const prevD = st.designs[prevG] ?? {};
		const prevV = st.view;
		const src = prevD[prevV] || Object.values(prevD).find(Boolean);
		st.garment = k;
		if (!st.designs[k]) st.designs[k] = {};
		st.view = Object.keys(GARMENTS[k].views)[0];
		const t = st.designs[k];
		if (src && !Object.values(t).some(Boolean)) {
			t[st.view] = place(src.img, GARMENTS[k].views[st.view], src);
		}
		if (!st.custom && !GARMENTS[k].colors.includes(st.color)) st.color = GARMENTS[k].colors[0];
		sync();
	}, [sync]);

	const switchView = useCallback((k: string) => {
		stateRef.current.view = k;
		sync();
	}, [sync]);

	const setColor = useCallback((c: string, custom: boolean) => {
		const st = stateRef.current;
		st.color = c;
		st.custom = custom;
		sync();
	}, [sync]);

	const loadFile = useCallback((f: File | undefined) => {
		if (!f || !f.type.startsWith('image/')) {
			alert('Elegí un archivo de imagen (PNG, JPG o SVG).');
			return;
		}
		const img = new Image();
		img.onload = () => {
			fileOf.set(img, f);
			const st = stateRef.current;
			if (!st.designs[st.garment]) st.designs[st.garment] = {};
			st.designs[st.garment][st.view] = place(img, curV());
			sync();
		};
		img.onerror = () => alert('No pudimos abrir esa imagen. Probá con otro archivo.');
		img.src = URL.createObjectURL(f);
	}, [sync]);

	// Pointer / wheel handlers
	useEffect(() => {
		const cv = canvasRef.current;
		if (!cv) return;
		const pos = (e: PointerEvent) => {
			const r = cv.getBoundingClientRect();
			return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
		};
		const onDown = (e: PointerEvent) => {
			const d = curD();
			if (!d) return;
			cv.setPointerCapture(e.pointerId);
			ptsRef.current.set(e.pointerId, pos(e));
			if (ptsRef.current.size === 1) {
				const p = pos(e);
				dragRef.current = { dx: d.x - p.x, dy: d.y - p.y };
				cv.classList.add('drag');
			}
			if (ptsRef.current.size === 2) {
				const [a, b] = [...ptsRef.current.values()];
				pinchRef.current = Math.hypot(a.x - b.x, a.y - b.y);
				dragRef.current = null;
			}
		};
		const onMove = (e: PointerEvent) => {
			const d = curD();
			if (!d || !ptsRef.current.has(e.pointerId)) return;
			ptsRef.current.set(e.pointerId, pos(e));
			if (ptsRef.current.size === 2) {
				const [a, b] = [...ptsRef.current.values()];
				const dist = Math.hypot(a.x - b.x, a.y - b.y);
				if (pinchRef.current) d.s = Math.min(2.5, Math.max(0.1, d.s * dist / pinchRef.current));
				pinchRef.current = dist;
				sync();
			} else if (dragRef.current) {
				const p = pos(e);
				d.x = p.x + dragRef.current.dx;
				d.y = p.y + dragRef.current.dy;
				render(true);
			}
		};
		const end = (e: PointerEvent) => {
			ptsRef.current.delete(e.pointerId);
			dragRef.current = null;
			pinchRef.current = 0;
			cv.classList.remove('drag');
		};
		const onWheel = (e: WheelEvent) => {
			const d = curD();
			if (!d) return;
			e.preventDefault();
			d.s = Math.min(2.5, Math.max(0.1, d.s * (e.deltaY < 0 ? 1.06 : 0.94)));
			sync();
		};
		cv.addEventListener('pointerdown', onDown);
		cv.addEventListener('pointermove', onMove);
		cv.addEventListener('pointerup', end);
		cv.addEventListener('pointercancel', end);
		cv.addEventListener('wheel', onWheel, { passive: false });
		return () => {
			cv.removeEventListener('pointerdown', onDown);
			cv.removeEventListener('pointermove', onMove);
			cv.removeEventListener('pointerup', end);
			cv.removeEventListener('pointercancel', end);
			cv.removeEventListener('wheel', onWheel);
		};
	}, [render, sync]);

	// initial render
	useEffect(() => {
		sync();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const st = stateRef.current;
	const d = curD();
	const ds = st.designs[st.garment] ?? {};
	const garment = curG();

	const download = (k: string) => {
		const prev = st.view;
		st.view = k;
		render(false);
		const cv = canvasRef.current;
		if (cv) {
			const a = document.createElement('a');
			a.download = st.garment + '-' + k + '.png';
			a.href = cv.toDataURL('image/png');
			a.click();
		}
		st.view = prev;
		render(true);
	};

	/** Foto de una vista (fondo claro) en el ancho pedido. */
	const snapCanvas = (k: string, w: number): HTMLCanvasElement => {
		const cv = canvasRef.current!;
		const prev = st.view;
		st.view = k;
		render(false);
		const off = document.createElement('canvas');
		off.width = w;
		off.height = Math.round(w * H / W);
		const c = off.getContext('2d');
		if (c) {
			c.fillStyle = '#f4f6f8';
			c.fillRect(0, 0, off.width, off.height);
			c.drawImage(cv, 0, 0, off.width, off.height);
		}
		st.view = prev;
		render(true);
		return off;
	};

	/** Junta todo lo que hay que guardar con el pedido: archivos originales, fotos de las vistas y posiciones. */
	const collect = async (): Promise<CollectedDesign> => {
		const keys = Object.keys(garment.views).filter(k => ds[k]);
		if (!keys.length) throw new UserError('Subí tu imagen en al menos una vista.');
		const imgs: HTMLImageElement[] = [];
		keys.forEach(k => { const i = ds[k]!.img; if (!imgs.includes(i)) imgs.push(i); });
		const artwork = imgs.map((img, i) => {
			const f = fileOf.get(img);
			if (!f) throw new UserError('No encontramos el archivo de tu diseño. Subilo de nuevo.');
			if (f.size > MAX_ARTWORK) throw new UserError('Tu imagen pesa más de 10 MB. Probá con una versión más liviana.');
			return new File([f], `diseno-${i + 1}-${f.name}`.replace(/[^\w.-]+/g, '_'), { type: f.type });
		});
		const previews: File[] = [];
		for (const k of keys) {
			const blob = await new Promise<Blob | null>(res => snapCanvas(k, 560).toBlob(res, 'image/jpeg', 0.85));
			if (blob) previews.push(new File([blob], `${st.garment}-${k}.jpg`, { type: 'image/jpeg' }));
		}
		return {
			artwork,
			previews,
			thumb: snapCanvas(keys[0], 140).toDataURL('image/jpeg', 0.7),
			views: keys.map(k => garment.views[k].label),
			garment: st.garment,
			garmentName: garment.name,
			color: st.color,
			config: {
				version: 2,
				garment: st.garment,
				garmentName: garment.name,
				color: st.color,
				canvas: { width: W, height: H },
				views: keys.map(k => {
					const v = ds[k]!;
					return {
						view: k, label: garment.views[k].label, artwork: imgs.indexOf(v.img),
						x: Math.round(v.x), y: Math.round(v.y), scale: Number(v.s.toFixed(2)), rotation: v.r, opacity: v.o, flip: v.flip,
					};
				}),
			},
		};
	};

	const update = (patch: Partial<Design>) => {
		if (!d) return;
		Object.assign(d, patch);
		sync();
	};

	return (
		<div className="pz-app">
			<aside className="pz-panel">
				<section>
					<h2 className="pz-h2">Tu diseño</h2>
					<div
						className={`pz-drop${overDrop ? ' over' : ''}`}
						tabIndex={0}
						role="button"
						aria-label="Subir imagen"
						onClick={() => fileRef.current?.click()}
						onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileRef.current?.click(); } }}
						onDragOver={e => { e.preventDefault(); setOverDrop(true); }}
						onDragEnter={e => { e.preventDefault(); setOverDrop(true); }}
						onDragLeave={() => setOverDrop(false)}
						onDrop={e => { e.preventDefault(); setOverDrop(false); loadFile(e.dataTransfer.files[0]); }}
					>
						<Upload size={18} />
						<b>Subir imagen</b>
						<span>PNG, JPG o SVG. También podés arrastrarla acá.</span>
					</div>
					<input ref={fileRef} type="file" accept="image/*" hidden onChange={e => { loadFile(e.target.files?.[0]); if (fileRef.current) fileRef.current.value = ''; }} />
				</section>

				<section>
					<h2 className="pz-h2">Ajustes: <span>{garment.name} · {curV().label}</span></h2>
					<div className="pz-row">
						<label htmlFor="pz-size">Tamaño <span>{Math.round((d?.s ?? 1) * 100)}%</span></label>
						<input id="pz-size" type="range" min={10} max={250} value={Math.round((d?.s ?? 1) * 100)} disabled={!d}
							onChange={e => update({ s: Number(e.target.value) / 100 })} />
					</div>
					<div className="pz-row">
						<label htmlFor="pz-rot">Rotación <span>{d?.r ?? 0}°</span></label>
						<input id="pz-rot" type="range" min={-180} max={180} value={d?.r ?? 0} disabled={!d}
							onChange={e => update({ r: Number(e.target.value) })} />
					</div>
					<div className="pz-row">
						<label htmlFor="pz-opa">Opacidad <span>{Math.round((d?.o ?? 1) * 100)}%</span></label>
						<input id="pz-opa" type="range" min={10} max={100} value={Math.round((d?.o ?? 1) * 100)} disabled={!d}
							onChange={e => update({ o: Number(e.target.value) / 100 })} />
					</div>
					<div className="pz-btns">
						<button type="button" disabled={!d} onClick={() => { if (d) { const z = zoneOf(curV()); d.x = z.x + z.w / 2; d.y = z.y + z.h / 2; sync(); } }}><AlignCenterHorizontal size={15} /> Centrar</button>
						<button type="button" disabled={!d} onClick={() => update({ flip: !d?.flip })}><FlipHorizontal size={15} /> Espejar</button>
						<button type="button" disabled={!d} onClick={() => { delete st.designs[st.garment][st.view]; sync(); }}><Trash2 size={15} /> Quitar</button>
						<button type="button" disabled={!d} onClick={() => {
							if (!d) return;
							Object.keys(garment.views).forEach(k => { if (k !== st.view) st.designs[st.garment][k] = place(d.img, garment.views[k], d); });
							sync();
						}}><Copy size={15} /> Copiar a todas las vistas</button>
					</div>
				</section>

				<section>
					<h2 className="pz-h2">Color de la prenda</h2>
					<div className="pz-swatches">
						{garment.colors.map(c => (
							<button key={c} type="button" className={`pz-sw${!st.custom && c === st.color ? ' on' : ''}`} style={{ background: c }} aria-label={`Color ${c}`}
								onClick={() => setColor(c, false)} />
						))}
						<label className="pz-sw pz-sw-custom" aria-label="Color personalizado" style={{ background: st.custom ? st.color : '#fff' }}>
							<input type="color" value={st.color} onChange={e => setColor(e.target.value, true)} aria-label="Color personalizado" />
						</label>
					</div>
				</section>

				<section>
					<h2 className="pz-h2">Exportar</h2>
					<div className="pz-btns">
						<button type="button" className="pz-primary" disabled={!d} onClick={() => download(st.view)}><Download size={15} /> Descargar esta vista</button>
						<button type="button" disabled={!d} onClick={() => {
							const ks = Object.keys(garment.views);
							ks.forEach((k, i) => setTimeout(() => { download(k); if (i === ks.length - 1) sync(); }, i * 350));
						}}>Descargar todas</button>
					</div>
				</section>

				<section>
					<h2 className="pz-h2">Tu pedido</h2>
					<OrderPanel
						products={products}
						garmentKey={st.garment}
						garmentName={garment.name}
						hasDesign={Object.values(ds).some(Boolean)}
						collect={collect}
						onPickColor={hex => setColor(hex, true)}
					/>
				</section>
			</aside>

			<section className="pz-stage">
				<div className="pz-garments" role="group" aria-label="Prenda">
					{GARMENT_ORDER.map(k => (
						<button key={k} type="button" className={st.garment === k ? 'on' : ''} onClick={() => switchGarment(k)}>{GARMENTS[k].name}</button>
					))}
				</div>
				<div className="pz-tabs" role="tablist">
					{Object.keys(garment.views).map(k => (
						<button key={k} type="button" role="tab" className={`pz-tab${st.view === k ? ' on' : ''}${ds[k] ? ' has' : ''}`}
							aria-selected={st.view === k} onClick={() => switchView(k)}>
							{garment.views[k].label}<i />
						</button>
					))}
				</div>
				<div className="pz-canvas-wrap">
					<canvas ref={canvasRef} width={W} height={H} aria-label="Vista previa de la prenda" />
				</div>
				<p className="pz-hint">Arrastrá el diseño para moverlo. Con la rueda del mouse (o dos dedos) cambiás el tamaño. La línea punteada marca la zona de estampado.</p>
			</section>
		</div>
	);
}
