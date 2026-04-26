import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { glob } from 'glob';

export interface ContextFile {
  path: string;
  content: string;
}

export class ContextManager {
  private projectRoot: string | null = null;
  private boundaryMarkers = ['.git', 'package.json', 'plan.md'];
  private loadedPaths: Set<string> = new Set();

  /**
   * Discovers the project root by looking for boundary markers.
   */
  async findProjectRoot(startDir: string = process.cwd()): Promise<string> {
    let currentDir = path.resolve(startDir);
    while (true) {
      for (const marker of this.boundaryMarkers) {
        try {
          await fs.access(path.join(currentDir, marker));
          this.projectRoot = currentDir;
          return currentDir;
        } catch {
          // Continue
        }
      }
      const parentDir = path.dirname(currentDir);
      if (parentDir === currentDir) {
        this.projectRoot = currentDir;
        return currentDir;
      }
      currentDir = parentDir;
    }
  }

  /**
   * Loads the root GEMINI.md file if it exists.
   */
  async loadRootContext(): Promise<ContextFile | null> {
    const root = this.projectRoot || await this.findProjectRoot();
    const rootGemini = path.join(root, 'GEMINI.md');
    try {
      const content = await fs.readFile(rootGemini, 'utf-8');
      this.loadedPaths.add(rootGemini);
      return {
        path: 'GEMINI.md',
        content: content.trim(),
      };
    } catch {
      return null;
    }
  }

  /**
   * Discovers and loads GEMINI.md files from a target path up to the project root (JIT).
   */
  async loadJitContext(targetPath: string): Promise<ContextFile[]> {
    const root = this.projectRoot || await this.findProjectRoot();
    let currentDir = path.resolve(targetPath);
    
    // If target is a file, start from parent
    try {
      const stat = await fs.stat(currentDir);
      if (stat.isFile()) {
        currentDir = path.dirname(currentDir);
      }
    } catch {
      currentDir = path.dirname(currentDir);
    }

    const newFiles: ContextFile[] = [];
    while (currentDir.startsWith(root)) {
      const potentialPath = path.join(currentDir, 'GEMINI.md');
      
      if (!this.loadedPaths.has(potentialPath)) {
        try {
          const content = await fs.readFile(potentialPath, 'utf-8');
          this.loadedPaths.add(potentialPath);
          newFiles.push({
            path: path.relative(root, potentialPath),
            content: content.trim(),
          });
        } catch {
          // Not found or unreadable
        }
      }

      const parentDir = path.dirname(currentDir);
      if (parentDir === currentDir) break;
      currentDir = parentDir;
    }

    return newFiles;
  }

  /**
   * Formats the discovered context files into a string for the system prompt.
   */
  formatInstructions(files: ContextFile[]): string {
    if (files.length === 0) return '';

    return files.map(f => `--- Context from: ${f.path} ---\n${f.content}\n--- End of Context from: ${f.path} ---`).join('\n\n');
  }
}
