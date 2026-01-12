import * as cp from 'child_process';

/**
 * Utility for executing git commands with consistent error handling.
 * Follows: "There should be one obvious way to do it"
 */
export class GitCommand {
    /**
     * Check if .git exists in the given directory (no parent traversal).
     */
    static async hasGitRepo(cwd: string): Promise<boolean> {
        // If GIT_DIR is set, assume it's a git repo (bare or not)
        if (process.env.GIT_DIR) {
            try {
                await this.exec('git rev-parse --is-inside-work-tree', cwd);
                return true;
            } catch {
                return false;
            }
        }
        return this.exec('[ -e .git ]', cwd)
            .then(() => true)
            .catch(() => false);
    }

    /**
     * Get git directory path (supports --separate-git-dir).
     * Returns absolute path or null if not a git repository.
     */
    static async getGitDir(cwd: string): Promise<string | null> {
        try {
            if (process.env.GIT_DIR) {
                // If GIT_DIR is absolute, return as is; else resolve relative to cwd
                return this.resolveGitDir(process.env.GIT_DIR, cwd);
            }
            const gitDir = await this.exec('[ -e .git ] && git rev-parse --git-dir', cwd);
            return this.resolveGitDir(gitDir.trim(), cwd);
        } catch {
            return null;
        }
    }

    /**
     * Get list of git tracked files.
     * Returns empty array if not a git repository.
     */
    static async listTrackedFiles(cwd: string): Promise<string[]> {
        try {
            let output: string;
            if (process.env.GIT_DIR && process.env.GIT_WORK_TREE) {
                // For bare repo, do not check for .git, just run git ls-files with env
                output = await this.exec('git ls-files', cwd, {
                    GIT_DIR: process.env.GIT_DIR,
                    GIT_WORK_TREE: process.env.GIT_WORK_TREE
                });
            } else {
                output = await this.exec('[ -e .git ] && git ls-files', cwd);
            }
            return output
                .split('\n')
                .map(line => line.trim())
                .filter(line => line.length > 0);
        } catch {
            return [];
        }
    }

    /**
     * Execute shell command and return stdout.
     * Follows: "Explicit is better than implicit"
     */
    private static exec(command: string, cwd: string, extraEnv?: Record<string, string>): Promise<string> {
        return new Promise((resolve, reject) => {
            const env = extraEnv ? { ...process.env, ...extraEnv } : process.env;
            cp.exec(command, { cwd, env }, (error, stdout, stderr) => {
                if (error) {
                    reject(error);
                } else {
                    resolve(stdout);
                }
            });
        });
    }

    /**
     * Resolve git directory path to absolute path.
     * Follows: "Simple is better than complex"
     */
    private static resolveGitDir(gitDir: string, cwd: string): string {
        const path = require('path');
        return path.isAbsolute(gitDir) ? gitDir : path.resolve(cwd, gitDir);
    }
}
