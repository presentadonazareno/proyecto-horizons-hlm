export type GarmentType = {
	key: 'tee' | 'long' | 'hoodie' | 'cap';
	name: string;
	desc: string;
	image: string;
	srcset: string;
};

const img = (id: string) => `https://images.hostinger.com/44537be8-974c-4f04-8629-a7f88614937f/${id}.png`;
const srcset = (id: string) =>
	`${img(id)}?width=375 375w, ${img(id)}?width=768 768w, ${img(id)} 1024w`;

export const garmentTypes: GarmentType[] = [
	{
		key: 'hoodie',
		name: 'Buzo canguro',
		desc: 'Frente, dorso y mangas para tu diseño.',
		image: img('a7700855-3f25-4633-885e-52e88e1a5f29'),
		srcset: srcset('a7700855-3f25-4633-885e-52e88e1a5f29'),
	},
	{
		key: 'long',
		name: 'Remera manga larga',
		desc: 'Más superficie para tu idea.',
		image: img('456fe690-7eae-4410-b2b3-daec1385666d'),
		srcset: srcset('456fe690-7eae-4410-b2b3-daec1385666d'),
	},
	{
		key: 'cap',
		name: 'Gorra',
		desc: 'Frente, laterales y atrás.',
		image: img('c5b97c65-c344-498d-b32d-21fd815c2c5f'),
		srcset: srcset('c5b97c65-c344-498d-b32d-21fd815c2c5f'),
	},
];
