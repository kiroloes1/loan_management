
const cloudinary = require("../config/cloudinaryConfig");

exports.uploadToCloud = async (file, folder) => {
    if (!file) return null;

    // Memory Storage: upload using buffer
    if (file.buffer) {
        return new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
                {
                    folder,
                    resource_type: "image",
                },
                (error, result) => {
                    if (error) return reject(error);

                    resolve({
                        url: result.secure_url,
                        publicId: result.public_id,
                    });
                }
            );

            stream.end(file.buffer);
        });
    }

    // Disk Storage: upload using path
    if (file.path) {
        const result = await cloudinary.uploader.upload(file.path, {
            folder,
            resource_type: "image",
        });

        return {
            url: result.secure_url,
            publicId: result.public_id,
        };
    }

    throw new Error("Invalid file: buffer or path is required");
};


exports.deleteFromCloud = async (publicId) => {
    if (!publicId) return null;

    return await cloudinary.uploader.destroy(publicId);
};
