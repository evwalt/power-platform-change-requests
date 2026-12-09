#!/usr/bin/env python3
"""Check the archive that SolutionPackager emitted and can extract again."""
import json
import sys
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

root = Path(__file__).resolve().parent.parent
model = json.loads((root / "power-platform/dataverse.json").read_text())
prefix = model["prefix"] + "_"

def by_name(item):
    return item.find("./LocalizedNames/LocalizedName").get("description")

with ZipFile(sys.argv[1]) as archive:
    assert archive.testzip() is None, "Invalid ZIP member CRC"
    assert {"[Content_Types].xml", "solution.xml", "customizations.xml"} <= set(archive.namelist())
    manifest = ET.fromstring(archive.read("solution.xml")).find("SolutionManifest")
    assert manifest.findtext("UniqueName") == model["solution"]
    assert manifest.findtext("Managed") == "0"
    customizations = ET.fromstring(archive.read("customizations.xml"))

tables = {table.findtext("Name"): table for table in customizations.findall("./Entities/Entity")}
assert set(tables) == {prefix + table["name"] for table in model["tables"]}
lookups = set()
for definition in model["tables"]:
    schema_name = prefix + definition["name"]
    table = tables[schema_name]
    columns = {col.get("PhysicalName"): col for col in table.findall("./EntityInfo/entity/attributes/attribute")}
    assert set(columns) == {schema_name + "Id", *(prefix + col["name"] for col in definition["columns"])}
    for column in definition["columns"]:
        name = prefix + column["name"]
        if column["type"] == "choice":
            actual = {
                item.find("./labels/label").get("description"): int(item.get("value"))
                for item in columns[name].findall("./optionset/options/option")
            }
            assert actual == column["choices"], (schema_name, name, actual)
        if column["type"] == "lookup":
            lookups.add((schema_name, prefix + column["target"], name))
    forms = table.findall("./FormXml/forms/systemform")
    views = table.findall("./SavedQueries/savedqueries/savedquery")
    assert {by_name(form) for form in forms} == {form["label"] for form in definition["forms"]}
    assert {by_name(view) for view in views} == {view["label"] for view in definition["views"]}

actual_lookups = {
    (rel.findtext("ReferencingEntityName"), rel.findtext("ReferencedEntityName"), rel.findtext("ReferencingAttributeName"))
    for rel in customizations.findall("./EntityRelationships/EntityRelationship")
    if rel.findtext("CascadeDelete") == "Restrict"
}
assert lookups == actual_lookups, actual_lookups
app = model["modelDrivenApp"]["name"]
assert customizations.findtext("./AppModules/AppModule/UniqueName") == app
assert customizations.findtext("./AppModuleSiteMaps/AppModuleSiteMap/SiteMapUniqueName") == app
sitemap_tables = {area.get("Entity") for area in customizations.findall(".//SiteMap//SubArea")}
assert sitemap_tables == {name.lower() for name in tables}
assert (Path(sys.argv[2]) / "AppModules" / app / "AppModule.xml").is_file()
print("Solution archive: PASS (unmanaged, round-trip extract, tables, local choices, relationships, forms, views, and sitemap)")
