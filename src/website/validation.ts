const schemas: Record<string, string[]> = {
  home: [
    "heading",
    "subheading",
    "paragraph"
  ],
  achievements: [
    "heading",
    "firstCard",
    "middleCard",
    "thirdCard",
    "tagline",
    "highlightedText"
  ],
  alliances: [
    "heading"
  ],
  about: [
    "heading",
    "subheading",
    "description",
    "names"
  ]
};

export function validateContent(
  section: string,
  content: unknown
): boolean {
  if (!Object.prototype.hasOwnProperty.call(schemas, section)) {
    return false;
  }

  if (
    !content ||
    typeof content !== "object" ||
    Array.isArray(content)
  ) {
    return false;
  }

  const data = content as Record<string, unknown>;
  const fields = schemas[section];

  if (Object.keys(data).length !== fields.length) {
    return false;
  }

  for (const field of fields) {
    const value = data[field];

    if (field === "names") {
      if (
        !Array.isArray(value) ||
        value.length === 0 ||
        value.length > 100 ||
        !value.every(name =>
          typeof name === "string" &&
          name.trim().length > 0 &&
          name.length <= 100
        )
      ) {
        return false;
      }
    } else {
      const limit = ["paragraph", "description"].includes(field)
        ? 2000
        : 200;

      if (
        typeof value !== "string" ||
        !value.trim() ||
        value.length > limit
      ) {
        return false;
      }
    }
  }

  return true;
}
