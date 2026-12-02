/// <reference path="../pb_data/types.d.ts" />
// Agrega a la colección `designs` los campos de archivos: el diseño original
// del cliente (`artwork`) y las fotos de cada vista (`previews`).
// Son privados: solo se ven desde el panel de administración.
migrate((app) => {
  const collection = app.findCollectionByNameOrId('designs');
  if (!collection.fields.getByName('artwork')) {
    collection.fields.add(new FileField({
      name: 'artwork',
      maxSelect: 6,
      maxSize: 10 * 1024 * 1024,
      mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'],
      protected: true,
    }));
  }
  if (!collection.fields.getByName('previews')) {
    collection.fields.add(new FileField({
      name: 'previews',
      maxSelect: 6,
      maxSize: 3 * 1024 * 1024,
      mimeTypes: ['image/jpeg'],
      protected: true,
    }));
  }
  app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId('designs');
  collection.fields.removeByName('artwork');
  collection.fields.removeByName('previews');
  app.save(collection);
});
