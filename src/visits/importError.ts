/** Dosya firma listesi olarak okunamadı. */
export class ImportFileError extends Error {
  constructor(public reason: 'encoding' | 'format' | 'empty') {
    super(reason);
    this.name = 'ImportFileError';
  }
}
