export const BLOG_IMAGE_WIDTH = 3840;
export const BLOG_IMAGE_HEIGHT = 2160;

const jpegName = (file: File) => {
  const name = String(file.name || "")
    .trim()
    .toLowerCase();
  return name.endsWith(".jpg") || name.endsWith(".jpeg");
};

const jpegMime = (file: File) => {
  const mime = String(file.type || "")
    .trim()
    .toLowerCase();
  return mime === "image/jpeg" || mime === "image/jpg" || mime === "";
};

export const assertBlogJpegFile = async (file: File, imageLabel = "Post image"): Promise<void> => {
  if (!jpegMime(file) || !jpegName(file)) {
    throw new Error(`${imageLabel} must be a JPEG or JPG file.`);
  }
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width !== BLOG_IMAGE_WIDTH || bitmap.height !== BLOG_IMAGE_HEIGHT) {
      throw new Error(
        `${imageLabel} must be exactly ${BLOG_IMAGE_WIDTH}x${BLOG_IMAGE_HEIGHT} pixels.`,
      );
    }
  } finally {
    bitmap.close();
  }
};
