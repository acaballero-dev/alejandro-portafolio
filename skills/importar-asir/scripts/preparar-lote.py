#!/usr/bin/env python3
"""Empaqueta el manifiesto ASIR y sus archivos para el importador del editor."""

import argparse
import json
from pathlib import Path, PurePosixPath
from zipfile import ZIP_DEFLATED, ZipFile


def referenced_files(manifest):
    for practice in manifest["practices"]:
        if practice.get("updateMetadata"):
            continue
        yield practice["source"]
        for field in ("cover", "statement"):
            if practice.get(field):
                yield practice[field]
        yield from practice["attachments"]
    for page in manifest["pages"]:
        for resource in page["resources"]:
            yield resource["file"]


def local_file(root, name):
    relative = PurePosixPath(name)
    if relative.is_absolute() or "\\" in name or name != relative.as_posix() or ".." in relative.parts or name == "lote.json":
        raise ValueError(f"Ruta de archivo no válida: {name}")
    path = (root / relative).resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise ValueError(f"No se encuentra dentro de la carpeta de archivos: {name}")
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifiesto", type=Path)
    parser.add_argument("archivos", type=Path, help="Carpeta base de las rutas relativas del manifiesto")
    parser.add_argument("salida", type=Path, help="Ruta de un ZIP nuevo")
    args = parser.parse_args()
    try:
        manifest = json.loads(args.manifiesto.read_text(encoding="utf-8"))
        if manifest["version"] != 1:
            raise ValueError("El importador acepta manifiestos de versión 1.")
        files = {name: local_file(args.archivos.resolve(), name) for name in dict.fromkeys(referenced_files(manifest))}
        with ZipFile(args.salida, "x", ZIP_DEFLATED) as archive:
            archive.writestr("lote.json", json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
            for name, path in files.items():
                archive.write(path, name)
        print(f"{args.salida}: {len(manifest['practices'])} prácticas, {len(manifest['pages'])} páginas y {len(files)} archivos.")
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
