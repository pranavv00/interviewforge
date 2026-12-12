/** Keep the words (including numbers and C++), drop decorative emoji sequences. */
export function cleanHeading(value: string) {
  return value.replace(/(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\uFE0F|\u200D)+\s*/gu, "").trim();
}
