/**
 * Best-effort extraction of line/column from Pele (or Mermaid-shaped) errors.
 */

export type ParseErrorInfo = {
    message: string
    line: number | null
    column: number | null
}

export function parseErrorInfo(error: unknown): ParseErrorInfo {
    if (!error) {
        return {message: 'Unknown render error', line: null, column: null}
    }

    if (typeof error === 'string') {
        return {
            message: error,
            ...extractLineColumn(error),
        }
    }

    if (typeof error === 'object') {
        const record = error as Record<string, unknown>
        const message =
            typeof record.message === 'string'
                ? record.message
                : String(error)
        const line =
            typeof record.line === 'number' && Number.isFinite(record.line)
                ? Math.max(1, Math.floor(record.line))
                : extractLineColumn(message).line
        const column =
            typeof record.column === 'number' && Number.isFinite(record.column)
                ? Math.max(1, Math.floor(record.column))
                : extractLineColumn(message).column
        return {message, line, column}
    }

    return {message: String(error), line: null, column: null}
}

function extractLineColumn(message: string): {
    line: number | null
    column: number | null
} {
    const match =
        message.match(/\bline\s+(\d+)(?::(\d+))?\b/i) ??
        message.match(/\bL(\d+)(?::(\d+))?\b/)
    if (!match) return {line: null, column: null}
    return {
        line: Number(match[1]),
        column: match[2] ? Number(match[2]) : null,
    }
}
