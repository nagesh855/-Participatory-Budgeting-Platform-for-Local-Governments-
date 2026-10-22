/**
 * Standardized Pagination, Sorting, and Filtering Utility
 */

/**
 * Parses and sanitizes raw query parameters into structured query options.
 * @param {object} query - Express req.query object
 * @param {object} [options={}] - Configurable options
 * @param {string[]} [options.allowedFilterFields=[]] - Whitelist of allowed filtering fields
 * @param {string[]} [options.allowedSortFields=[]] - Whitelist of allowed sort fields
 * @param {string} [options.defaultSort='-createdAt'] - Fallback sort string
 * @param {number} [options.defaultLimit=10] - Default page limit
 * @param {number} [options.maxLimit=100] - Hard cap on page limit
 * @returns {{ page: number, limit: number, skip: number, sort: object|string, filters: object }}
 */
export const buildQuery = (query = {}, options = {}) => {
  const {
    allowedFilterFields = [],
    allowedSortFields = [],
    defaultSort = '-createdAt',
    defaultLimit = 10,
    maxLimit = 100
  } = options;

  // 1. Pagination numbers
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const rawLimit = parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(Math.max(1, rawLimit), maxLimit);
  const skip = (page - 1) * limit;

  // 2. Sorting
  let sort = defaultSort;
  if (query.sort) {
    // Handle formats like: "field:desc", "-field", "field"
    const sortParts = String(query.sort).split(',').map(s => s.trim());
    const validSorts = [];

    for (const part of sortParts) {
      let field = part;
      let order = 1;

      if (part.startsWith('-')) {
        field = part.substring(1);
        order = -1;
      } else if (part.includes(':')) {
        const [f, o] = part.split(':');
        field = f;
        order = o.toLowerCase() === 'desc' ? -1 : 1;
      }

      if (allowedSortFields.length === 0 || allowedSortFields.includes(field)) {
        validSorts.push([field, order]);
      }
    }

    if (validSorts.length > 0) {
      sort = Object.fromEntries(validSorts);
    }
  }

  // 3. Filtering
  const filters = {};
  for (const [key, val] of Object.entries(query)) {
    // Skip pagination and sorting control keys
    if (['page', 'limit', 'sort', 'fields', 'search'].includes(key)) {
      continue;
    }

    if (allowedFilterFields.length === 0 || allowedFilterFields.includes(key)) {
      if (val !== undefined && val !== null && val !== '') {
        // Boolean conversion
        if (val === 'true') filters[key] = true;
        else if (val === 'false') filters[key] = false;
        // Comma-separated $in
        else if (typeof val === 'string' && val.includes(',')) {
          filters[key] = { $in: val.split(',').map(v => v.trim()) };
        }
        else {
          filters[key] = val;
        }
      }
    }
  }

  return {
    page,
    limit,
    skip,
    sort,
    filters
  };
};

/**
 * Creates the standard pagination metadata object
 * @param {number} total - Total document count matching the query
 * @param {number} page - Current page number
 * @param {number} limit - Items per page
 * @returns {{ page: number, limit: number, total: number, totalPages: number }}
 */
export const formatPaginationMeta = (total, page, limit) => {
  const totalPages = limit > 0 ? Math.ceil(total / limit) : 0;
  return {
    page,
    limit,
    total,
    totalPages
  };
};

/**
 * Generic Mongoose pagination runner
 * @param {import('mongoose').Model} model - Mongoose Model
 * @param {object} [filter={}] - Mongoose query filter
 * @param {object} [queryParams={}] - req.query
 * @param {object} [options={}] - Options for buildQuery, populate, select
 * @returns {Promise<{ data: Array, meta: object }>}
 */
export const paginate = async (model, filter = {}, queryParams = {}, options = {}) => {
  const { page, limit, skip, sort, filters: parsedFilters } = buildQuery(queryParams, options);
  const combinedFilter = { ...parsedFilters, ...filter };

  const [total, data] = await Promise.all([
    model.countDocuments(combinedFilter),
    model
      .find(combinedFilter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .select(options.select || '')
      .populate(options.populate || [])
      .lean()
  ]);

  const meta = formatPaginationMeta(total, page, limit);

  return {
    data,
    meta
  };
};
