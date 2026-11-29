/** ISO timestamp as an `<input type="datetime-local">` value in the staff machine's time. */
export function toDateTimeLocal(iso: string) {
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
