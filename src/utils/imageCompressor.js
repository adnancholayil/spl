/**
 * Client-Side Image Quality & Compression Utility
 * - Keeps already high-resolution PNG/WebP cutouts completely untouched (up to 1.5 MB)
 * - Uses premultiplied-alpha Lanczos-3 resampling + thresholded unsharp clarity for small / low-res photos
 * - Works on both newly uploaded files and previously saved low-res player cutouts
 */

const estimateDataUrlBytes = (dataUrl) => {
  if (!dataUrl || typeof dataUrl !== 'string') return 0;
  return dataUrl.length;
};

const lanczos3 = (x) => {
  if (x === 0) return 1;
  const absX = Math.abs(x);
  if (absX >= 3) return 0;
  const piX = Math.PI * absX;
  return (Math.sin(piX) / piX) * (Math.sin(piX / 3) / (piX / 3));
};

/**
 * Separable 2-pass premultiplied-alpha Lanczos-3 resize from canvas -> target dimensions.
 * Eliminates bilinear blur on upscaled low-resolution portraits without edge halos.
 */
function lanczosScaleCanvas(srcCanvas, dstW, dstH) {
  const srcW = srcCanvas.width;
  const srcH = srcCanvas.height;
  const srcCtx = srcCanvas.getContext('2d');
  const srcData = srcCtx.getImageData(0, 0, srcW, srcH).data;

  // Premultiply RGB by alpha into float buffer
  const premul = new Float32Array(srcW * srcH * 4);
  for (let i = 0; i < srcData.length; i += 4) {
    const a = srcData[i + 3] / 255;
    premul[i] = srcData[i] * a;
    premul[i + 1] = srcData[i + 1] * a;
    premul[i + 2] = srcData[i + 2] * a;
    premul[i + 3] = srcData[i + 3];
  }

  // Pass 1: Horizontal (srcW -> dstW)
  const temp = new Float32Array(dstW * srcH * 4);
  const ratioX = srcW / dstW;
  const scaleX = Math.min(1, dstW / srcW);
  const radiusX = 3 / scaleX;

  for (let dx = 0; dx < dstW; dx++) {
    const center = (dx + 0.5) * ratioX - 0.5;
    const left = Math.max(0, Math.floor(center - radiusX));
    const right = Math.min(srcW - 1, Math.ceil(center + radiusX));

    const count = right - left + 1;
    const weights = new Float32Array(count);
    let wSum = 0;
    for (let sx = left; sx <= right; sx++) {
      const w = lanczos3((sx - center) * scaleX);
      weights[sx - left] = w;
      wSum += w;
    }
    if (wSum !== 0) {
      for (let k = 0; k < count; k++) weights[k] /= wSum;
    }

    for (let y = 0; y < srcH; y++) {
      let r = 0, g = 0, b = 0, a = 0;
      const rowOffset = y * srcW;
      for (let sx = left; sx <= right; sx++) {
        const w = weights[sx - left];
        const si = (rowOffset + sx) * 4;
        r += premul[si] * w;
        g += premul[si + 1] * w;
        b += premul[si + 2] * w;
        a += premul[si + 3] * w;
      }
      const di = (y * dstW + dx) * 4;
      temp[di] = r;
      temp[di + 1] = g;
      temp[di + 2] = b;
      temp[di + 3] = a;
    }
  }

  // Pass 2: Vertical (srcH -> dstH)
  const outCanvas = document.createElement('canvas');
  outCanvas.width = dstW;
  outCanvas.height = dstH;
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(dstW, dstH);
  const out = outImg.data;

  const ratioY = srcH / dstH;
  const scaleY = Math.min(1, dstH / srcH);
  const radiusY = 3 / scaleY;

  for (let dy = 0; dy < dstH; dy++) {
    const center = (dy + 0.5) * ratioY - 0.5;
    const top = Math.max(0, Math.floor(center - radiusY));
    const bottom = Math.min(srcH - 1, Math.ceil(center + radiusY));

    const count = bottom - top + 1;
    const weights = new Float32Array(count);
    let wSum = 0;
    for (let sy = top; sy <= bottom; sy++) {
      const w = lanczos3((sy - center) * scaleY);
      weights[sy - top] = w;
      wSum += w;
    }
    if (wSum !== 0) {
      for (let k = 0; k < count; k++) weights[k] /= wSum;
    }

    for (let x = 0; x < dstW; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = top; sy <= bottom; sy++) {
        const w = weights[sy - top];
        const ti = (sy * dstW + x) * 4;
        r += temp[ti] * w;
        g += temp[ti + 1] * w;
        b += temp[ti + 2] * w;
        a += temp[ti + 3] * w;
      }

      const oi = (dy * dstW + x) * 4;
      const clampedA = Math.max(0, Math.min(255, a));
      if (clampedA > 1) {
        const invA = 255 / clampedA;
        out[oi] = Math.max(0, Math.min(255, Math.round(r * invA)));
        out[oi + 1] = Math.max(0, Math.min(255, Math.round(g * invA)));
        out[oi + 2] = Math.max(0, Math.min(255, Math.round(b * invA)));
        out[oi + 3] = Math.round(clampedA);
      } else {
        out[oi] = 0;
        out[oi + 1] = 0;
        out[oi + 2] = 0;
        out[oi + 3] = 0;
      }
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Alpha-safe thresholded unsharp clarity & micro-contrast pass.
 * Sharpens eyes, hair, and jersey detail cleanly without amplifying flat-area noise or alpha halos.
 */
function applyClarityPass(canvas, amount = 0.34, contrastBoost = 1.04) {
  const width = canvas.width;
  const height = canvas.height;
  if (width < 6 || height < 6) return;

  try {
    const ctx = canvas.getContext('2d');
    const imgData = ctx.getImageData(0, 0, width, height);
    const src = imgData.data;
    const out = new Uint8ClampedArray(src);
    const stride = width * 4;
    const threshold = 4;

    for (let y = 1; y < height - 1; y++) {
      const rowOffset = y * stride;
      for (let x = 1; x < width - 1; x++) {
        const i = rowOffset + x * 4;
        if (src[i + 3] < 28) continue;

        const nearTransparent =
          src[i - 4 + 3] < 24 ||
          src[i + 4 + 3] < 24 ||
          src[i - stride + 3] < 24 ||
          src[i + stride + 3] < 24;

        for (let c = 0; c < 3; c++) {
          let val = src[i + c];
          // Subtle midtone pop so dull phone portraits read vividly on projector
          val = (val - 128) * contrastBoost + 128;

          if (!nearTransparent) {
            const blur =
              (src[i - stride - 4 + c] +
                src[i - stride + c] * 2 +
                src[i - stride + 4 + c] +
                src[i - 4 + c] * 2 +
                src[i + c] * 4 +
                src[i + 4 + c] * 2 +
                src[i + stride - 4 + c] +
                src[i + stride + c] * 2 +
                src[i + stride + 4 + c]) /
              16;
            const detail = src[i + c] - blur;
            if (Math.abs(detail) > threshold) {
              val += amount * detail * 1.45;
            }
          }

          out[i + c] = Math.max(0, Math.min(255, Math.round(val)));
        }
      }
    }

    imgData.data.set(out);
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Fallback if canvas pixel access is blocked
  }
}

export const compressImageDataUrl = (
  dataUrl,
  maxSize = 1600,
  quality = 0.95,
  maxDataUrlLength = 1500000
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

        // Already crisp enough & lossless/high-res PNG/WebP -> keep original bytes untouched
        if (
          major >= 750 &&
          major <= maxSize &&
          estimateDataUrlBytes(dataUrl) <= maxDataUrlLength &&
          (dataUrl.startsWith('data:image/webp') || dataUrl.startsWith('data:image/png'))
        ) {
          return resolve(dataUrl);
        }

        let width = natW;
        let height = natH;
        const needsUpscale = natW < 850 && natH < 850;

        if (needsUpscale && major > 0) {
          const targetMajor = Math.min(Math.round(major * 2.5), Math.max(1050, major * 2), maxSize);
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

        const baseCanvas = document.createElement('canvas');
        baseCanvas.width = natW;
        baseCanvas.height = natH;
        const baseCtx = baseCanvas.getContext('2d');
        baseCtx.drawImage(img, 0, 0, natW, natH);

        let finalCanvas;
        if (needsUpscale && (width > natW || height > natH)) {
          finalCanvas = lanczosScaleCanvas(baseCanvas, width, height);
          applyClarityPass(finalCanvas, 0.36, 1.045);
        } else {
          let srcCanvas = baseCanvas;
          if (natW > width * 2 || natH > height * 2) {
            const stepCanvas = document.createElement('canvas');
            stepCanvas.width = Math.max(width, Math.round(natW / 2));
            stepCanvas.height = Math.max(height, Math.round(natH / 2));
            const stepCtx = stepCanvas.getContext('2d');
            stepCtx.imageSmoothingEnabled = true;
            stepCtx.imageSmoothingQuality = 'high';
            stepCtx.drawImage(baseCanvas, 0, 0, stepCanvas.width, stepCanvas.height);
            srcCanvas = stepCanvas;
          }
          finalCanvas = document.createElement('canvas');
          finalCanvas.width = width;
          finalCanvas.height = height;
          const ctx = finalCanvas.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(srcCanvas, 0, 0, width, height);
        }

        let currentQuality = quality;
        let compressed = finalCanvas.toDataURL('image/webp', currentQuality);
        if (!compressed.startsWith('data:image/webp')) {
          compressed = finalCanvas.toDataURL('image/png');
        }

        while (estimateDataUrlBytes(compressed) > maxDataUrlLength && currentQuality > 0.88) {
          currentQuality = Number((currentQuality - 0.02).toFixed(2));
          const attempt = finalCanvas.toDataURL('image/webp', currentQuality);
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

/**
 * Enhances an already-stored low-resolution raster portrait (data URL or blob URL) on load.
 * Returns the enhanced WebP data URL if natural dimensions are below threshold, or original src if already HD.
 */
export const enhanceStoredPortraitIfLowRes = (src, minMajor = 820) => {
  return new Promise((resolve) => {
    if (!src || typeof src !== 'string') return resolve(src);
    if (src.startsWith('data:image/svg+xml') || src.endsWith('.svg')) return resolve(src);
    if (!src.startsWith('data:image') && !src.startsWith('blob:')) return resolve(src);

    const img = new Image();
    img.onload = () => {
      try {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        const major = Math.max(natW, natH);
        if (!major || major >= minMajor) {
          return resolve(src);
        }

        const targetMajor = Math.min(Math.round(major * 2.4), Math.max(1050, major * 2), 1400);
        const factor = Math.max(1, targetMajor / major);
        const dstW = Math.round(natW * factor);
        const dstH = Math.round(natH * factor);

        const baseCanvas = document.createElement('canvas');
        baseCanvas.width = natW;
        baseCanvas.height = natH;
        baseCanvas.getContext('2d').drawImage(img, 0, 0, natW, natH);

        const upscaled = lanczosScaleCanvas(baseCanvas, dstW, dstH);
        applyClarityPass(upscaled, 0.36, 1.045);

        const result = upscaled.toDataURL('image/webp', 0.94);
        resolve(result.startsWith('data:image/webp') ? result : src);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
};

export const compressImageFile = (file, maxSize = 1600, quality = 0.95) => {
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
