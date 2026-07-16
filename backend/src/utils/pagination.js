export function getPagination(query) {
  const hasPagination = query.page !== undefined || query.limit !== undefined
  const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit ?? '5', 10) || 5))
  const offset = (page - 1) * limit

  return { hasPagination, page, limit, offset }
}

export function paginatedResponse(rows, total, { page, limit }) {
  const totalPages = Math.max(1, Math.ceil(total / limit))

  return {
    data: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  }
}
