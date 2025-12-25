const {
  S3Client,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  PutObjectCommand,
  GetObjectCommand,
} = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const env = require("../config/env");

function createR2Client() {
  return new S3Client({
    region: "auto",
    endpoint: env.r2.endpoint,
    credentials: {
      accessKeyId: env.r2.accessKeyId || "",
      secretAccessKey: env.r2.secretAccessKey || "",
    },
    forcePathStyle: true,
  });
}

function getBucket() {
  return env.r2.bucket || "";
}

function buildObjectKey(fileName, isPublic) {
  const timestamp = Date.now();
  const sanitized = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const prefix = isPublic ? "public/uploads/" : "uploads/";
  return `${prefix}${timestamp}-${sanitized}`;
}

async function createMultipartUpload(fileName, isPublic) {
  const client = createR2Client();
  const key = buildObjectKey(fileName, isPublic);
  const command = new CreateMultipartUploadCommand({
    Bucket: getBucket(),
    Key: key,
  });
  const response = await client.send(command);
  return { uploadId: response.UploadId || "", key };
}

async function getPresignedPartUrl(key, uploadId, partNumber) {
  const client = createR2Client();
  const command = new UploadPartCommand({
    Bucket: getBucket(),
    Key: key,
    UploadId: uploadId,
    PartNumber: partNumber,
  });
  return getSignedUrl(client, command, { expiresIn: 3600 });
}

async function completeMultipartUpload(key, uploadId, parts) {
  const client = createR2Client();
  const command = new CompleteMultipartUploadCommand({
    Bucket: getBucket(),
    Key: key,
    UploadId: uploadId,
    MultipartUpload: { Parts: parts },
  });
  await client.send(command);
}

async function getPresignedPutUrl(fileName, contentType, isPublic) {
  const client = createR2Client();
  const key = buildObjectKey(fileName, isPublic);
  const command = new PutObjectCommand({
    Bucket: getBucket(),
    Key: key,
    ContentType: contentType,
  });
  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 3600 });
  return { uploadUrl, key };
}

function getPublicUrl(key) {
  if (!env.r2.publicBase) return "";
  return `${env.r2.publicBase.replace(/\/$/, "")}/${key}`;
}

async function getObjectBuffer(key) {
  const client = createR2Client();
  const command = new GetObjectCommand({
    Bucket: getBucket(),
    Key: key,
  });

  const response = await client.send(command);
  const chunks = [];
  for await (const chunk of response.Body) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

module.exports = {
  createR2Client,
  createMultipartUpload,
  getPresignedPartUrl,
  completeMultipartUpload,
  getPresignedPutUrl,
  getPublicUrl,
  getObjectBuffer,
};
