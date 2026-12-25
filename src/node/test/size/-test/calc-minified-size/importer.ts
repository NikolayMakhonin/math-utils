import { getImportedText } from './imported'

export function getImporterText(): string {
  return `${getImportedText()} and of the importer`
}

export function loadImported() {
  return import('./imported')
}
