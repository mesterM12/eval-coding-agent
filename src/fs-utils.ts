import { mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";

export async function ensureEmptyDir(dir: string): Promise<void> {
  await rm(dir, { force: true, recursive: true });
  await mkdir(dir, { recursive: true });
}

export async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
}

export async function pathExists(filePath: string): Promise<boolean> {
  try {
    await stat(filePath);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

export async function listFilesRecursive(root: string): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      for (const child of await listFilesRecursive(fullPath)) files.push(path.join(entry.name, child));
    } else if (entry.isFile()) {
      files.push(entry.name);
    }
  }

  return files.sort();
}
