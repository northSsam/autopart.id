import { v2 as cloudinary } from 'cloudinary';
import dot from 'dotenv';
dot.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const uploadToCloudinary = (fileBuffer, folderName, prefix) => {
  return new Promise((resolve, reject) => {
    const publicId = `${prefix}-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `autopart_id/${folderName}`,
        public_id: publicId,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(fileBuffer);
  });
};

export const deleteFromCloudinary = async (imageUrl) => {
  if (!imageUrl || !imageUrl.includes('res.cloudinary.com')) return;
  try {
    // Ekstrak public_id dari URL Cloudinary
    const parts = imageUrl.split('/upload/');
    if (parts.length < 2) return;
    const afterUpload = parts[1].replace(/^v\d+\//, '');
    const publicId = afterUpload.replace(/\.[^/.]+$/, '');
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.error('[Cloudinary Delete Error]:', err.message);
  }
};

export default cloudinary;
