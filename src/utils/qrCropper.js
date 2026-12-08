import jsQR from 'jsqr';

/**
 * Automatically detects a QR code in an uploaded image file,
 * crops it with a clean quiet-zone margin, and decodes its URL/payload.
 */
export async function detectAndCropQr(file) {
  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load image.'));
      el.src = imageUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'attemptBoth',
    });

    if (!code || !code.location) {
      return {
        detected: false,
        decodedUrl: '',
        croppedBlob: file,
        previewUrl: imageUrl,
      };
    }

    const pts = [
      code.location.topLeftCorner,
      code.location.topRightCorner,
      code.location.bottomRightCorner,
      code.location.bottomLeftCorner,
    ];
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);

    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const qrSize = Math.max(maxX - minX, maxY - minY);
    const quietZone = Math.round(qrSize * 0.14);

    const cropX = Math.max(0, Math.floor(minX - quietZone));
    const cropY = Math.max(0, Math.floor(minY - quietZone));
    const cropW = Math.min(canvas.width - cropX, Math.ceil(qrSize + quietZone * 2));
    const cropH = Math.min(canvas.height - cropY, Math.ceil(qrSize + quietZone * 2));
    const side = Math.max(cropW, cropH);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = Math.max(400, side);
    outCanvas.height = Math.max(400, side);
    const outCtx = outCanvas.getContext('2d');
    outCtx.fillStyle = '#FFFFFF';
    outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
    outCtx.drawImage(
      canvas,
      cropX,
      cropY,
      cropW,
      cropH,
      0,
      0,
      outCanvas.width,
      outCanvas.height
    );

    const croppedBlob = await new Promise((resolve) =>
      outCanvas.toBlob((blob) => resolve(blob), 'image/png', 1.0)
    );

    return {
      detected: true,
      decodedUrl: code.data || '',
      croppedBlob,
      previewUrl: URL.createObjectURL(croppedBlob),
    };
  } finally {
    // caller manages previewUrl lifecycle
  }
}
