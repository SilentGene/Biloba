// Just enough of the browser's DOMParser for phylojs to read well-formed NeXML and phyloXML in
// tests: elements, attributes, text and namespaces.
const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unescape = (text) => text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => entities[name]);

class XmlElement {
  constructor(tagName, attributes, parent) {
    this.tagName = tagName;
    this.attributes = attributes;
    this.children = [];
    this.text = "";
    this.namespaces = { ...parent?.namespaces };
    for (const [key, value] of attributes) {
      if (key === "xmlns") this.namespaces[""] = value;
      else if (key.startsWith("xmlns:")) this.namespaces[key.slice(6)] = value;
    }
    const [prefix, name] = tagName.includes(":") ? tagName.split(":") : ["", tagName];
    this.localName = name;
    this.namespaceURI = this.namespaces[prefix] ?? null;
  }

  get textContent() { return this.text + this.children.map((child) => child.textContent).join(""); }

  getAttribute(name) { return this.attributes.get(name) ?? null; }

  hasAttribute(name) { return this.attributes.has(name); }

  descendants() { return this.children.flatMap((child) => [child, ...child.descendants()]); }

  getElementsByTagName(name) { return this.descendants().filter((element) => element.tagName === name); }

  getElementsByTagNameNS(uri, name) {
    return this.descendants().filter((element) => element.namespaceURI === uri && element.localName === name);
  }
}

export class DOMParser {
  parseFromString(source) {
    const document = new XmlElement("#document", new Map());
    const open = [document];
    const text = source.replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->/g, "");
    for (const [, close, name, attributes, selfClosing, content] of text.matchAll(/<(\/?)([\w:.-]+)([^>]*?)(\/?)>|([^<]+)/g)) {
      const parent = open.at(-1);
      if (content !== undefined) parent.text += unescape(content);
      else if (close) {
        if (open.pop().tagName !== name) throw new Error(`Unexpected </${name}>`);
      } else {
        const pairs = [...attributes.matchAll(/([\w:.-]+)\s*=\s*(["'])(.*?)\2/g)].map(([, key, , value]) => [key, unescape(value)]);
        const element = new XmlElement(name, new Map(pairs), parent);
        parent.children.push(element);
        if (!selfClosing) open.push(element);
      }
    }
    return document;
  }
}
