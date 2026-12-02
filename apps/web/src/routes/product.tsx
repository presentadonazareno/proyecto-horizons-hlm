import type { Route } from './+types/product';
import { EcommerceApiError, getProductByHandle, toPriceUnits } from '@/api/ecommerce-api';
import { seo } from '@/lib/seo';
import { brand } from '@/constants/brand';
import { ProductDetails } from '@/components/product-details';
export async function loader({params}:Route.LoaderArgs) {try {const product=await getProductByHandle(params.handle);if(product.type.value==='subscription')throw new Response('No disponible',{status:404});return {product};}catch(error){if(error instanceof EcommerceApiError&&error.status===404)throw new Response('Producto no encontrado',{status:404});throw error;}}
export function meta({matches,location,loaderData}:Route.MetaArgs) {if(!loaderData)return seo({matches,location},{title:'Prenda no encontrada | HAGO LA MÍA',description:'Esta prenda ya no está disponible. Descubrí otras opciones para hacer la tuya en nuestra tienda.',noindex:true,image:brand.image});const p=loaderData.product;return seo({matches,location},{...p.seo,image:p.seo.image||brand.image,jsonLd:{'@context':'https://schema.org','@type':'Product',name:p.title,description:p.seo.description,image:p.image,offers:{'@type':'Offer',price:toPriceUnits(p.price_in_cents,p.currency_info),priceCurrency:p.currency.toUpperCase(),availability:p.purchasable?'https://schema.org/InStock':'https://schema.org/OutOfStock'}}});}
export default function ProductPage({loaderData}:Route.ComponentProps) {return <ProductDetails key={loaderData.product.id} product={loaderData.product}/>;}
