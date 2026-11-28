import { describe, expect, it } from 'vitest'
import { apiErrorMessage, apiFieldErrors } from '../src/errors/apiErrorMessage.ts'
import { formatVnd } from '../src/format/catalogFormat.ts'
import { formatDateOnly } from '../src/format/dates.ts'
import { variantAttributesText } from '../src/labels/orderLabels.ts'

describe('apiErrorMessage', () => {
  it('reads the uniform API error body', () => {
    const error = {
      data: {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Sai dữ liệu',
          fields: [{ path: 'email', message: 'Thiếu' }],
          requestId: 'req-1',
        },
      },
    }
    expect(apiErrorMessage(error)).toBe('Sai dữ liệu')
    expect(apiFieldErrors(error)).toEqual([{ path: 'email', message: 'Thiếu' }])
  })

  it('falls back when the server is unreachable', () => {
    expect(apiErrorMessage(new Error('fetch failed'))).toBe('Không kết nối được máy chủ')
    expect(apiFieldErrors(new Error('fetch failed'))).toEqual([])
  })
})

describe('format', () => {
  it('formats money, calendar days and variant attributes', () => {
    expect(formatVnd(2500000)).toBe('2.500.000 ₫')
    expect(formatDateOnly('2026-10-30')).toBe('30/10/2026')
    expect(variantAttributesText({ size: '42', colors: ['Đen', 'Trắng'] })).toBe('42 · Đen, Trắng')
    expect(variantAttributesText(null)).toBe('')
  })
})
