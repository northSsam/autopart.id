import multer from 'multer';

const createUploader = () => {
  const storage = multer.memoryStorage();

  const fileFilter = (req, file, cb) => {
    // Longgarkan validasi agar semua jenis file gambar / octet-stream dari HP diizinkan
    if (file) {
      cb(null, true);
    } else {
      cb(new Error('File tidak ditemukan.'), false);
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