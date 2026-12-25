// TODO: использовать эти хэлперы везде где требуется брать параметры из URL

/** An absolute URL, as text or parsed, or search params alone */
export type UrlOrParams = string | URL | URLSearchParams

/**
 * Gives the search params of urlOrParams. If urlOrParams is null or undefined, gives those of the address of the page,
 * or empty params where there is no page, such as in Node.js. Throws for a text that is no absolute URL
 */
export function urlGetParams(
  urlOrParams?: null | UrlOrParams,
): URLSearchParams {
  if (urlOrParams == null) {
    return new URLSearchParams(
      typeof location === 'undefined' ? '' : location.search,
    )
  }
  const source =
    typeof urlOrParams === 'string' ? new URL(urlOrParams) : urlOrParams
  // A URL of another window, such as that of an iframe, is no instance of the URL here, so instanceof would miss it
  return 'searchParams' in source ? source.searchParams : source
}

/**
 * Gives true for the texts 'true', '1', and 'yes', and false for 'false', '0', and 'no'. Small and capital letters
 * count as the same, and spaces around the text do not matter. Gives null for every other text, for null, and for
 * undefined
 */
export function urlParamToBoolean(
  paramValue: string | null | undefined,
): boolean | null {
  if (paramValue == null) {
    return null
  }
  const text = paramValue.toLowerCase().trim()
  if (text === 'true' || text === '1' || text === 'yes') {
    return true
  }
  if (text === 'false' || text === '0' || text === 'no') {
    return false
  }
  return null
}

/**
 * Gives the integer that the text holds, such as 12 for '12'. Gives null for every other text, such as '1.5', '12px',
 * or an empty one, for null and undefined, and for an integer that is too large for JavaScript to hold exactly
 */
export function urlParamToInt(
  paramValue: string | null | undefined,
): number | null {
  const value = urlParamToFloat(paramValue)
  // An integer outside the safe integers can differ from the text of the param, because Number rounds it
  return Number.isSafeInteger(value) ? value : null
}

/**
 * Gives the number that the text holds, such as 1.5 for '1.5'. Gives null for an empty text, for a text that holds
 * anything besides a number, such as '10px', for null and undefined, and for a number that is too large for JavaScript
 */
export function urlParamToFloat(
  paramValue: string | null | undefined,
): number | null {
  if (paramValue == null) {
    return null
  }
  const text = paramValue.trim()
  // Number reads an empty text as 0, while an empty param holds no number
  if (text === '') {
    return null
  }
  // Number gives NaN for a text that holds anything besides a number, and Infinity for a number that is too large, such
  // as 1e1000. The function parseFloat would not do here, because it reads the number 1 from the text '1,5'
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

export type UrlGetStringsOptions = {
  /**
   * Compare names ignoring case and every character other than letters, digits, and _, as a name typed by hand can
   * differ in them
   */
  looseNames?: null | boolean
}

export type UrlGetOptions = UrlGetStringsOptions & {
  /**
   * Throw on a name that the URL sets more than once, in place of taking its last value, and on a value that the getter
   * cannot read, in place of null
   */
  strict?: null | boolean
}

/**
 * Like URLSearchParams.get, but if the URL sets the name more than once, it takes the last value. A person who adds a
 * param to the end of a URL expects the new value to count
 */
export function urlGetString(
  paramName: string,
  urlOrParams?: null | UrlOrParams,
  options?: null | UrlGetOptions,
): string | null {
  const values = urlGetStrings(paramName, urlOrParams, options)
  if (values == null) {
    return null
  }
  if (options?.strict && values.length > 1) {
    throw new Error(
      `[urlGetString] the URL sets the param (${paramName})` +
        ` ${values.length} times`,
    )
  }
  return values[values.length - 1]
}

/** Like URLSearchParams.getAll, but null for a name that the URL lacks */
export function urlGetStrings(
  paramName: string,
  urlOrParams?: null | UrlOrParams,
  options?: null | UrlGetStringsOptions,
): string[] | null {
  const params = urlGetParams(urlOrParams)
  const values = options?.looseNames
    ? getAllByLooseName(params, paramName)
    : params.getAll(paramName)
  return values.length === 0 ? null : values
}

// Like params.getAll, but compares the names without what looseNames ignores
function getAllByLooseName(
  params: URLSearchParams,
  paramName: string,
): string[] {
  const normalizedParamName = normalizeParamName(paramName)
  const values: string[] = []
  params.forEach((value, key) => {
    if (normalizeParamName(key) === normalizedParamName) {
      values.push(value)
    }
  })
  return values
}

function normalizeParamName(name: string): string {
  // Keeps underscores and the letters, marks, and digits of every script. A replace of \W would keep the ASCII ones
  // alone, so two different names in Cyrillic or another script would become equal
  return name.replace(/[^\p{L}\p{M}\p{N}_]/gu, '').toLowerCase()
}

/** Like urlGetString, but reads the value by urlParamToBoolean */
export function urlGetBoolean(
  paramName: string,
  urlOrParams?: null | UrlOrParams,
  options?: null | UrlGetOptions,
): boolean | null {
  const paramValue = urlGetString(paramName, urlOrParams, options)
  const value = urlParamToBoolean(paramValue)
  if (value == null && paramValue != null && options?.strict) {
    throw new Error(
      `[urlGetBoolean] the param (${paramName}) has the value` +
        ` (${paramValue}), which is no boolean`,
    )
  }
  return value
}

/** Like urlGetString, but reads the value by urlParamToInt */
export function urlGetInt(
  paramName: string,
  urlOrParams?: null | UrlOrParams,
  options?: null | UrlGetOptions,
): number | null {
  const paramValue = urlGetString(paramName, urlOrParams, options)
  const value = urlParamToInt(paramValue)
  if (value == null && paramValue != null && options?.strict) {
    throw new Error(
      `[urlGetInt] the param (${paramName}) has the value` +
        ` (${paramValue}), which is no safe integer`,
    )
  }
  return value
}

/** Like urlGetString, but reads the value by urlParamToFloat */
export function urlGetFloat(
  paramName: string,
  urlOrParams?: null | UrlOrParams,
  options?: null | UrlGetOptions,
): number | null {
  const paramValue = urlGetString(paramName, urlOrParams, options)
  const value = urlParamToFloat(paramValue)
  if (value == null && paramValue != null && options?.strict) {
    throw new Error(
      `[urlGetFloat] the param (${paramName}) has the value` +
        ` (${paramValue}), which is no number`,
    )
  }
  return value
}
