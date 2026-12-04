// import multer from 'multer';
// import path from 'path';

// const createUploader = () => {
//   const storage = multer.memoryStorage();

//   const fileFilter = (req, file, cb) => {
//     const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'application/octet-stream'];
//     const allowedExts = ['.jpg', '.jpeg', '.png'];
//     const ext = path.extname(file.originalname).toLowerCase();

//     if (allowedExts.includes(ext) || allowedMimes.includes(file.mimetype)) {
//       cb(null, true);
//     } else {
//       cb(new Error('Format file tidak didukung. Gunakan gambar JPG atau PNG.'), false);
//     }
//   };

//   return multer({
//     storage,
//     fileFilter,
//     limits: { fileSize: 5 * 1024 * 1024 }, // Maksimal 5 MB
//   });
// };

// export const uploadProduct = createUploader();
// export const uploadAvatar = createUploader();

import multer from 'multer';

const createUploader = () => {
  const storage = multer.memoryStorage();

  const fileFilter = (req, file, cb) => {
    // Terima semua file yang tipenya gambar atau file stream dari HP
    if (
      file.mimetype.startsWith('image/') || 
      file.mimetype === 'application/octet-stream' ||
      file.originalname.match(/\.(jpg|jpeg|png|webp)$/i)
    ) {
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