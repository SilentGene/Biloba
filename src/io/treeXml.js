// NeXML and phyloXML text as phylojs can read it. phylojs finds elements by their plain names
// (`tree`, `clade`), so it misses files that write them with a namespace prefix (`<nex:tree>`,
// `<phy:clade>`), and it takes NeXML nodes only from the NeXML namespace, which files without a
// default namespace do not put them in.

const roots = {
  nexml: { name: "nexml", namespace: "http://www.nexml.org/2009" },
  phyloxml: { name: "phyloxml", namespace: "http://www.phyloxml.org" }
};

/** Whether XML text has an element of this name, with or without a namespace prefix. */
export function hasXmlElement(text, name) {
  return new RegExp(`<(?:[\\w.-]+:)?${name}(?=[\\s/>])`).test(text);
}

/**
 * The text with the format's elements unprefixed and its namespace the default one. Text that is
 * already so, or has no root element of the format, is returned as it is.
 * @param {string} text
 * @param {string} format
 * @returns {string}
 */
export function treeXmlForReader(text, format) {
  const root = roots[format];
  const match = root && new RegExp(`<(?:([\\w.-]+):)?${root.name}(?=[\\s/>])[^>]*>`).exec(text);
  if (!match) return text;
  const [tag, rootPrefix] = match;
  const prefixes = new Set(rootPrefix ? [rootPrefix] : []);
  for (const [, prefix, , uri] of tag.matchAll(/\sxmlns:([\w.-]+)\s*=\s*(["'])(.*?)\2/g)) {
    if (uri === root.namespace) prefixes.add(prefix);
  }

  const declaration = ` xmlns="${root.namespace}"`;
  const defaultNamespace = /\sxmlns\s*=\s*(["']).*?\1/;
  let newTag = tag;
  if (!defaultNamespace.test(tag)) newTag = tag.replace(/^<[^\s/>]+/, (start) => start + declaration);
  else if (rootPrefix) newTag = tag.replace(defaultNamespace, declaration);

  const result = text.slice(0, match.index) + newTag + text.slice(match.index + tag.length);
  if (!prefixes.size) return result;
  return result.replace(/<(\/?)([\w.-]+):(?=[\w.-]+[\s/>])/g, (start, slash, prefix) => (
    prefixes.has(prefix) ? `<${slash}` : start
  ));
}
