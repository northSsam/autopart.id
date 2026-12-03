import multer from 'multer';
import path from 'path';

const createUploader = () => {
  // Gunakan memoryStorage karena filesystem Vercel bersifat read-only
  const storage = multer.memoryStorage();

  const fileFilter = (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png'];
    const allowedExts = ['.jpg', '.jpeg', '.png'];
    const ext = path.extname(file.originalname).toLowerCase();

    if (allowedMimes.includes(file.mimetype) && allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Format file tidak didukung. Gunakan gambar JPG atau PNG.'), false);
    }
  };

  return multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 }, // Maksimal 5 MB
  });
};

export const uploadProduct = createUploader();
export const uploadAvatar = createUploader();
