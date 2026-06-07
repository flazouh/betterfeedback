type ClassDictionary = Record<string, boolean | null | undefined>;
type ClassValue = string | number | false | null | undefined | ClassDictionary | ClassValue[];

const flattenClassValue = (value: ClassValue): string[] => {
  if (!value) {
    return [];
  }

  if (Array.isArray(value)) {
    return value.flatMap(flattenClassValue);
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .filter(([, enabled]) => Boolean(enabled))
      .map(([className]) => className);
  }

  return [String(value)];
};

export const cn = (...inputs: ClassValue[]): string =>
  flattenClassValue(inputs)
    .join(" ")
    .trim();
