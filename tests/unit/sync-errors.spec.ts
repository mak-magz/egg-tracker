import { describe, expect, it } from 'vitest'
import {
  GENERIC_SYNC_REJECTION_TEXTS,
  OUTBOX_DEFAULT_ERROR,
  OUTBOX_DUPLICATE_RULE,
  OUTBOX_ERROR_RULES,
  OUTBOX_VALIDATION_CODES,
  OUTBOX_VALIDATION_MESSAGE_BY_CODE,
  resolveSyncEntityRef,
  resolveSyncRejectionDescriptor,
  SYNC_MUTATION_META,
  SYNC_REJECTION_BY_TM_CODE,
  SYNC_REJECTION_DEFAULT,
  SYNC_REJECTION_VALIDATION_FALLBACK,
} from '../../shared/constants/sync-errors'
import { classifyOutboxError } from '../../app/local/sync-helpers'

describe('SYNC_REJECTION_BY_TM_CODE map', () => {
  it('contains expected TM error codes with valid shapes', () => {
    const codes = Object.keys(SYNC_REJECTION_BY_TM_CODE)
    expect(codes.length).toBeGreaterThanOrEqual(35)

    for (const code of codes) {
      expect(code).toMatch(/^TM\d{3}$/)
      const desc = SYNC_REJECTION_BY_TM_CODE[code]!
      expect(['conflict', 'not_found', 'validation_failed']).toContain(desc.errorCode)
      expect(typeof desc.errorMessage).toBe('string')
      expect(desc.errorMessage.length).toBeGreaterThan(0)
    }
  })

  it('maps key domain invariants correctly', () => {
    expect(SYNC_REJECTION_BY_TM_CODE.TM037).toEqual({
      errorCode: 'conflict',
      reason: 'insufficient_stock',
      errorMessage: 'Insufficient stock on hand to fulfill this sale.',
    })

    expect(SYNC_REJECTION_BY_TM_CODE.TM020).toEqual({
      errorCode: 'conflict',
      reason: 'duplicate_name',
      errorMessage: 'A client with this name already exists.',
    })

    expect(SYNC_REJECTION_BY_TM_CODE.TM009).toEqual({
      errorCode: 'conflict',
      reason: 'duplicate_name',
      errorMessage: 'An egg size with this name already exists.',
    })

    expect(SYNC_REJECTION_BY_TM_CODE.TM022?.reason).toBe('client_changed')
    expect(SYNC_REJECTION_BY_TM_CODE.TM036?.reason).toBe('sale_changed')
    expect(SYNC_REJECTION_BY_TM_CODE.TM045?.reason).toBe('order_changed')

    expect(SYNC_REJECTION_BY_TM_CODE.TM043?.reason).toBe('already_voided')
    expect(SYNC_REJECTION_BY_TM_CODE.TM046?.reason).toBe('order_closed')

    expect(SYNC_REJECTION_BY_TM_CODE.TM047?.reason).toBe('has_delivery')
    expect(SYNC_REJECTION_BY_TM_CODE.TM049?.reason).toBe('has_delivery')
    expect(SYNC_REJECTION_BY_TM_CODE.TM050?.reason).toBe('over_delivery')
    expect(SYNC_REJECTION_BY_TM_CODE.TM051?.reason).toBe('sale_locked')
    expect(SYNC_REJECTION_BY_TM_CODE.TM053?.reason).toBe('sale_locked')
    expect(SYNC_REJECTION_BY_TM_CODE.TM055?.reason).toBe('date_conflict')

    for (const code of ['TM003', 'TM011', 'TM023', 'TM027', 'TM044']) {
      expect(SYNC_REJECTION_BY_TM_CODE[code]?.errorCode).toBe('not_found')
    }

    expect(SYNC_REJECTION_BY_TM_CODE.TM010?.reason).toBe('last_active_size')
    expect(SYNC_REJECTION_BY_TM_CODE.TM012?.reason).toBe('archived_size')
    expect(SYNC_REJECTION_BY_TM_CODE.TM015?.reason).toBe('limit_reached')
    expect(SYNC_REJECTION_BY_TM_CODE.TM021?.reason).toBe('limit_reached')
  })
})

