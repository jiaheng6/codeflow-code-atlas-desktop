export function toGraphId(kind, value) {
  return `${kind}:${value}`;
}

export function toGroupId(kind, value) {
  return `group:${kind}:${value}`;
}
