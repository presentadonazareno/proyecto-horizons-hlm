import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
	index('routes/home.tsx'),
 route('tienda', 'routes/shop.tsx'),
 route('producto/:handle', 'routes/product.tsx'),
 route('personalizador', 'routes/personalizador.tsx'),
 route('carrito', 'routes/cart.tsx'),
 route('informacion', 'routes/information.tsx'),
 route('checkout/success', 'routes/checkout.success.tsx'),
 route('checkout/cancelled', 'routes/checkout.cancelled.tsx'),
 route('product/:handle', 'routes/product-redirect.ts'),
 route('cart', 'routes/cart-redirect.ts'),
 route('shop', 'routes/shop-redirect.ts'),
 route('checkout-success', 'routes/success-redirect.ts'),
 route('checkout-cancelled', 'routes/cancel-redirect.ts'),
 route('*', 'routes/not-found.tsx'),
	route('sitemap.xml', 'routes/sitemap.xml.ts'),
	route('robots.txt', 'routes/robots.txt.ts'),
	route('api/health', 'routes/api.health.ts'),
	route('api/*', 'routes/api.$.ts'),
] satisfies RouteConfig;