describe('resolveSyncRejectionDescriptor', () => {
  it('resolves every code in SYNC_REJECTION_BY_TM_CODE to its exact descriptor', () => {
    for (const [code, expected] of Object.entries(SYNC_REJECTION_BY_TM_CODE)) {
      expect(resolveSyncRejectionDescriptor(code)).toEqual(expected)
    }
  })

  it('falls back to SYNC_REJECTION_VALIDATION_FALLBACK for unlisted TM00* codes like TM005 and TM006', () => {
    expect(resolveSyncRejectionDescriptor('TM005')).toEqual(SYNC_REJECTION_VALIDATION_FALLBACK)
    expect(resolveSyncRejectionDescriptor('TM006')).toEqual(SYNC_REJECTION_VALIDATION_FALLBACK)
  })

  it('falls back to SYNC_REJECTION_DEFAULT for unknown codes and non-TM error codes', () => {
    expect(resolveSyncRejectionDescriptor('TM099')).toEqual(SYNC_REJECTION_DEFAULT)
    expect(resolveSyncRejectionDescriptor('TM999')).toEqual(SYNC_REJECTION_DEFAULT)
    expect(resolveSyncRejectionDescriptor('SQLITE_BUSY')).toEqual(SYNC_REJECTION_DEFAULT)
    expect(resolveSyncRejectionDescriptor('UNKNOWN')).toEqual(SYNC_REJECTION_DEFAULT)
    expect(resolveSyncRejectionDescriptor('')).toEqual(SYNC_REJECTION_DEFAULT)
  })
})

describe('resolveSyncEntityRef', () => {
  it('covers all 24 mutation types in SYNC_MUTATION_META', () => {
    expect(Object.keys(SYNC_MUTATION_META)).toHaveLength(24)
  })

  it('extracts entityRef for order mutations', () => {
    for (const type of ['create_order', 'update_order', 'set_order_status', 'cancel_order', 'close_order', 'deliver_order']) {
      expect(resolveSyncEntityRef(type, { p_order_id: 'ord-1' })).toBe('order:ord-1')
      expect(resolveSyncEntityRef(type, { orderId: 'ord-2' })).toBe('order:ord-2')
      expect(resolveSyncEntityRef(type, { id: 'ord-3' })).toBe('order:ord-3')
      expect(resolveSyncEntityRef(type, {})).toBe('order:unknown')
      expect(resolveSyncEntityRef(type, null)).toBe('order:unknown')
    }
  })

  it('extracts entityRef for sale mutations', () => {
    for (const type of ['create_sale', 'update_sale', 'void_sale']) {
      expect(resolveSyncEntityRef(type, { p_sale_id: 'sale-1' })).toBe('sale:sale-1')
      expect(resolveSyncEntityRef(type, { saleId: 'sale-2' })).toBe('sale:sale-2')
      expect(resolveSyncEntityRef(type, { id: 'sale-3' })).toBe('sale:sale-3')
      expect(resolveSyncEntityRef(type, {})).toBe('sale:unknown')
      expect(resolveSyncEntityRef(type, null)).toBe('sale:unknown')
    }
  })

  it('extracts entityRef for production mutations', () => {
    for (const type of ['log_production', 'replace_production_day', 'delete_production_day']) {
      expect(resolveSyncEntityRef(type, { p_day: '2026-11-15' })).toBe('day:2026-11-15')
      expect(resolveSyncEntityRef(type, { day: '2026-11-16' })).toBe('day:2026-11-16')
      expect(resolveSyncEntityRef(type, { date: '2026-11-17' })).toBe('day:2026-11-17')
      expect(resolveSyncEntityRef(type, { producedOn: '2026-11-18' })).toBe('day:2026-11-18')
      expect(resolveSyncEntityRef(type, {})).toBe('day:unknown')
      expect(resolveSyncEntityRef(type, null)).toBe('day:unknown')
    }
  })

  it('extracts entityRef for size mutations', () => {
    for (const type of ['add_size', 'rename_size', 'archive_size', 'restore_size', 'reorder_sizes']) {
      expect(resolveSyncEntityRef(type, { p_size_id: 'sz-1' })).toBe('size:sz-1')
      expect(resolveSyncEntityRef(type, { sizeId: 'sz-2' })).toBe('size:sz-2')
      expect(resolveSyncEntityRef(type, { id: 'sz-3' })).toBe('size:sz-3')
      expect(resolveSyncEntityRef(type, {})).toBe('size:unknown')
      expect(resolveSyncEntityRef(type, null)).toBe('size:unknown')
    }
  })

  it('extracts entityRef for client mutations', () => {
    for (const type of ['add_client', 'update_client', 'archive_client', 'restore_client']) {
      expect(resolveSyncEntityRef(type, { p_client_id: 'cl-1' })).toBe('client:cl-1')
      expect(resolveSyncEntityRef(type, { clientId: 'cl-2' })).toBe('client:cl-2')
      expect(resolveSyncEntityRef(type, { id: 'cl-3' })).toBe('client:cl-3')
      expect(resolveSyncEntityRef(type, {})).toBe('client:unknown')
      expect(resolveSyncEntityRef(type, null)).toBe('client:unknown')
    }
  })

  it('returns static farm:default for update_farm_settings and unknown for unmapped types', () => {
    expect(resolveSyncEntityRef('update_farm_settings', { id: 'ignored' })).toBe('farm:default')
    expect(resolveSyncEntityRef('update_farm_settings', null)).toBe('farm:default')
    expect(resolveSyncEntityRef('unknown_mutation', { id: '123' })).toBe('unknown')
    expect(resolveSyncEntityRef('', {})).toBe('unknown')
  })
})

