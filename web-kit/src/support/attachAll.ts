import { apiErrorMessage } from '../errors/apiErrorMessage.ts'

/** Uploads `files` to a message one by one; returns the latest request and the first error (if any) to report. */
export async function attachAll<T>(
  attach: (file: File) => Promise<T>,
  files: readonly File[],
): Promise<{ request: T | null; error: string | null }> {
  let request: T | null = null
  for (const file of files) {
    try {
      request = await attach(file)
    } catch (err) {
      return { request, error: `Không gửi được ảnh ${file.name}: ${apiErrorMessage(err)}` }
    }
  }
  return { request, error: null }
}
