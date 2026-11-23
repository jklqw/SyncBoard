export const CODE_LANGUAGES = [
  'typescript',
  'javascript',
  'python',
  'go',
  'rust',
  'java',
  'c',
  'cpp',
  'csharp',
  'php',
  'ruby',
  'sql',
  'bash',
  'json',
  'yaml',
  'markdown',
  'plaintext',
] as const;

export type CodeLanguage = (typeof CODE_LANGUAGES)[number];