describe('classifyOutboxError parity with shared rules', () => {
  it('classifies error codes and substrings defined in OUTBOX_ERROR_RULES', () => {
    for (const rule of OUTBOX_ERROR_RULES) {
      for (const code of rule.codes ?? []) {
        expect(classifyOutboxError(`[${code}] Domain violation`).errorCode).toBe(rule.errorCode)
      }
      for (const sub of rule.substrings ?? []) {
        expect(classifyOutboxError(`Prefix ${sub} suffix`).errorCode).toBe(rule.errorCode)
      }
    }
  })

  it('classifies duplicate records using OUTBOX_DUPLICATE_RULE', () => {
    expect(classifyOutboxError('[TM016] Duplicate record').errorCode).toBe(OUTBOX_DUPLICATE_RULE.errorCode)
    expect(classifyOutboxError('[TM024] Duplicate record').errorCode).toBe(OUTBOX_DUPLICATE_RULE.errorCode)
    expect(classifyOutboxError('A duplicate was found').errorCode).toBe(OUTBOX_DUPLICATE_RULE.errorCode)
  })

  it('handles validation error codes with custom vs generic messages', () => {
    const custom = classifyOutboxError('[TM008] Custom size error text')
    expect(custom.errorCode).toBe('validation_failed')
    expect(custom.errorMessage).toBe('Custom size error text')

    for (const code of OUTBOX_VALIDATION_CODES) {
      const generic = classifyOutboxError(`[${code}] Input validation failed.`)
      expect(generic.errorCode).toBe('validation_failed')
      expect(generic.errorMessage).toBe(OUTBOX_VALIDATION_MESSAGE_BY_CODE[code] || 'Input validation failed.')
    }

    for (const [code, expectedMsg] of Object.entries(OUTBOX_VALIDATION_MESSAGE_BY_CODE)) {
      expect(classifyOutboxError(`[${code}] rejected`)).toEqual({
        errorCode: 'validation_failed',
        errorMessage: expectedMsg,
      })
    }
  })

  it('handles generic rejection fallbacks', () => {
    expect(classifyOutboxError(null)).toEqual(OUTBOX_DEFAULT_ERROR)
    expect(classifyOutboxError('')).toEqual(OUTBOX_DEFAULT_ERROR)
    expect(classifyOutboxError('rejected')).toEqual(OUTBOX_DEFAULT_ERROR)
    expect(classifyOutboxError('Mutation rejected by server validation.')).toEqual(OUTBOX_DEFAULT_ERROR)

    const custom = 'Tenant database locked for maintenance. Please retry in 1 minute.'
    expect(classifyOutboxError(custom)).toEqual({
      errorCode: 'sync_rejected',
      errorMessage: custom,
    })
  })

  it('guards preferCleanText against generic rejection strings and avoids broad infrastructure substring false positives', () => {
    expect(classifyOutboxError('[TM021] rejected')).toEqual({
      errorCode: 'limit_reached',
      errorMessage: 'Farm item limit has been reached.',
    })
    expect(classifyOutboxError('[TM021] Custom client cap reached.')).toEqual({
      errorCode: 'limit_reached',
      errorMessage: 'Custom client cap reached.',
    })
    expect(classifyOutboxError('Unknown SQLite error')).toEqual({
      errorCode: 'sync_rejected',
      errorMessage: 'Unknown SQLite error',
    })
    expect(classifyOutboxError('connection closed by remote peer')).toEqual({
      errorCode: 'sync_rejected',
      errorMessage: 'connection closed by remote peer',
    })
  })

  it('GENERIC_SYNC_REJECTION_TEXTS contains lowercase generic phrases', () => {
    expect(GENERIC_SYNC_REJECTION_TEXTS.has('input validation failed.')).toBe(true)
    expect(GENERIC_SYNC_REJECTION_TEXTS.has('validation failed')).toBe(true)
    expect(GENERIC_SYNC_REJECTION_TEXTS.has('rejected')).toBe(true)
  })
})
