export type OnError = (error: Error) => void

export type UrlWithError = {
  /** The url of the failed request, or of the page for an error of its scripts */
  url: URL
  error: string
}
