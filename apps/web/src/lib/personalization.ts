/**
 * Contrato del personalizador 2D.
 *
 * El diseño (archivos originales + posiciones) se guarda en PocketBase, en la
 * colección `designs`. En el carrito solo viaja un resumen liviano (id del
 * registro, prenda, vistas y una miniatura): las imágenes NO se guardan en
 * localStorage. El id del registro llega al pedido en el campo personalizado
 * del producto, así el taller encuentra el archivo.
 */
export const PERSONALIZER_2D_ENABLED = true;

export type Personalization2D = {
	version: 2;
	/** Id del registro en la colección `designs`. Identifica la línea del carrito. */
	id: string;
	garmentName: string;
	color: string;
	/** Nombres de las vistas con diseño, p. ej. ["Frente", "Espalda"]. */
	views: string[];
	/** Miniatura JPG chica (data URL) para mostrar en el carrito. */
	thumb: string;
};

export type GarmentKey = 'tee' | 'long' | 'hoodie' | 'cap';

/** Qué prenda del personalizador corresponde al nombre de un producto de la tienda. */
export const garmentKeyOf = (title: string): GarmentKey | null => {
	const t = title.toLowerCase();
	if (/gorra/.test(t)) return 'cap';
	if (/buzo|canguro|hoodie/.test(t)) return 'hoodie';
	if (/remera|camiseta/.test(t)) return /larga/.test(t) ? 'long' : 'tee';
	return null;
};
