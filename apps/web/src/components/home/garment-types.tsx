import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { garmentTypes } from '@/data/garment-types';

export function GarmentTypes() {
	return (
		<section id="elegir-prendas" className="garment-types-section section-rail">
			<div className="section-heading">
				<div>
					<p className="eyebrow">02 / ELEGÍ TU PRENDA</p>
					<h2>Empezá por la base.</h2>
				</div>
				<Link className="text-link" to="/personalizador">Abrir el personalizador <ArrowUpRight size={18} /></Link>
			</div>
			<div className="garment-types-grid">
				{garmentTypes.map(g => (
					<Link key={g.key} className="garment-type-card" to={`/personalizador?garment=${g.key}`}>
						<div className="garment-type-image">
							<img src={g.image} srcSet={g.srcset} sizes="(min-width: 768px) 33vw, 100vw" alt={g.name} loading="lazy" />
							<span className="garment-type-arrow"><ArrowUpRight size={20} /></span>
						</div>
						<div className="garment-type-caption">
							<strong>{g.name}</strong>
							<span>{g.desc}</span>
						</div>
					</Link>
				))}
			</div>
		</section>
	);
}
