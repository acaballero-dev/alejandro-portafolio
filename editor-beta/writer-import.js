import { richMarkup } from './document.js';
import { writerHtmlToBlocks } from './writer-blocks.js';

export async function uploadWriterBlocks(result, source, upload, onProgress) {
  const content = richMarkup(result.html);
  const urls = new Map();
  for (let i = 0; i < result.assets.length; i += 4) {
    onProgress(i, result.assets.length);
    await Promise.all(result.assets.slice(i, i + 4).map(async (asset) => {
      urls.set(asset.id, (await upload(asset, source)).url);
    }));
  }
  for (const image of content.content.querySelectorAll('img[data-odt-asset]')) {
    const url = urls.get(image.dataset.odtAsset);
    if (!url) throw new Error('No se pudo recuperar una de las imágenes del documento.');
    image.setAttribute('src', url);
  }
  return writerHtmlToBlocks(content.innerHTML);
}
