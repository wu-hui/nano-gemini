import * as fs from 'node:fs/promises';
import * as path from 'node:path';

/**
 * Lists all files in the current working directory, ignoring common non-source directories.
 */
export async function listAllFiles(dir: string = '.', depth: number = 2): Promise<string[]> {
  const files: string[] = [];
  
  async function scan(currentDir: string, currentDepth: number) {
    if (currentDepth > depth) return;
    
    try {
      const entries = await fs.readdir(currentDir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);
        const relativePath = path.relative(process.cwd(), fullPath) || '.';
        
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') {
          continue;
        }
        
        if (entry.isDirectory()) {
          files.push(`${relativePath}/`);
          await scan(fullPath, currentDepth + 1);
        } else {
          files.push(relativePath);
        }
      }
    } catch (error) {
      // Ignore errors
    }
  }
  
  await scan(dir, 0);
  return files;
}
