import { data } from 'react-router';
import type { Route } from './+types/not-found';
import { seo } from '@/lib/seo';
import { brand } from '@/constants/brand';
import { NotFoundContent } from '@/components/not-found-content';
export function loader(){return data(null,{status:404});}
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Página no encontrada | HAGO LA MÍA',description:'La página que buscás no está disponible. Volvé a la tienda para descubrir prendas personalizables y hacer la tuya.',image:brand.image,noindex:true});}
export default function NotFound(){return <NotFoundContent/>;}
