import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"

const s3 = new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT!,
    credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!
    }
})

const BUCKET = process.env.R2_BUCKET_NAME!;

export const getObjectUrl = (key: string) =>
    getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: parseInt(process.env.R2_SIGNED_URL_EXPIRY_HOUR!) * 60 * 60 });

export const putObject = (params: Omit<PutObjectCommand["input"], "Bucket">) =>
    s3.send(new PutObjectCommand({ Bucket: BUCKET, ...params }));

export const getObject = (params: Omit<GetObjectCommand["input"], "Bucket">) =>
    s3.send(new GetObjectCommand({ Bucket: BUCKET, ...params }));

export const deleteObject = (params: Omit<GetObjectCommand["input"], "Bucket">) =>
    s3.send(new DeleteObjectCommand({ Bucket: BUCKET, ...params }));

// ---- Direct browser uploads / attachment downloads (SE App Store) ----
// A separate client is used ONLY for presigning browser PUTs: newer SDK versions
// add a default CRC32 checksum to PutObject, which ends up inside the presigned
// URL and makes R2 reject the browser's upload. "WHEN_REQUIRED" keeps the URL
// to a plain signed PUT.
const presignS3 = new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT!,
    credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
})

/**
 * Presigned PUT URL so the browser uploads a large file straight to the bucket
 * (Vercel functions cap request bodies at 4.5 MB). The client MUST send the
 * same Content-Type header that is signed here.
 */
export const getPresignedPutUrl = (key: string, contentType: string, expiresInSeconds = 60 * 60) =>
    getSignedUrl(presignS3, new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }), {
        expiresIn: expiresInSeconds,
        // Sign Content-Type so the URL can only store an object of this type.
        signableHeaders: new Set(["content-type"]),
    });

/** Short-lived presigned GET that forces a download with the given file name. */
export const getDownloadUrl = (key: string, filename: string, expiresInSeconds = 10 * 60, contentType?: string) =>
    getSignedUrl(
        s3,
        new GetObjectCommand({
            Bucket: BUCKET,
            Key: key,
            ResponseContentDisposition: `attachment; filename="${filename.replace(/[^A-Za-z0-9._-]/g, "_")}"`,
            ...(contentType ? { ResponseContentType: contentType } : {}),
        }),
        { expiresIn: expiresInSeconds },
    );
