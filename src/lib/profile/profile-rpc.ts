export function profileDbErrorCode(error: { code?: string } | null | undefined) {
  return error?.code === '28000' ? 'not_signed_in' : error?.code === '22023' ? 'invalid' : 'unknown';
}
