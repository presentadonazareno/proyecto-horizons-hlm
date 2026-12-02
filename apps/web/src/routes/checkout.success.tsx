import type { Route } from './+types/checkout.success';
import { seo } from '@/lib/seo';
import { brand } from '@/constants/brand';
import { CheckoutResult } from '@/components/checkout-result';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Gracias por tu compra | HAGO LA MÍA',description:'Tu checkout se completó. Consultá el email de tu pedido para revisar el estado de pago y los siguientes pasos.',image:brand.image,noindex:true});}
export default function Success(){return <CheckoutResult success/>;}
