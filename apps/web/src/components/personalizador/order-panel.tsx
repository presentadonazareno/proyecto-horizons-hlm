import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Minus, Plus, Send, ShoppingBag } from 'lucide-react';
import { type ProductListItem, getProductQuantities } from '@/api/ecommerce-api';
import { cartLineFromVariant, useCart } from '@/hooks/use-ecommerce-cart';
import { useProductOptions } from '@/hooks/use-product-options';
import { pocketbaseClient } from '@/lib/pocketbase-client';
import { garmentKeyOf } from '@/lib/personalization';

/** Error con un mensaje pensado para mostrarse tal cual a la persona. */
export class UserError extends Error {}

export type CollectedDesign = {
	/** Archivos originales que subió la persona (uno por imagen distinta). */
	artwork: File[];
	/** Fotos JPG de cada vista con diseño, para que el taller vea cómo quedó. */
	previews: File[];
	config: Record<string, unknown>;
	/** Miniatura chica para mostrar en el carrito. */
	thumb: string;
	views: string[];
	garment: string;
	garmentName: string;
	color: string;
};

type Props = {
	products: ProductListItem[];
	garmentKey: string;
	garmentName: string;
	hasDesign: boolean;
	collect: () => Promise<CollectedDesign>;
	onPickColor: (hex: string) => void;
};

const COLOR_HEX: [string, string][] = [
	['blanco', '#ffffff'], ['negro', '#111111'], ['celeste', '#8ec5e8'], ['marino', '#1d2f5c'], ['azul', '#1d2f5c'],
	['bordo', '#6d1f2f'], ['rojo', '#c8282d'], ['verde', '#2e7d4f'], ['gris', '#8a8f98'], ['amarillo', '#f2c230'],
	['naranja', '#ee7b30'], ['rosa', '#e98cae'], ['violeta', '#6b4a8f'], ['morado', '#6b4a8f'], ['lila', '#b9a3d6'], ['beige', '#e6d8c3'],
];
const hexForColorName = (name: string): string | null => {
	const n = name.toLowerCase();
	return COLOR_HEX.find(([k]) => n.includes(k))?.[1] ?? null;
};

/** Guarda el diseño (archivos + posiciones) en PocketBase y devuelve el id del registro. */
async function saveDesign(
	d: CollectedDesign,
	meta: { productId: string; variantId: string; productTitle: string; note: string },
): Promise<string> {
	const fd = new FormData();
	fd.append('product_id', meta.productId);
	fd.append('variant_id', meta.variantId);
	fd.append('product_title', meta.productTitle);
	fd.append('side', 'multi');
	fd.append('config', JSON.stringify(d.config));
	fd.append('note', meta.note.slice(0, 1000));
	d.artwork.forEach(f => fd.append('artwork', f));
	d.previews.forEach(f => fd.append('previews', f));
	const record = await pocketbaseClient.collection('designs').create(fd);
	const stored = Array.isArray(record.artwork) ? record.artwork.length : 0;
	if (stored < d.artwork.length) {
		throw new UserError('El servidor todavía no está listo para recibir archivos. Avisanos y lo resolvemos.');
	}
	return record.id as string;
}

const messageOf = (e: unknown): string =>
	e instanceof UserError ? e.message : 'No pudimos guardar tu diseño. Revisá tu conexión e intentá otra vez.';

export function OrderPanel({ products, garmentKey, garmentName, hasDesign, collect, onPickColor }: Props) {
	const choices = products.filter(p => p.purchasable && garmentKeyOf(p.title) === garmentKey);
	const [productId, setProductId] = useState('');
	const product = choices.find(p => p.id === productId) ?? choices[0];
	if (!product) {
		return <InquiryForm garmentKey={garmentKey} garmentName={garmentName} hasDesign={hasDesign} collect={collect} />;
	}
	return (
		<OrderForm
			key={product.id}
			product={product}
			choices={choices}
			onSelectProduct={setProductId}
			hasDesign={hasDesign}
			collect={collect}
			onPickColor={onPickColor}
		/>
	);
}

type FormProps = {
	product: ProductListItem;
	choices: ProductListItem[];
	onSelectProduct: (id: string) => void;
	hasDesign: boolean;
	collect: () => Promise<CollectedDesign>;
	onPickColor: (hex: string) => void;
};

