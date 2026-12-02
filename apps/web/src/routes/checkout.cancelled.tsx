import type { Route } from './+types/checkout.cancelled';
import { seo } from '@/lib/seo';
import { brand } from '@/constants/brand';
import { CheckoutResult } from '@/components/checkout-result';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Compra sin completar | HAGO LA MÍA',description:'No se realizó ningún cobro y tu carrito sigue intacto. Podés volver para retomar tu compra cuando quieras.',image:brand.image,noindex:true});}
export default function Cancelled(){return <CheckoutResult success={false}/>;}
