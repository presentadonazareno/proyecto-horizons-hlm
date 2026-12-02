import type { Route } from './+types/information';
import { seo } from '@/lib/seo';
import { brand } from '@/constants/brand';
import { faqs } from '@/data/faqs';
import { InformationContent } from '@/components/information-content';
export function meta({matches,location}:Route.MetaArgs){return seo({matches,location},{title:'Pagos, envíos y personalización | HAGO LA MÍA',description:'Respondemos tus preguntas sobre prendas personalizadas, talles, colores, medios de pago, producción y envíos de HAGO LA MÍA en Argentina.',image:brand.image,jsonLd:{'@context':'https://schema.org','@type':'FAQPage',mainEntity:faqs.map(f=>({'@type':'Question',name:f.q,acceptedAnswer:{'@type':'Answer',text:f.a}}))}});}
export default function Information(){return <InformationContent/>;}
