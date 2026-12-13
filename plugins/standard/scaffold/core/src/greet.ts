export const greet = (name: string): string => {
  const trimmed = name.trim()
  if (trimmed === "") {
    throw new RangeError("greet needs a name")
  }
  return `Hello, ${trimmed}`
}
