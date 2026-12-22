#!/usr/bin/env python3
"""Build dist/java-interview-bank-<version>.vsix without any npm tooling."""
import json, zipfile, pathlib
from xml.sax.saxutils import escape

root = pathlib.Path(__file__).resolve().parent.parent
ext = root / "extension"
pkg = json.loads((ext / "package.json").read_text())
name, pub, ver = pkg["name"], pkg["publisher"], pkg["version"]

files = ["package.json", "extension.js", "README.md", "CHANGELOG.md", "LICENSE"]
files += sorted(str(p.relative_to(ext)) for d in ("media", "native") for p in (ext / d).rglob("*") if p.is_file() and p.name != ".DS_Store")

ctypes = {"json": "application/json", "js": "application/javascript", "md": "text/markdown",
          "html": "text/html", "svg": "image/svg+xml", "swift": "text/plain", "": "text/plain"}
exts = sorted({f.rsplit(".", 1)[-1] if "." in f.rsplit("/", 1)[-1] else "" for f in files})
content_types = ('<?xml version="1.0" encoding="utf-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + "".join(f'<Default Extension="{e}" ContentType="{ctypes.get(e, "application/octet-stream")}"/>' for e in exts if e)
    + '<Default Extension="vsixmanifest" ContentType="text/xml"/>'
    + '<Override PartName="/extension/LICENSE" ContentType="text/plain"/></Types>')

manifest = f'''<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
  <Metadata>
    <Identity Language="en-US" Id="{name}" Version="{ver}" Publisher="{pub}"/>
    <DisplayName>{escape(pkg["displayName"])}</DisplayName>
    <Description xml:space="preserve">{escape(pkg["description"])}</Description>
    <Tags>{escape(",".join(pkg.get("keywords", [])))}</Tags>
    <Categories>{escape(",".join(pkg.get("categories", [])))}</Categories>
    <License>extension/LICENSE</License>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value="{pkg["engines"]["vscode"]}"/>
    </Properties>
  </Metadata>
  <Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation>
  <Dependencies/>
  <Assets>
    <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Content.Changelog" Path="extension/CHANGELOG.md" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE" Addressable="true"/>
  </Assets>
</PackageManifest>'''

out = root / "dist"
out.mkdir(exist_ok=True)
target = out / f"{name}-{ver}.vsix"
with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("[Content_Types].xml", content_types)
    z.writestr("extension.vsixmanifest", manifest)
    for f in files:
        z.write(ext / f, "extension/" + f)
print(f"built {target} ({target.stat().st_size // 1024} KB, {len(files)} files)")
