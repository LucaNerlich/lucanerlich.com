export const CHROME_TOPBAR_PATH: string
export const CHROME_SIDEBAR_PATH: string
export const CHROME_TOPBAR_INCLUDE: string
export const CHROME_SIDEBAR_INCLUDE: string

export function replaceChromeWithIncludes(
  body: string,
  chrome: { topbar: string; sidebar: string },
): string

export function expandSsiIncludes(
  html: string,
  readVirtual: (virtual: string) => Promise<string>,
): Promise<string>
