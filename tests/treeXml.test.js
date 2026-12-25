import assert from "node:assert/strict";
import test from "node:test";
import { inferImportFormat } from "../src/io/formats.js";
import { parseNewickTree } from "../src/io/newickText.js";
import { treeToNeXml, treeToPhyloXml } from "../src/io/treeWriters.js";
import { hasXmlElement, treeXmlForReader } from "../src/io/treeXml.js";

const nexmlNamespace = "http://www.nexml.org/2009";
const infer = (name, content) => inferImportFormat({ name, ext: name.slice(name.lastIndexOf(".")), content }, "auto");

test("NeXML is written with NeXML as the default namespace, so its nodes can be read again", () => {
  const text = treeToNeXml(parseNewickTree("((A:1,B:2):1,C:3);"));
  assert.ok(text.includes(`<nex:nexml xmlns="${nexmlNamespace}" xmlns:nex="${nexmlNamespace}"`));
  assert.equal(infer("tree.xml", text), "nexml");
});

test("NeXML without a default namespace gets one", () => {
  const text = `<nex:nexml xmlns:nex="${nexmlNamespace}" version="0.9"><trees><tree id="t"><node id="a"/></tree></trees></nex:nexml>`;
  assert.equal(
    treeXmlForReader(text, "nexml"),
    `<nexml xmlns="${nexmlNamespace}" xmlns:nex="${nexmlNamespace}" version="0.9"><trees><tree id="t"><node id="a"/></tree></trees></nexml>`
  );
});

test("prefixes of the format's namespace are removed, others and attribute values are kept", () => {
  const text = `<nexml xmlns="${nexmlNamespace}" xmlns:nex='${nexmlNamespace}' xmlns:x="urn:x"><nex:tree xsi:type="nex:FloatTree"><nex:node id="a"/><x:note>nex:b</x:note></nex:tree></nexml>`;
  assert.equal(
    treeXmlForReader(text, "nexml"),
    `<nexml xmlns="${nexmlNamespace}" xmlns:nex='${nexmlNamespace}' xmlns:x="urn:x"><tree xsi:type="nex:FloatTree"><node id="a"/><x:note>nex:b</x:note></tree></nexml>`
  );
});

test("another default namespace is replaced when the root is prefixed", () => {
  const text = `<phy:phyloxml xmlns="urn:other" xmlns:phy="http://www.phyloxml.org"><phy:phylogeny/></phy:phyloxml>`;
  assert.equal(
    treeXmlForReader(text, "phyloxml"),
    `<phyloxml xmlns="http://www.phyloxml.org" xmlns:phy="http://www.phyloxml.org"><phylogeny/></phyloxml>`
  );
});

test("text that can be read already, and other formats, stay as they are", () => {
  const phyloxml = treeToPhyloXml(parseNewickTree("((A,B),C);"));
  assert.equal(treeXmlForReader(phyloxml, "phyloxml"), phyloxml);
  assert.equal(treeXmlForReader("(A,B);", "newick"), "(A,B);");
  assert.equal(treeXmlForReader("<other/>", "nexml"), "<other/>");
});

test("prefixed phyloXML and NeXML are recognised in .xml files", () => {
  assert.equal(infer("a.xml", `<phy:phyloxml xmlns:phy="http://www.phyloxml.org"/>`), "phyloxml");
  assert.equal(infer("a.xml", `<n:nexml xmlns:n="${nexmlNamespace}"/>`), "nexml");
  assert.equal(hasXmlElement("<nexmlish/>", "nexml"), false);
});
