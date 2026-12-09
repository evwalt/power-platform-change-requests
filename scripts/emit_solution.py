#!/usr/bin/env python3
"""Emit the classic SolutionPackager layout from the Dataverse model."""
import json
import sys
import uuid
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
MODEL = json.loads((ROOT / "power-platform/dataverse.json").read_text())
VERSION = MODEL["version"]
PREFIX = MODEL["prefix"]
TABLES = {table["name"]: table for table in MODEL["tables"]}
APP = MODEL["modelDrivenApp"]
CONTROL_IDS = {
    "text": "4273EDBD-AC1D-40D3-9FB2-095C621B552D",
    "email": "4273EDBD-AC1D-40D3-9FB2-095C621B552D",
    "memo": "E0DECE4B-6FC8-4A8F-A065-082708572369",
    "choice": "3EF39988-22BB-4F0B-BBBE-64B5A3748AEE",
    "lookup": "270BD3DB-D9AF-4782-9025-509E298DEC0A",
    "datetime": "5B773807-9FB2-42DB-97C3-7A91EFF8ADFF",
}


def element(parent, tag, text=None, **attrs):
    item = ET.SubElement(parent, tag, attrs)
    if text is not None:
        item.text = str(text)
    return item


def values(parent, **fields):
    for tag, value in fields.items():
        element(parent, tag, value)


def label(parent, group, entry, text):
    element(element(parent, group), entry, description=text, languagecode="1033")


def schema(name):
    return f"{PREFIX}_{name}"


def logical(name):
    return schema(name).lower()


def guid(key):
    return "{" + str(uuid.uuid5(uuid.NAMESPACE_URL, MODEL["solution"] + "/" + key)) + "}"


def write(folder, path, root):
    target = folder / path
    target.parent.mkdir(parents=True, exist_ok=True)
    ET.indent(root)
    ET.ElementTree(root).write(target, encoding="utf-8", xml_declaration=True)


def emit_column(columns, table, column):
    name, kind = column["name"], column["type"]
    is_key, primary_name = kind == "primarykey", name == "Name"
    attribute = element(columns, "attribute", PhysicalName=schema(name))
    attribute_type = {"text": "nvarchar", "email": "nvarchar", "memo": "ntext", "choice": "picklist"}.get(kind, kind)
    display = "ValidForAdvancedFind|RequiredForGrid" if is_key else "ValidForAdvancedFind|ValidForForm|ValidForGrid"
    if primary_name:
        display = "PrimaryName|" + display + "|RequiredForForm"
    required = "systemrequired" if is_key else "required" if column.get("required") else "none"
    values(attribute, Type=attribute_type, Name=logical(name), LogicalName=logical(name),
           RequiredLevel=required, DisplayMask=display, ValidForUpdateApi=0 if is_key else 1,
           ValidForReadApi=1, ValidForCreateApi=1, IsCustomField=0 if is_key else 1,
           IsAuditEnabled=0 if is_key else 1, IsSecured=0, IntroducedVersion=VERSION,
           IsCustomizable=1, IsRenameable=1, CanModifySearchSettings=1,
           CanModifyRequirementLevelSettings=0 if is_key else 1, CanModifyAdditionalSettings=1,
           SourceType=0)
    if kind in ("text", "email", "memo"):
        length = column.get("max", 4000 if kind == "memo" else 150)
        values(attribute, Format={"email": "email", "memo": None}.get(kind, "text"), MaxLength=length)
        if kind != "memo":
            values(attribute, Length=length * 2)
    if kind == "datetime":
        values(attribute, Format="datetime", Behavior=1, CanChangeDateTimeBehavior=1)
    if kind == "lookup":
        values(attribute, LookupStyle="single")
    if kind == "choice":
        choices = column["choices"]
        values(attribute, AppDefaultValue=choices.get(column.get("default"), -1))
        option_set = element(attribute, "optionset", Name=f"{logical(table)}_{name.lower()}")
        values(option_set, OptionSetType="picklist", IntroducedVersion=VERSION, IsCustomizable=1)
        label(option_set, "displaynames", "displayname", column["label"])
        options = element(option_set, "options")
        for text, code in choices.items():
            label(element(options, "option", value=str(code)), "labels", "label", text)
    label(attribute, "displaynames", "displayname", column["label"])


