import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { load } from 'js-yaml';

export interface Skill {
  name: string;
  description: string;
  body: string;
  location: string;
}

const FRONTMATTER_REGEX = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n([\s\S]*))?/;

export class SkillManager {
  private skills: Map<string, Skill> = new Map();
  private skillsDir: string;

  constructor(skillsDir: string) {
    this.skillsDir = skillsDir;
  }

  async discover() {
    try {
      await fs.mkdir(this.skillsDir, { recursive: true });
      const entries = await fs.readdir(this.skillsDir, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.isDirectory()) {
          const skillFilePath = path.join(this.skillsDir, entry.name, 'SKILL.md');
          const skill = await this.loadSkill(skillFilePath);
          if (skill) {
            this.skills.set(skill.name, skill);
          }
        } else if (entry.isFile() && entry.name.endsWith('.md')) {
            const skill = await this.loadSkill(path.join(this.skillsDir, entry.name));
            if (skill) {
                this.skills.set(skill.name, skill);
            }
        }
      }
    } catch (error) {
      console.error('Error discovering skills:', error);
    }
  }

  private async loadSkill(filePath: string): Promise<Skill | null> {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const match = content.match(FRONTMATTER_REGEX);
      if (!match || !match[1]) return null;

      const frontmatter = load(match[1]) as any;
      if (!frontmatter || typeof frontmatter.name !== 'string' || typeof frontmatter.description !== 'string') {
        return null;
      }

      return {
        name: frontmatter.name,
        description: frontmatter.description,
        body: match[2]?.trim() ?? '',
        location: filePath,
      };
    } catch (error) {
      // Skip if file doesn't exist or is invalid
      return null;
    }
  }

  getSkill(name: string): Skill | undefined {
    return this.skills.get(name);
  }

  getAllSkills(): Skill[] {
    return Array.from(this.skills.values());
  }
}
