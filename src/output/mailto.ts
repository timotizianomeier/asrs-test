/**
 * Builds a mailto: link that opens the user's own email app with a draft.
 * No recipient: the user enters their own address. Nothing goes through
 * this site (docs/decisions.md #21).
 */

/**
 * mailto:?subject=…&body=… with both parts percent-encoded.
 * Every line break (LF, CRLF or a lone CR) becomes CRLF (%0D%0A), as the
 * mailto standard (RFC 6068) requires.
 */
export function buildMailtoLink(subject: string, body: string): string {
  const encode = (text: string) => encodeURIComponent(text.replace(/\r\n|\r|\n/g, "\r\n"));
  return `mailto:?subject=${encode(subject)}&body=${encode(body)}`;
}
