import type { WaveNode } from "./operator-types";
const hold = "incomplete public source coverage";
/** Preserve immutable evidence; remove only duplicate collection instructions. */
export function collectionNode(node: WaveNode, hasCoverage: boolean): WaveNode {
  if (!hasCoverage || !node.holds.includes(hold)) return node;
  const holds = node.holds.filter((value) => value !== hold);
  return {
    ...node,
    holds,
    attention: node.attention?.filter(
      (item) =>
        item.code !== "coordinator-coverage" &&
        !(item.code === "explicit-hold" && item.detail === hold),
    ),
    status:
      node.status === "held" && !holds.length ? "collection-wait" : node.status,
  };
}
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown): v is string =>
  typeof v === "string" && v.length <= 4000;
export function validCoverage(value: unknown, nodes: unknown[]): boolean {
  if (!object(value) || !text(value.opaqueId) || !text(value.reason))
    return false;
  const keys = [
    "opaqueId",
    "reason",
    "scope",
    "repository",
    "sourceSha",
    "affectedRepositories",
  ];
  if (Object.keys(value).some((key) => !keys.includes(key))) return false;
  if (value.scope === undefined)
    return Object.keys(value).every((key) =>
      ["opaqueId", "reason"].includes(key),
    );
  const known = new Map(
    nodes.filter(object).map((n) => [n.repository, n.sourceSha]),
  );
  const affected = value.affectedRepositories;
  if (
    !Array.isArray(affected) ||
    affected.length > 5000 ||
    new Set(affected).size !== affected.length ||
    affected.some((repo) => !text(repo) || !known.has(repo))
  )
    return false;
  if (value.scope === "global")
    return (
      value.repository === undefined &&
      value.sourceSha === undefined &&
      affected.length === known.size
    );
  return (
    value.scope === "dependency-chain" &&
    text(value.repository) &&
    known.has(value.repository) &&
    value.sourceSha === known.get(value.repository) &&
    affected.includes(value.repository)
  );
}
