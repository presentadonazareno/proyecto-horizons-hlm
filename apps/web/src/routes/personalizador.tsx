import type { Route } from './+types/personalizador';
import { getProducts, type ProductListItem } from '@/api/ecommerce-api';
import { seo } from '@/lib/seo';
import { brand } from '@/constants/brand';
import { PersonalizerCanvas } from '@/components/personalizador/personalizer-canvas';

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Personalizador — Diseñá tu prenda | HAGO LA MÍA',
		description: 'Subí tu diseño y mirá cómo queda en cada parte de la prenda. Mové, escalá, rotá, ajustá la opacidad y elegí el color en el personalizador 2D de HAGO LA MÍA.',
		image: brand.image,
	});
}

export async function loader({ url }: Route.LoaderArgs) {
	const garment = url.searchParams.get('garment') || 'tee';
	let products: ProductListItem[] = [];
	try {
		({ products } = await getProducts({ limit: 200, exclude_types: 'subscription' }));
	} catch {
		// Sin catálogo el personalizador sigue funcionando: solo se ofrece enviar el diseño.
	}
	return { garment, products };
}

export default function PersonalizadorPage({ loaderData }: Route.ComponentProps) {
	return (
		<section className="personalizador-page">
			<div className="personalizador-head section-rail">
				<p className="eyebrow">PERSONALIZADOR 2D</p>
				<h1>Diseñá tu prenda.</h1>
				<p className="personalizador-lead">Subí tu imagen y mirá cómo queda en cada parte. Cuando termines, elegí talle y color y finalizá la compra: tu archivo viaja junto con el pedido.</p>
			</div>
			<PersonalizerCanvas initialGarment={loaderData.garment} products={loaderData.products} />
		</section>
	);
}
