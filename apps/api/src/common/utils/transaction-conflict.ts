const CONFLICT_CODES = new Set(['P2034', '40001', '40P01']);

export function isTransactionConflict(error: unknown): boolean {
  const visited = new Set<object>();

  let current: unknown = error;

  while (
    typeof current === 'object' &&
    current !== null &&
    !visited.has(current)
  ) {
    visited.add(current);

    const value = current as Record<string, unknown>;

    if (
      (typeof value.code === 'string' && CONFLICT_CODES.has(value.code)) ||
      (typeof value.originalCode === 'string' &&
        CONFLICT_CODES.has(value.originalCode)) ||
      value.kind === 'TransactionWriteConflict'
    ) {
      return true;
    }

    current = value.cause;
  }

  return false;
}