def emit_form(folder, table, fields, form):
    form_name = form["label"]
    form_id = guid(table + "/form/" + form_name)
    root = ET.Element("forms")
    system_form = element(root, "systemform")
    values(system_form, formid=form_id, IntroducedVersion=VERSION, FormPresentation=1, FormActivationState=1)
    tabs = element(element(system_form, "form"), "tabs")
    tab = element(tabs, "tab", name="general", verticallayout="true", id=guid(form_id + "/tab"), IsUserDefined="1")
    label(tab, "labels", "label", form_name)
    count = len(form["fields"])
    page_size = (count + 1) // 2 if count > 7 else count
    width = "50%" if count > 7 else "100%"
    columns = element(tab, "columns")
    for start in range(0, count, page_size):
        column = element(columns, "column", width=width)
        sections = element(column, "sections")
        section = element(sections, "section", showlabel="false", showbar="false",
                          IsUserDefined="1", id=guid(form_id + f"/section/{start}"))
        rows = element(section, "rows")
        field_names = form["fields"][start:start + page_size]
        for field in field_names:
            cell = element(element(rows, "row"), "cell", id=guid(form_id + "/" + field))
            label(cell, "labels", "label", fields[field]["label"])
            element(cell, "control", id=logical(field), classid="{" + CONTROL_IDS[fields[field]["type"]] + "}",
                    datafieldname=logical(field))
    values(system_form, IsCustomizable=1, CanBeDeleted=1)
    label(system_form, "LocalizedNames", "LocalizedName", form_name)
    write(folder, f"Entities/{schema(table)}/FormXml/main/{form_id}.xml", root)


def emit_view(folder, table, fields, view, default):
    view_id = guid(table + "/view/" + view["label"])
    root = ET.Element("savedqueries")
    query = element(root, "savedquery")
    values(query, IsCustomizable=1, CanBeDeleted=0 if default else 1, isquickfindquery=0, isprivate=0,
           isdefault=1 if default else 0, savedqueryid=view_id)
    key = logical(table + "Id")
    grid = element(element(query, "layoutxml"), "grid", name="resultset", jump=logical("Name"),
                   select="1", icon="1", preview="1")
    row = element(grid, "row", name="result", id=key)
    for field in view["fields"]:
        element(row, "cell", name=logical(field), width="290" if field == "Name" else "150")
    values(query, querytype=0)
    fetch = element(element(query, "fetchxml"), "fetch", version="1.0", mapping="logical")
    entity = element(fetch, "entity", name=logical(table))
    for field in [key, *(logical(name) for name in view["fields"])]:
        element(entity, "attribute", name=field)
    element(entity, "order", attribute=logical("Name"), descending="false")
    if "filter" in view:
        field, operator, value = view["filter"]
        element(element(entity, "filter", type="and"), "condition", attribute=logical(field),
                operator=operator, value=str(fields[field]["choices"][value]))
    values(query, IntroducedVersion=VERSION)
    label(query, "LocalizedNames", "LocalizedName", view["label"])
    write(folder, f"Entities/{schema(table)}/SavedQueries/{view_id}.xml", root)


def emit_table(folder, table):
    name, title = table["name"], table["label"]
    root = ET.Element("Entity")
    element(root, "Name", schema(name), LocalizedName=title, OriginalName=title)
    entity = element(element(root, "EntityInfo"), "entity", Name=schema(name))
    label(entity, "LocalizedNames", "LocalizedName", title)
    label(entity, "LocalizedCollectionNames", "LocalizedCollectionName", table["plural"])
    attributes = element(entity, "attributes")
    emit_column(attributes, name, {"name": name + "Id", "label": title, "type": "primarykey"})
    for field in table["columns"]:
        emit_column(attributes, name, field)
    values(entity, EntitySetName=logical(table["plural"].replace(" ", "")), OwnershipTypeMask="OrgOwned",
           IsActivity=0, IsAuditEnabled=1, IntroducedVersion=VERSION, IsCustomizable=1, IsRenameable=1,
           CanCreateAttributes=1, CanCreateForms=1, CanCreateViews=1)
    values(root, FormXml=None, SavedQueries=None, RibbonDiffXml=None)
    write(folder, f"Entities/{schema(name)}/Entity.xml", root)
    fields = {field["name"]: field for field in table["columns"]}
    for form in table["forms"]:
        emit_form(folder, name, fields, form)
    for index, view in enumerate(table["views"]):
        emit_view(folder, name, fields, view, index == 0)