function OrderForm({ product, choices, onSelectProduct, hasDesign, collect, onPickColor }: FormProps) {
	const picker = useProductOptions(product);
	const cart = useCart();
	const navigate = useNavigate();
	const [quantity, setQuantity] = useState(1);
	const [note, setNote] = useState('');
	const [busy, setBusy] = useState(false);
	const [added, setAdded] = useState(false);
	const [error, setError] = useState('');
	const saved = useRef<{ key: string; id: string } | null>(null);
	const pickColorRef = useRef(onPickColor);
	pickColorRef.current = onPickColor;

	const customFieldId = product.custom_fields[0]?.id;
	const colorOption = product.options.find(o => /color/i.test(o.title));
	const colorValue = colorOption ? picker.selection[colorOption.id] : undefined;

	// Que la vista previa tenga el mismo color que la variante elegida.
	useEffect(() => {
		const hex = colorValue ? hexForColorName(colorValue) : null;
		if (hex) pickColorRef.current(hex);
	}, [colorValue]);

	const variant = picker.variant;
	const price = variant?.sale_price_formatted || variant?.price_formatted || product.price_formatted;
	const canBuy = hasDesign && picker.canAddToCart && !!customFieldId && !busy;

	const submit = async (goToCart: boolean) => {
		if (!variant || !customFieldId) return;
		setBusy(true);
		setError('');
		setAdded(false);
		try {
			if (variant.manage_inventory) {
				const result = await getProductQuantities({ fields: 'inventory_quantity', product_ids: [product.id] });
				const stock = result.variants.find(v => v.id === variant.id)?.inventory_quantity ?? 0;
				const existing = cart.lines.find(l => l.variantId === variant.id)?.quantity ?? 0;
				if (quantity + existing > stock) {
					throw new UserError(`Hay ${stock} unidades disponibles de esta opción. Revisá la cantidad y tu carrito.`);
				}
			}
			const d = await collect();
			const key = JSON.stringify(d.config) + d.artwork.map(f => f.name + f.size).join('|') + variant.id + note;
			let id = saved.current?.key === key ? saved.current.id : null;
			if (!id) {
				id = await saveDesign(d, { productId: product.id, variantId: variant.id, productTitle: product.title, note });
				saved.current = { key, id };
			}
			cart.addLine(cartLineFromVariant({
				product, variant, quantity, customFieldId, designId: id,
				personalization: { version: 2, id, garmentName: d.garmentName, color: d.color, views: d.views, thumb: d.thumb },
			}));
			if (goToCart) {
				navigate('/carrito');
			} else {
				setAdded(true);
			}
		} catch (e) {
			setError(messageOf(e));
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="pz-order">
			{choices.length > 1 && (
				<label className="pz-field">Modelo
					<select value={product.id} onChange={e => onSelectProduct(e.target.value)}>
						{choices.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
					</select>
				</label>
			)}
			<p className="pz-price">{price}</p>
			{product.options.map(option => (
				<fieldset className="pz-opts" key={option.id}>
					<legend>{option.title}</legend>
					<div>
						{[...new Set(option.values.map(v => v.value))].map(value => (
							<button type="button" key={value} className={`pz-chip${picker.selection[option.id] === value ? ' on' : ''}`}
								aria-pressed={picker.selection[option.id] === value}
								disabled={!picker.isValueAvailable(option.id, value)}
								onClick={() => { picker.select(option.id, value); setQuantity(1); setAdded(false); }}>
								{value}
							</button>
						))}
					</div>
				</fieldset>
			))}
			<div className="pz-qty">
				<span>Cantidad</span>
				<button type="button" aria-label="Restar una unidad" disabled={quantity <= 1} onClick={() => setQuantity(q => Math.max(1, q - 1))}><Minus size={14} /></button>
				<strong>{quantity}</strong>
				<button type="button" aria-label="Sumar una unidad" disabled={picker.maxQuantity !== null && quantity >= picker.maxQuantity} onClick={() => setQuantity(q => q + 1)}><Plus size={14} /></button>
			</div>
			<label className="pz-field">Comentarios para el taller (opcional)
				<textarea rows={2} maxLength={300} value={note} onChange={e => setNote(e.target.value)} placeholder="Ej.: quiero el logo más chico" />
			</label>
			{!customFieldId && (
				<p className="pz-err" role="alert">Esta prenda todavía no está lista para recibir diseños en la tienda. Escribinos y lo resolvemos.</p>
			)}
			{!hasDesign && <p className="pz-note">Subí tu imagen en al menos una vista para poder comprar.</p>}
			<div className="pz-btns">
				<button type="button" className="pz-primary" disabled={!canBuy} onClick={() => submit(true)}>
					<ShoppingBag size={15} /> {busy ? 'Subiendo tu diseño…' : 'Agregar y finalizar compra'}
				</button>
				<button type="button" disabled={!canBuy} onClick={() => submit(false)}>Agregar al carrito</button>
			</div>
			<div aria-live="polite">
				{error && <p className="pz-err" role="alert">{error}</p>}
				{added && <p className="pz-ok">Agregada con tu diseño. Podés seguir diseñando otra vista o <a href="/carrito">ir al carrito</a>.</p>}
			</div>
			<p className="pz-note">Tu archivo original se guarda junto con el pedido, así lo imprimimos con la mejor calidad.</p>
		</div>
	);
}

function InquiryForm({ garmentKey, garmentName, hasDesign, collect }: Pick<Props, 'garmentKey' | 'garmentName' | 'hasDesign' | 'collect'>) {
	const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
	const [error, setError] = useState('');

	const send = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const fd = new FormData(e.currentTarget);
		setState('sending');
		setError('');
		try {
			const d = await collect();
			const note = `Nombre: ${fd.get('name')} | Email: ${fd.get('email')} | ${fd.get('message') || 'Sin comentarios'}`;
			await saveDesign(d, { productId: 'personalizador', variantId: garmentKey, productTitle: garmentName, note });
			setState('done');
		} catch (err) {
			setError(messageOf(err));
			setState('error');
		}
	};

	if (state === 'done') {
		return <p className="pz-ok" role="status">¡Listo! Recibimos tu diseño. Te escribimos al email que dejaste para coordinar talle, cantidad y pago.</p>;
	}
	return (
		<form className="pz-form" onSubmit={send}>
			<p className="pz-note">Esta prenda todavía no se vende online. Enviá tu diseño y te contactamos para coordinar el pedido.</p>
			<label>Tu nombre<input name="name" required maxLength={100} autoComplete="name" /></label>
			<label>Tu email<input name="email" type="email" required autoComplete="email" /></label>
			<label>Comentarios (talle, cantidad…)<textarea name="message" rows={3} maxLength={600} /></label>
			<button type="submit" className="pz-primary" disabled={!hasDesign || state === 'sending'}>
				<Send size={15} /> {state === 'sending' ? 'Enviando…' : 'Enviar mi diseño'}
			</button>
			{!hasDesign && <p className="pz-note">Subí tu imagen en al menos una vista para poder enviarlo.</p>}
			{error && <p className="pz-err" role="alert">{error}</p>}
		</form>
	);
}
