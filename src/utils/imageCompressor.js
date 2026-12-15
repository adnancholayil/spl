/**
 * Client-Side Image Quality & Compression Utility
 * - Automatically enhances & sharpens low-resolution / small-dimension images
 * - Preserves HD detail (up to 1600px, quality 0.94 WebP with alpha transparency)
 * - Keeps SVG vector images untouched
 */

const estimateDataUrlBytes = (dataUrl) => {
  if (!dataUrl || typeof dataUrl !== 'string') return 0;
  return dataUrl.length;
};

/**
 * Alpha-safe mild 3x3 unsharp pass on RGB channels only so upscaled low-res cutouts
 * look sharp without haloing transparent edges.
 */
function applyAlphaSafeSharpen(ctx, width, height, strength = 0.26) {
  if (width < 4 || height < 4) return;
  try {
    const imgData = ctx.getImageData(0, 0, width, height);
    const src = imgData.data;
    const out = new Uint8ClampedArray(src);
    const stride = width * 4;

    for (let y = 1; y < height - 1; y++) {
      const rowOffset = y * stride;
      for (let x = 1; x < width - 1; x++) {
        const i = rowOffset + x * 4;
        if (src[i + 3] < 24) continue;

        // Skip pixels touching transparent edges to avoid color fringing
        if (
          src[i - 4 + 3] < 20 ||
          src[i + 4 + 3] < 20 ||
          src[i - stride + 3] < 20 ||
          src[i + stride + 3] < 20
        ) {
          continue;
        }

        for (let c = 0; c < 3; c++) {
          const center = src[i + c];
          const laplacian =
            4 * center -
            src[i - 4 + c] -
            src[i + 4 + c] -
            src[i - stride + c] -
            src[i + stride + c];
          out[i + c] = center + strength * laplacian;
        }
      }
    }

    imgData.data.set(out);
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Tainted canvas or environment restriction; keep smooth drawImage result
  }
}

export const compressImageDataUrl = (
  dataUrl,
  maxSize = 1600,
  quality = 0.94,
  maxDataUrlLength = 650000
) => {
  return new Promise((resolve) => {
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image')) {
      return resolve(dataUrl);
    }

    // Preserve vector SVG images untouched
    if (dataUrl.startsWith('data:image/svg+xml')) {
      return resolve(dataUrl);
    }

    const img = new Image();
    img.onload = () => {
      try {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        const major = Math.max(natW, natH);

        // Already high-res enough and within budget -> keep original crisp bytes untouched
        if (
          major >= 800 &&
          major <= maxSize &&
          estimateDataUrlBytes(dataUrl) <= maxDataUrlLength &&
          (dataUrl.startsWith('data:image/webp') || dataUrl.startsWith('data:image/png'))
        ) {
          return resolve(dataUrl);
        }

        let width = natW;
        let height = natH;
        const needsUpscale = natW < 800 || natH < 800;

        if (needsUpscale && major > 0) {
          // Upscale low-size images smoothly (up to 2.5x or ~1000px major side)
          const targetMajor = Math.min(Math.round(major * 2.5), Math.max(1000, major * 2), maxSize);
          const scaleFactor = Math.max(1, targetMajor / major);
          width = Math.round(natW * scaleFactor);
          height = Math.round(natH * scaleFactor);
        } else if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }

        // Progressive 2-step resize when scaling by > 1.8x for cleaner edges
        let srcCanvas = img;
        if (natW > width * 2 || natH > height * 2) {
          const stepCanvas = document.createElement('canvas');
          stepCanvas.width = Math.max(width, Math.round(natW / 2));
          stepCanvas.height = Math.max(height, Math.round(natH / 2));
          const stepCtx = stepCanvas.getContext('2d');
          stepCtx.imageSmoothingEnabled = true;
          stepCtx.imageSmoothingQuality = 'high';
          stepCtx.drawImage(img, 0, 0, stepCanvas.width, stepCanvas.height);
          srcCanvas = stepCanvas;
        } else if (needsUpscale && width > natW * 1.6) {
          const midCanvas = document.createElement('canvas');
          midCanvas.width = Math.round((natW + width) / 2);
          midCanvas.height = Math.round((natH + height) / 2);
          const midCtx = midCanvas.getContext('2d');
          midCtx.imageSmoothingEnabled = true;
          midCtx.imageSmoothingQuality = 'high';
          midCtx.drawImage(img, 0, 0, midCanvas.width, midCanvas.height);
          srcCanvas = midCanvas;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(srcCanvas, 0, 0, width, height);

        if (needsUpscale) {
          applyAlphaSafeSharpen(ctx, width, height, 0.28);
        }

        // WebP preserves alpha transparency while keeping crisp edges
        let currentQuality = quality;
        let compressed = canvas.toDataURL('image/webp', currentQuality);
        if (!compressed.startsWith('data:image/webp')) {
          compressed = canvas.toDataURL('image/png');
        }

        // Gently adjust only if huge, never dropping below crisp 0.88 WebP
        while (estimateDataUrlBytes(compressed) > maxDataUrlLength && currentQuality > 0.88) {
          currentQuality = Number((currentQuality - 0.03).toFixed(2));
          const attempt = canvas.toDataURL('image/webp', currentQuality);
          if (!attempt.startsWith('data:image/webp')) break;
          compressed = attempt;
        }

        resolve(compressed);
      } catch (err) {
        console.warn('Image optimization failed, returning original:', err);
        resolve(dataUrl);
      }
    };

    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
};

export const compressImageFile = (file, maxSize = 1600, quality = 0.94) => {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error('Invalid image file'));
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      if (file.type === 'image/svg+xml') {
        return resolve(e.target.result);
      }
      compressImageDataUrl(e.target.result, maxSize, quality)
        .then(resolve)
        .catch(() => resolve(e.target.result));
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
};
