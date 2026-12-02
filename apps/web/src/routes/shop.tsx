import type { Route } from './+types/shop';
import { getProducts } from '@/api/ecommerce-api';
import { seo } from '@/lib/seo';
import { brand } from '@/constants/brand';
import { ProductGrid } from '@/components/product-grid';
export function meta({matches,location}:Route.MetaArgs) {return seo({matches,location},{title:'Tienda — Prendas para hacer la tuya | HAGO LA MÍA',description:'Elegí remeras, buzos y gorras personalizables de HAGO LA MÍA. Descubrí precios y opciones disponibles para crear tu prenda desde una unidad en Argentina.',image:brand.image,jsonLd:{'@context':'https://schema.org','@type':'CollectionPage',name:'Tienda HAGO LA MÍA'}});}
export async function loader() {try { const {products}=await getProducts({limit:200,exclude_types:'subscription'});return {products,error:false};}catch {return {products:[],error:true};}}
export default function Shop({loaderData}:Route.ComponentProps) {return <ProductGrid products={loaderData.products} error={loaderData.error} full/>;}