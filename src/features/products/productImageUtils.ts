import { ApiError } from "../../api/client";
import { getApiErrorMessage } from "../../lib/errors";

export const ALLOWED_PRODUCT_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const PRODUCT_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";
export const MAX_PRODUCT_IMAGE_BYTES = 8 * 1024 * 1024;
export const TARGET_IMAGE_MAX_SIDE = 800;

type AllowedMimeType = (typeof ALLOWED_PRODUCT_IMAGE_TYPES)[number];

export function isAllowedProductImageType(
  mimeType: string,
): mimeType is AllowedMimeType {
  return (ALLOWED_PRODUCT_IMAGE_TYPES as readonly string[]).includes(mimeType);
}

export function validateProductImageFile(file: File): string | null {
  if (!isAllowedProductImageType(file.type)) {
    return "Formato inválido. Selecione uma imagem JPG, PNG ou WebP.";
  }
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    return "A imagem ultrapassa o limite máximo de 8 MB. Escolha uma foto menor.";
  }
  return null;
}

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          "Não foi possível ler a imagem. Verifique se o arquivo não está corrompido.",
        ),
      );
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function replaceExtension(filename: string, ext: string): string {
  const base = filename.replace(/\.[^.]+$/, "");
  return `${base || "produto"}.${ext}`;
}

async function drawImageSourceToCanvas(
  file: File,
): Promise<HTMLCanvasElement | null> {
  if (typeof createImageBitmap === "function") {
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);
      const scale = Math.min(
        1,
        TARGET_IMAGE_MAX_SIDE / bitmap.width,
        TARGET_IMAGE_MAX_SIDE / bitmap.height,
      );
      const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
      const targetHeight = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return null;
      }
      ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
      return canvas;
    } catch {
      // Fallback to HTMLImageElement decoding below
    } finally {
      bitmap?.close();
    }
  }

  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
    return null;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    const scale = Math.min(
      1,
      TARGET_IMAGE_MAX_SIDE / width,
      TARGET_IMAGE_MAX_SIDE / height,
    );
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return null;
    }
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
    return canvas;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Validates the selected image, resizes proportionally up to 800x800 without
 * enlarging smaller images, and encodes to WebP (0.8) with JPEG (0.85) fallback.
 */
export async function optimizeProductImage(file: File): Promise<File> {
  const validationError = validateProductImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  if (typeof document === "undefined") {
    return file;
  }

  const canvas = await drawImageSourceToCanvas(file);
  if (!canvas) {
    return file;
  }

  let blob = await canvasToBlob(canvas, "image/webp", 0.8);
  if (!blob || blob.type !== "image/webp") {
    blob = await canvasToBlob(canvas, "image/jpeg", 0.85);
  }

  if (!blob) {
    return file;
  }

  if (blob.size > MAX_PRODUCT_IMAGE_BYTES) {
    throw new Error("A imagem ultrapassa o limite máximo de 8 MB.");
  }

  const finalType = blob.type === "image/webp" ? "image/webp" : "image/jpeg";
  const ext = finalType === "image/webp" ? "webp" : "jpg";
  return new File([blob], replaceExtension(file.name, ext), {
    type: finalType,
    lastModified: Date.now(),
  });
}

export function resolveProductImageError(
  cause: unknown,
  action: "upload" | "delete",
): string {
  if (cause instanceof ApiError) {
    if (cause.status === 400) {
      return "Formato de imagem inválido ou arquivo corrompido. Envie uma foto JPG, PNG ou WebP.";
    }
    if (cause.status === 403) {
      return "Seu perfil não possui permissão para alterar a foto do produto.";
    }
    if (cause.status === 404) {
      return "Produto não encontrado.";
    }
    if (cause.status === 413) {
      return "A imagem ultrapassa o limite máximo de 8 MB.";
    }
    if (cause.status === 503) {
      return "Armazenamento de imagens temporariamente indisponível. Tente novamente em instantes.";
    }
  }
  return getApiErrorMessage(
    cause,
    action === "upload"
      ? "Não foi possível enviar a foto do produto."
      : "Não foi possível remover a foto do produto.",
  );
}
