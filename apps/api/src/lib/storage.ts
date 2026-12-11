import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { requireEnv } from "../env.js";

// Original PDF files live in S3. MongoDB only holds the extracted text and embeddings.
// AWS credentials are read from AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY by the AWS SDK itself.

function getS3(): { s3: S3Client; bucket: string } {
  return { s3: new S3Client({ region: requireEnv("AWS_REGION") }), bucket: requireEnv("S3_BUCKET") };
}

/** Uploads a PDF and returns its key (its path inside the bucket). */
export async function savePdf(documentId: string, file: Buffer): Promise<string> {
  const { s3, bucket } = getS3();
  const key = `documents/${documentId}.pdf`;
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: file, ContentType: "application/pdf" }));
  return key;
}

/** Downloads a stored PDF. Files are 10 MB at most, so reading it whole is fine. */
export async function readPdf(key: string): Promise<Uint8Array> {
  const { s3, bucket } = getS3();
  const result = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!result.Body) throw new Error(`${key} is empty in S3.`);
  return result.Body.transformToByteArray();
}

export async function deletePdf(key: string): Promise<void> {
  const { s3, bucket } = getS3();
  await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}
