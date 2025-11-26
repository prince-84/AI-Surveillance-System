import { Storage, File } from "@google-cloud/storage";
import { Response } from "express";
import fs from "fs";
import path from "path";

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

// Check if running on Replit or local
const isReplit = !!(process.env.REPL_ID || process.env.REPLIT_DEPLOYMENT);

// Only initialize Google Cloud Storage if on Replit
let objectStorageClient: Storage | null = null;
if (isReplit) {
  objectStorageClient = new Storage({
    credentials: {
      audience: "replit",
      subject_token_type: "access_token",
      token_url: `${REPLIT_SIDECAR_ENDPOINT}/token`,
      type: "external_account",
      credential_source: {
        url: `${REPLIT_SIDECAR_ENDPOINT}/credential`,
        format: {
          type: "json",
          subject_token_field_name: "access_token",
        },
      },
      universe_domain: "googleapis.com",
    },
    projectId: "",
  });
}

export class ObjectNotFoundError extends Error {
  constructor() {
    super("Object not found");
    this.name = "ObjectNotFoundError";
    Object.setPrototypeOf(this, ObjectNotFoundError.prototype);
  }
}

export class ObjectStorageService {
  private localStorageRoot: string;

  constructor() {
    this.localStorageRoot = path.join(process.cwd(), "storage", ".private");
    
    if (!isReplit) {
      this.ensureLocalDirs();
      console.log(`[Storage] Using LOCAL file storage at: ${this.localStorageRoot}`);
    } else {
      console.log(`[Storage] Using Replit Object Storage`);
    }
  }

  private ensureLocalDirs() {
    const dirs = [
      this.localStorageRoot,
      path.join(this.localStorageRoot, "videos"),
      path.join(this.localStorageRoot, "events"),
    ];
    
    for (const dir of dirs) {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
  }

  getPrivateObjectDir(): string {
    if (isReplit) {
      const dir = process.env.PRIVATE_OBJECT_DIR || "";
      if (!dir) {
        throw new Error("PRIVATE_OBJECT_DIR not set");
      }
      return dir;
    } else {
      return "local";
    }
  }

  async downloadObject(file: File | string, res: Response, cacheTtlSec: number = 3600) {
    if (isReplit && file instanceof Object && 'createReadStream' in file) {
      try {
        const [metadata] = await (file as File).getMetadata();
        
        res.set({
          "Content-Type": metadata.contentType || "application/octet-stream",
          "Content-Length": metadata.size,
          "Cache-Control": `public, max-age=${cacheTtlSec}`,
        });

        const stream = (file as File).createReadStream();

        stream.on("error", (err: Error) => {
          console.error("Stream error:", err);
          if (!res.headersSent) {
            res.status(500).json({ error: "Error streaming file" });
          }
        });

        stream.pipe(res);
      } catch (error) {
        console.error("Error downloading file:", error);
        if (!res.headersSent) {
          res.status(500).json({ error: "Error downloading file" });
        }
      }
    } else {
      const localPath = typeof file === 'string' ? file : '';
      try {
        if (!fs.existsSync(localPath)) {
          throw new ObjectNotFoundError();
        }
        
        const stat = fs.statSync(localPath);
        const ext = path.extname(localPath).toLowerCase();
        const contentTypes: Record<string, string> = {
          '.mp4': 'video/mp4',
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.png': 'image/png',
          '.webp': 'image/webp',
        };
        
        res.set({
          "Content-Type": contentTypes[ext] || "application/octet-stream",
          "Content-Length": stat.size,
          "Cache-Control": `public, max-age=${cacheTtlSec}`,
        });
        
        const stream = fs.createReadStream(localPath);
        stream.pipe(res);
      } catch (error) {
        console.error("Error downloading local file:", error);
        if (!res.headersSent) {
          res.status(500).json({ error: "Error downloading file" });
        }
      }
    }
  }

  async uploadFile(filePath: string, buffer: Buffer, contentType: string): Promise<string> {
    if (isReplit) {
      const privateObjectDir = this.getPrivateObjectDir();
      const fullPath = `${privateObjectDir}/${filePath}`;
      
      const { bucketName, objectName } = parseObjectPath(fullPath);
      const bucket = objectStorageClient!.bucket(bucketName);
      const file = bucket.file(objectName);
      
      await file.save(buffer, {
        contentType,
        metadata: {
          cacheControl: 'public, max-age=3600',
        },
      });
      
      return fullPath;
    } else {
      const localFilePath = path.join(this.localStorageRoot, filePath);
      const localDir = path.dirname(localFilePath);
      
      if (!fs.existsSync(localDir)) {
        fs.mkdirSync(localDir, { recursive: true });
      }
      
      fs.writeFileSync(localFilePath, buffer);
      console.log(`[Storage] Saved locally: ${localFilePath}`);
      
      return `local/${filePath}`;
    }
  }

  async getFile(filePath: string): Promise<File | string> {
    if (isReplit) {
      const { bucketName, objectName } = parseObjectPath(filePath);
      const bucket = objectStorageClient!.bucket(bucketName);
      const file = bucket.file(objectName);
      
      const [exists] = await file.exists();
      if (!exists) {
        throw new ObjectNotFoundError();
      }
      
      return file;
    } else {
      const cleanPath = filePath.startsWith('local/') ? filePath.slice(6) : filePath;
      const localFilePath = path.join(this.localStorageRoot, cleanPath);
      
      if (!fs.existsSync(localFilePath)) {
        throw new ObjectNotFoundError();
      }
      
      return localFilePath;
    }
  }

  getLocalPath(storedPath: string): string {
    if (storedPath.startsWith('local/')) {
      return path.join(this.localStorageRoot, storedPath.slice(6));
    }
    return storedPath;
  }

  isLocal(): boolean {
    return !isReplit;
  }
}

function parseObjectPath(path: string): {
  bucketName: string;
  objectName: string;
} {
  if (!path.startsWith("/")) {
    path = `/${path}`;
  }
  const pathParts = path.split("/");
  if (pathParts.length < 3) {
    throw new Error("Invalid path: must contain at least a bucket name");
  }

  const bucketName = pathParts[1];
  const objectName = pathParts.slice(2).join("/");

  return {
    bucketName,
    objectName,
  };
}

export { objectStorageClient };