def emit_relationships(folder):
    index = ET.Element("EntityRelationships")
    by_child = {}
    for child in TABLES.values():
        child_schema = schema(child["name"])
        for column in child["columns"]:
            if column["type"] != "lookup":
                continue
            parent_schema, lookup = schema(column["target"]), schema(column["name"])
            name = logical(f"{column['target']}_{child['name']}_{column['name']}")
            element(index, "EntityRelationship", Name=name)
            root = by_child.setdefault(child_schema, ET.Element("EntityRelationships"))
            relationship = element(root, "EntityRelationship", Name=name)
            values(relationship, EntityRelationshipType="OneToMany", IsCustomizable=1, IntroducedVersion=VERSION,
                   IsHierarchical=0, ReferencingEntityName=child_schema, ReferencedEntityName=parent_schema,
                   CascadeAssign="NoCascade", CascadeDelete="Restrict", CascadeArchive="RemoveLink",
                   CascadeReparent="NoCascade", CascadeShare="NoCascade", CascadeUnshare="NoCascade",
                   CascadeRollupView="NoCascade", IsValidForAdvancedFind=1, ReferencingAttributeName=lookup)
            roles = element(relationship, "EntityRelationshipRoles")
            values(element(roles, "EntityRelationshipRole"), NavPaneDisplayOption="UseCollectionName",
                   NavPaneArea="Details", NavPaneOrder=10000, NavigationPropertyName=lookup, RelationshipRoleType=1)
            values(element(roles, "EntityRelationshipRole"), NavigationPropertyName=name, RelationshipRoleType=0)
    write(folder, "Other/Relationships.xml", index)
    for child_name, root in by_child.items():
        write(folder, f"Other/Relationships/{child_name}.xml", root)


def emit_app(folder, components):
    name = APP["name"]
    app = ET.Element("AppModule")
    values(app, UniqueName=name, IntroducedVersion=VERSION, WebResourceId="953b9fac-1e5e-e611-80d6-00155ded156f",
           OptimizedFor=None, statecode=0, statuscode=1, FormFactor=1, ClientType=4, NavigationType=0)
    app_components = element(app, "AppModuleComponents")
    for table in TABLES:
        element(app_components, "AppModuleComponent", type="1", schemaName=logical(table))
    element(app_components, "AppModuleComponent", type="62", schemaName=name)
    element(app, "AppModuleRoleMaps")
    label(app, "LocalizedNames", "LocalizedName", APP["label"])
    write(folder, f"AppModules/{name}/AppModule.xml", app)
    element(components, "RootComponent", type="80", schemaName=name, behavior="0")
    element(components, "RootComponent", type="62", schemaName=name, behavior="0")

    sitemap = ET.Element("AppModuleSiteMap")
    values(sitemap, SiteMapUniqueName=name, EnableCollapsibleGroups="False", ShowHome="True",
           ShowPinned="True", ShowRecents="True")
    area = element(element(sitemap, "SiteMap", IntroducedVersion="7.0.0.0"), "Area", Id="RegulatoryApplications",
                   Title=APP["area"], ShowGroups="true", IntroducedVersion="7.0.0.0")
    for index, group in enumerate(APP["navigation"], 1):
        node = element(area, "Group", Id=f"Group{index}", Title=group["label"], IntroducedVersion="7.0.0.0")
        for table in group["tables"]:
            element(node, "SubArea", Id=table, Entity=logical(table), IntroducedVersion="7.0.0.0")
    label(sitemap, "LocalizedNames", "LocalizedName", APP["label"])
    write(folder, f"AppModuleSiteMaps/{name}/AppModuleSiteMap.xml", sitemap)


def main(folder):
    root = ET.Element("ImportExportXml", version="9.2.0.0", SolutionPackageVersion="9.2",
                      languagecode="1033", generatedBy="CrmLive")
    manifest = element(root, "SolutionManifest")
    values(manifest, UniqueName=MODEL["solution"])
    label(manifest, "LocalizedNames", "LocalizedName", APP["label"])
    values(manifest, Version=VERSION, Managed=0)
    publisher = element(manifest, "Publisher")
    values(publisher, UniqueName=MODEL["publisher"])
    label(publisher, "LocalizedNames", "LocalizedName", "Regulatory Apps Lab")
    values(publisher, CustomizationPrefix=PREFIX, CustomizationOptionValuePrefix=MODEL["optionValuePrefix"])
    components = element(manifest, "RootComponents")
    for table in TABLES.values():
        emit_table(folder, table)
        element(components, "RootComponent", type="1", schemaName=logical(table["name"]), behavior="0")
    emit_relationships(folder)
    emit_app(folder, components)
    element(manifest, "MissingDependencies")
    write(folder, "Other/Solution.xml", root)

    customizations = ET.Element("ImportExportXml", OrganizationVersion="9.2.0.0", OrganizationSchemaType="Full")
    values(customizations, Entities=None, Roles=None, Workflows=None, FieldSecurityProfiles=None, Templates=None,
           EntityMaps=None, EntityRelationships=None, OrganizationSettings=None, optionsets=None, CustomControls=None,
           SolutionPluginAssemblies=None, SdkMessageProcessingSteps=None, ServiceEndpoints=None,
           AppModuleSiteMaps=None, AppModules=None, EntityDataProviders=None)
    element(element(customizations, "Languages"), "Language", "1033")
    write(folder, "Other/Customizations.xml", customizations)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: emit_solution.py <empty output directory>")
    output = Path(sys.argv[1])
    if output.exists() and any(output.iterdir()):
        sys.exit(f"{output} is not empty.")
    main(output)
