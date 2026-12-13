// Removes personal details players might type by accident, before a message is saved.
export function redactPersonalInformation(message) {
  return (
    message
      // Redact email addresses.
      .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[email address removed]')

      // Redact UK mobile and landline-style telephone numbers.
      .replace(/(?<!\w)(?:\+44\s?|0)(?:\d[\s().-]?){9,10}(?!\w)/g, '[telephone number removed]')
  )
}
