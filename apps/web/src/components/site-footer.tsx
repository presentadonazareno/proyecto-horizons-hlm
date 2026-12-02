import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { openCookiePreferences } from '@/lib/cookie-consent';
export function SiteFooter() { return <footer className="site-footer"><div className="footer-top"><Link to="/" className="footer-brand">HAGO LA MÍA<span>®</span></Link><p>Tu idea. Tu prenda. Tu manera.<br/>Indumentaria personalizada en Argentina.</p><a href="/#contacto">Hablemos <ArrowUpRight size={18}/></a></div><div className="footer-bottom"><span>© 2026 HAGO LA MÍA</span><Link to="/informacion">Pagos, envíos y preguntas</Link><button onClick={openCookiePreferences}>Configurar cookies</button><span>HECHO PARA SER VOS.</span></div></footer>; }
