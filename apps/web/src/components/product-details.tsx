import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, ArrowUpRight, Check, Minus, Plus } from 'lucide-react';
import { type Product, getProductQuantities, EcommerceTrackingEvent, trackEcommerceEvent } from '@/api/ecommerce-api';
import { useProductOptions } from '@/hooks/use-product-options';
import { cartLineFromVariant, useCart } from '@/hooks/use-ecommerce-cart';
import { ProductReviews } from '@/components/product-reviews';
import { garmentKeyOf } from '@/lib/personalization';

export function ProductDetails({ product }: { product: Product }) {
	const picker = useProductOptions(product);
	const cart = useCart();
	const [quantity, setQuantity] = useState(1);
	const [added, setAdded] = useState(false);
	const [isAdding, setIsAdding] = useState(false);
	const [addError, setAddError] = useState('');
	const [imageIndex, setImageIndex] = useState(0);

	const images = product.images.length ? [...product.images].sort((a, b) => a.order - b.order).map(i => i.url) : [product.image];

	useEffect(() => {
		const variant = product.variants[0];
		if (variant) {
			trackEcommerceEvent({ event: EcommerceTrackingEvent.ViewItem, items: [{ product, variant, quantity: 1 }] });
		}
	}, [product]);

	const add = async () => {
		const variant = picker.variant;
		if (!variant || !picker.canAddToCart || !product.purchasable) {
			return;
		}
		setIsAdding(true);
		setAddError('');
		try {
			if (variant.manage_inventory) {
				const result = await getProductQuantities({ fields: 'inventory_quantity', product_ids: [product.id] });
				const stock = result.variants.find(v => v.id === variant.id)?.inventory_quantity ?? 0;
				const existing = cart.lines.find(l => l.variantId === variant.id)?.quantity ?? 0;
				if (quantity + existing > stock) {
					setAddError(`Hay ${stock} unidades disponibles de esta opción. Revisá la cantidad y tu carrito.`);
					return;
				}
			}
			cart.addLine(cartLineFromVariant({ product, variant, quantity, customFieldId: product.custom_fields[0]?.id }));
			setAdded(true);
		} catch {
			setAddError('No pudimos comprobar la disponibilidad. Revisá tu conexión e intentá otra vez.');
		} finally {
			setIsAdding(false);
		}
	};

	return (
		<>
			<section className="product-detail section-rail">
				<Link className="back-link" to="/tienda"><ArrowLeft size={16} /> Volver a la tienda</Link>
				<div className="detail-layout">
					<div>
						<div className="detail-image">{images[imageIndex] && <img src={images[imageIndex]} alt={product.title} />}</div>
						{images.length > 1 && (
							<div className="image-thumbnails">
								{images.map((src, i) => (
									<button key={src} aria-label={`Ver foto ${i + 1}`} aria-pressed={imageIndex === i} onClick={() => setImageIndex(i)}>
										<img src={src} alt="" />
									</button>
								))}
							</div>
						)}
					</div>
					<div className="detail-copy">
						<p className="eyebrow">TU IDEA EMPIEZA CON UNA BUENA BASE</p>
						<h1>{product.title}</h1>
						<p className="detail-price">{picker.variant?.sale_price_formatted || picker.variant?.price_formatted || product.price_formatted}</p>
						<div className="product-description" dangerouslySetInnerHTML={{ __html: product.description }} />
						{product.options.map(option => (
							<fieldset className="variant-options" key={option.id}>
								<legend>{option.title}</legend>
								<div>
									{[...new Set(option.values.map(v => v.value))].map(value => (
										<button type="button" key={value} className={picker.selection[option.id] === value ? 'selected' : ''} aria-pressed={picker.selection[option.id] === value} disabled={!picker.isValueAvailable(option.id, value)} onClick={() => { picker.select(option.id, value); setQuantity(1); setAdded(false); setAddError(''); }}>
											{value}
										</button>
									))}
								</div>
							</fieldset>
						))}
						{!product.options.length && <p className="detail-note">Este producto tiene una única opción disponible en el catálogo. Para consultar otros talles o colores, escribinos antes de comprar.</p>}
						<div className="detail-personalize">
							<p>¿Querés estampar tu propio diseño? Probalo en frente, espalda y mangas con nuestro personalizador y enviános tu diseño.</p>
							<Link className="text-link" to={`/personalizador?garment=${garmentKeyOf(product.title) ?? 'tee'}`}>Diseñar esta prenda <ArrowUpRight size={17} /></Link>
						</div>
						<span className="quantity-label">Cantidad</span>
						<div className="quantity-control">
							<button aria-label="Restar una unidad" disabled={quantity <= 1} onClick={() => setQuantity(q => Math.max(1, q - 1))}><Minus size={16} /></button>
							<span>{quantity}</span>
							<button aria-label="Sumar una unidad" disabled={picker.maxQuantity !== null && quantity >= picker.maxQuantity} onClick={() => setQuantity(q => q + 1)}><Plus size={16} /></button>
						</div>
						{product.custom_fields.length > 0 && !product.custom_fields[0]?.id && (
							<p className="detail-note">Este producto requiere datos adicionales. Consultanos antes de comprar.</p>
						)}
						<button className="button dark full-width" disabled={!picker.canAddToCart || !product.purchasable || cart.isLoading || isAdding} onClick={add}>
							{isAdding ? 'Comprobando stock…' : added ? <><Check size={18} /> Agregada al carrito</> : <>Agregar al carrito <ArrowUpRight size={19} /></>}
						</button>
						<div aria-live="polite">
							{addError && <p className="form-error">{addError}</p>}
							{added && <Link className="text-link" to="/carrito">Ir a mi carrito <ArrowUpRight size={17} /></Link>}
							{(!picker.isInStock || !product.purchasable) && <p>No disponible por el momento.</p>}
						</div>
						<details>
							<summary>Calidad y cuidados</summary>
							<p>Lavá la prenda del revés con agua fría. No planches directamente sobre una estampa. Consultanos la composición exacta antes de elegir.</p>
						</details>
						<details>
							<summary>Pagos y envíos</summary>
							<p>Los medios de pago y opciones de envío habilitados se muestran en el checkout. Para personalizaciones, confirmamos los plazos según el diseño.</p>
							<Link to="/informacion">Más información</Link>
						</details>
						{product.additional_info.map(info => (
							<details key={info.id}>
								<summary>{info.title}</summary>
								<div dangerouslySetInnerHTML={{ __html: info.description }} />
							</details>
						))}
					</div>
				</div>
			</section>
			<ProductReviews product={product} />
		</>
	);
}
