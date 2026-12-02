import type { Route } from './+types/cart';
import { seo } from '@/lib/seo';
import { brand } from '@/constants/brand';
import { CartContent } from '@/components/cart-content';
export function meta({matches,location}:Route.MetaArgs) {return seo({matches,location},{title:'Tu carrito | HAGO LA MÍA',description:'Revisá las prendas de tu carrito, ajustá las cantidades y continuá al checkout de HAGO LA MÍA para elegir pago y envío.',image:brand.image,noindex:true});}
export default function CartPage(){return <CartContent/>;}
