import type { Route } from './+types/home';
import { seo } from '@/lib/seo';
import { getProducts } from '@/api/ecommerce-api';
import { brand } from '@/constants/brand';
import { Hero } from '@/components/home/hero';
import { Personalization } from '@/components/home/personalization';
import { GarmentTypes } from '@/components/home/garment-types';
import { ProductGrid } from '@/components/product-grid';
import { Quality } from '@/components/home/quality';
import { HowItWorks } from '@/components/home/how-it-works';
import { Bulk } from '@/components/home/bulk';
import { Contact } from '@/components/home/contact';
export function meta({matches,location}:Route.MetaArgs) { return seo({matches,location},{title:'HAGO LA MÍA — No es moda. Es tu idea.',description:'Indumentaria personalizada en Argentina desde una unidad. Elegí tu remera o buzo, contanos tu idea y hacé una prenda que sea 100% vos.',image:brand.image,jsonLd:[{'@context':'https://schema.org','@type':'WebSite',name:brand.name},{'@context':'https://schema.org','@type':'Organization',name:brand.name,description:'Marca argentina de indumentaria personalizada desde una unidad.'}]}); }
export async function loader() { try { const {products}=await getProducts({limit:4,exclude_types:'subscription',sort_by:'order',order:'ASC'}); return {products,error:false}; } catch {return {products:[],error:true};} }
export default function HomePage({loaderData}:Route.ComponentProps) {return <><Hero/><Personalization/><GarmentTypes/><ProductGrid products={loaderData.products} error={loaderData.error}/><Quality/><HowItWorks/><Bulk/><Contact/></>;}
