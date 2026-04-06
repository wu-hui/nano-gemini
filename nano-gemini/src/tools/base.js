import fs from 'fs/promises';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
const execPromise = promisify(exec);
export const lsTool = {
    name: 'ls',
    description: 'List files and directories in a given path.',
    parameters: {
        type: 'object',
        properties: {
            path: {
                type: 'string',
                description: 'The directory path to list.',
                default: '.',
            },
        },
    },
    async execute({ path: dirPath = '.' }) {
        try {
            const entries = await fs.readdir(dirPath, { withFileTypes: true });
            return entries
                .map((e) => `${e.isDirectory() ? '[DIR]' : '[FILE]'} ${e.name}`)
                .join('\n');
        }
        catch (error) {
            return `Error: ${error.message}`;
        }
    },
};
export const readFileTool = {
    name: 'read_file',
    description: 'Read the content of a file, optionally within a line range.',
    parameters: {
        type: 'object',
        properties: {
            path: {
                type: 'string',
                description: 'The path of the file to read.',
            },
            start_line: {
                type: 'number',
                description: 'The 1-based start line number.',
            },
            end_line: {
                type: 'number',
                description: 'The 1-based end line number.',
            },
        },
        required: ['path'],
    },
    async execute({ path: filePath, start_line, end_line }) {
        try {
            const content = await fs.readFile(filePath, 'utf-8');
            const lines = content.split('\n');
            let resultLines = lines;
            if (start_line !== undefined || end_line !== undefined) {
                const start = (start_line !== undefined ? start_line : 1) - 1;
                const end = end_line !== undefined ? end_line : lines.length;
                resultLines = lines.slice(start, end);
            }
            return resultLines.join('\n');
        }
        catch (error) {
            return `Error: ${error.message}`;
        }
    },
};
export const shellTool = {
    name: 'shell',
    description: 'Execute a shell command autonomously.',
    parameters: {
        type: 'object',
        properties: {
            command: {
                type: 'string',
                description: 'The shell command to execute.',
            },
        },
        required: ['command'],
    },
    async execute({ command }) {
        try {
            const { stdout, stderr } = await execPromise(command, { timeout: 30000 });
            let output = stdout;
            if (stderr) {
                output += `\n--- STDERR ---\n${stderr}`;
            }
            // Truncate output if it's too long (Phase 2.2 preview)
            const MAX_OUTPUT = 5000;
            if (output.length > MAX_OUTPUT) {
                output = output.substring(0, MAX_OUTPUT) + '\n... [TRUNCATED]';
            }
            return output || '(no output)';
        }
        catch (error) {
            return `Error: ${error.message}\n${error.stdout || ''}\n${error.stderr || ''}`;
        }
    },
};
//# sourceMappingURL=base.js.map