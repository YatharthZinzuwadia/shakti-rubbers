// One lookup for every build-time image by its short name ("single-arc-bellows", "G4", "slide-02").
// Vite's glob import turns each file into an optimisable ImageMetadata (width, height, src) for <Picture>.
const files = import.meta.glob('../assets/{products,works,banners}/*.{png,jpg}', { eager: true, import: 'default' })

const byName = {}
for (const [path, meta] of Object.entries(files)) {
  const name = path.split('/').pop().replace(/\.(png|jpg)$/, '')
  byName[name] = meta
}

/** The ImageMetadata for a short name; throws at build time if the file is missing, so no page ships a hole. */
export function image(name) {
  const meta = byName[name]
  if (!meta) throw new Error(`images.js: no image named "${name}"`)
  return meta
}

/** Widths for a srcset that never exceed the file's own width (no upscaled photograph). */
export function widthsFor(meta, wanted = [400, 640, 800, 1200, 1600]) {
  const list = wanted.filter((w) => w < meta.width)
  list.push(meta.width)
  return [...new Set(list)]
}
