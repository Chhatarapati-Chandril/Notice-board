import { v2 as cloudinary } from "cloudinary";
import ApiError from "./ApiError.js";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function uploadNoticeFile(file) {
  try {
    // Let storage assign a fresh public ID. Never overwrite or claim an existing asset.
    const result = await cloudinary.uploader.upload(file.path, { resource_type: "auto", overwrite: false });
    if (result.existing || !result.public_id || !result.secure_url || !result.resource_type) {
      throw new Error("Storage did not confirm a newly created attachment");
    }
    return {
      originalName: file.originalname,
      url: result.secure_url,
      publicId: result.public_id,
      resourceType: result.resource_type,
    };
  } catch {
    throw new ApiError(502, "Attachment upload failed. The notice was not published.");
  }
}

export async function discardUpload({ publicId, resourceType }) {
  const { result } = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  if (result !== "ok" && result !== "not found") throw new Error("Storage did not confirm attachment removal");
}
